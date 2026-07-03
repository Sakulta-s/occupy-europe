/**
 * Generates lib/data/initial-map.json from Natural Earth 1:50m country data.
 *
 * Usage: node scripts/build-map.mjs
 *
 * Pipeline per game country:
 *   1. collect the modern Natural Earth features that make up the 1936 entity
 *   2. clip them to the Europe bounding box (this also cuts the USSR at the map edge)
 *   3. union multi-country entities (Czechoslovakia, Yugoslavia, USSR)
 *   4. keep only the largest ring (mainland — the game wants single-piece polygons)
 *   5. simplify until the ring has a reasonable point count
 *   6. project lon/lat to the 1000x800 game canvas (Mercator, uniform scale)
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as turf from "@turf/turf";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CACHE = join(__dirname, ".cache", "ne_50m_countries.geojson");
const OUTPUT = join(__dirname, "..", "lib", "data", "initial-map.json");
const SOURCE_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson";

// Europe bounding box (lon min, lat min, lon max, lat max)
const BBOX = [-11, 34, 45, 71];
const CANVAS_W = 1000;
const CANVAS_H = 800;
const MAX_RING_POINTS = 60;

/** Game countries (1936 entities). `sources` are Natural Earth ADMIN names. */
const COUNTRIES = [
  { id: "germany", name: "Germany", color: "#5c5f6b", sources: ["Germany"] },
  { id: "france", name: "France", color: "#4a6fa5", sources: ["France"] },
  { id: "uk", name: "United Kingdom", color: "#b05c6e", sources: ["United Kingdom"] },
  { id: "ireland", name: "Ireland", color: "#4c9a63", sources: ["Ireland"] },
  { id: "italy", name: "Italy", color: "#6d9e4f", sources: ["Italy"] },
  { id: "spain", name: "Spain", color: "#c9a13b", sources: ["Spain"] },
  { id: "portugal", name: "Portugal", color: "#2f8f83", sources: ["Portugal"] },
  {
    id: "ussr",
    name: "Soviet Union",
    color: "#a03c3c",
    sources: ["Russia", "Ukraine", "Belarus", "Moldova"],
  },
  { id: "poland", name: "Poland", color: "#a86ea0", sources: ["Poland"] },
  {
    id: "czechoslovakia",
    name: "Czechoslovakia",
    color: "#7a8fc4",
    sources: ["Czechia", "Slovakia"],
  },
  { id: "austria", name: "Austria", color: "#c48a5a", sources: ["Austria"] },
  { id: "hungary", name: "Hungary", color: "#8f9e4a", sources: ["Hungary"] },
  { id: "romania", name: "Romania", color: "#c4b04a", sources: ["Romania"] },
  {
    id: "yugoslavia",
    name: "Yugoslavia",
    color: "#5e8fa3",
    sources: [
      "Republic of Serbia",
      "Croatia",
      "Bosnia and Herzegovina",
      "Slovenia",
      "Montenegro",
      "North Macedonia",
      "Kosovo",
    ],
  },
  { id: "bulgaria", name: "Bulgaria", color: "#4f7a5e", sources: ["Bulgaria"] },
  { id: "greece", name: "Greece", color: "#5a8fc4", sources: ["Greece"] },
  { id: "albania", name: "Albania", color: "#b0685a", sources: ["Albania"] },
  { id: "turkey", name: "Turkey", color: "#8a6ea8", sources: ["Turkey"] },
  { id: "netherlands", name: "Netherlands", color: "#c47a4a", sources: ["Netherlands"] },
  { id: "belgium", name: "Belgium", color: "#9e8a4a", sources: ["Belgium"] },
  { id: "luxembourg", name: "Luxembourg", color: "#6ba3b0", sources: ["Luxembourg"] },
  { id: "switzerland", name: "Switzerland", color: "#a34a5e", sources: ["Switzerland"] },
  { id: "denmark", name: "Denmark", color: "#b08a9e", sources: ["Denmark"] },
  { id: "norway", name: "Norway", color: "#4a8a9e", sources: ["Norway"] },
  { id: "sweden", name: "Sweden", color: "#5e6ba3", sources: ["Sweden"] },
  { id: "finland", name: "Finland", color: "#7a9e8a", sources: ["Finland"] },
  { id: "estonia", name: "Estonia", color: "#8aa35a", sources: ["Estonia"] },
  { id: "latvia", name: "Latvia", color: "#a88a5a", sources: ["Latvia"] },
  { id: "lithuania", name: "Lithuania", color: "#5aa88a", sources: ["Lithuania"] },
];

async function loadSourceData() {
  if (!existsSync(CACHE)) {
    console.log(`Downloading ${SOURCE_URL} ...`);
    const res = await fetch(SOURCE_URL);
    if (!res.ok) throw new Error(`Download failed: ${res.status}`);
    mkdirSync(dirname(CACHE), { recursive: true });
    writeFileSync(CACHE, await res.text());
  }
  return JSON.parse(readFileSync(CACHE, "utf8"));
}

/**
 * Rebuilds a clipped feature as a MultiPolygon containing only valid parts
 * (bboxClip can leave degenerate rings that break turf.union).
 */
function cleanFeature(feature) {
  const geom = feature.geometry;
  const polys =
    geom?.type === "Polygon"
      ? [geom.coordinates]
      : geom?.type === "MultiPolygon"
        ? geom.coordinates
        : [];
  const valid = [];
  for (const rings of polys) {
    const outer = rings[0];
    if (!Array.isArray(outer) || outer.length < 4) continue;
    const holes = rings.slice(1).filter((r) => Array.isArray(r) && r.length >= 4);
    valid.push([outer, ...holes]);
  }
  return valid.length > 0 ? turf.multiPolygon(valid) : null;
}

/** Returns all outer rings of a (Multi)Polygon feature. */
function outerRings(feature) {
  const geom = feature.geometry;
  if (!geom) return [];
  const rings =
    geom.type === "Polygon"
      ? [geom.coordinates[0]]
      : geom.type === "MultiPolygon"
        ? geom.coordinates.map((p) => p[0])
        : [];
  return rings.filter((r) => Array.isArray(r) && r.length >= 4);
}

function largestRing(feature) {
  let best = null;
  let bestArea = -1;
  for (const ring of outerRings(feature)) {
    if (ring.length < 4) continue;
    const area = turf.area(turf.polygon([ring]));
    if (area > bestArea) {
      bestArea = area;
      best = ring;
    }
  }
  return best;
}

/** Simplifies a ring, loosening tolerance until it fits the point budget. */
function simplifyRing(ring) {
  let tolerance = 0.03;
  let simplified = ring;
  for (let i = 0; i < 12; i++) {
    const result = turf.simplify(turf.polygon([ring]), {
      tolerance,
      highQuality: true,
    });
    simplified = result.geometry.coordinates[0];
    if (simplified.length <= MAX_RING_POINTS + 1) break;
    tolerance *= 1.6;
  }
  return simplified;
}

// Mercator projection fitted to the canvas with a uniform scale (no
// horizontal stretching), centered on the unused axis.
const toRad = (deg) => (deg * Math.PI) / 180;
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + toRad(lat) / 2));
const X_LEFT = toRad(BBOX[0]);
const X_RIGHT = toRad(BBOX[2]);
const Y_TOP = mercY(BBOX[3]);
const Y_BOTTOM = mercY(BBOX[1]);
const SCALE = Math.min(
  CANVAS_W / (X_RIGHT - X_LEFT),
  CANVAS_H / (Y_TOP - Y_BOTTOM)
);
const X_OFFSET = (CANVAS_W - (X_RIGHT - X_LEFT) * SCALE) / 2;
const Y_OFFSET = (CANVAS_H - (Y_TOP - Y_BOTTOM) * SCALE) / 2;

function project([lon, lat]) {
  return [
    Math.round((X_OFFSET + (toRad(lon) - X_LEFT) * SCALE) * 10) / 10,
    Math.round((Y_OFFSET + (Y_TOP - mercY(lat)) * SCALE) * 10) / 10,
  ];
}

function shoelace(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

async function main() {
  const source = await loadSourceData();
  const byAdmin = new Map(source.features.map((f) => [f.properties.ADMIN, f]));

  const countries = [];
  for (const country of COUNTRIES) {
    const clipped = [];
    for (const admin of country.sources) {
      const feature = byAdmin.get(admin);
      if (!feature) throw new Error(`${country.id}: "${admin}" not found in source data`);
      const piece = cleanFeature(turf.bboxClip(feature, BBOX));
      if (piece) clipped.push(piece);
    }
    if (clipped.length === 0) throw new Error(`${country.id}: empty after bbox clip`);

    const merged =
      clipped.length === 1
        ? clipped[0]
        : turf.union(turf.featureCollection(clipped));

    const ring = largestRing(merged);
    if (!ring) throw new Error(`${country.id}: no usable ring`);

    const simplified = simplifyRing(ring);
    // Drop the GeoJSON closing point — the game treats polygons as closed.
    const points = simplified.slice(0, -1).map(project);

    countries.push({ id: country.id, name: country.name, color: country.color, points });

    const area = Math.round(shoelace(points));
    console.log(
      `${country.name.padEnd(16)} points=${String(points.length).padStart(3)}  canvasArea=${String(area).padStart(6)}`
    );
  }

  writeFileSync(OUTPUT, JSON.stringify({ countries }, null, 2) + "\n");
  console.log(`\nWrote ${countries.length} countries to ${OUTPUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

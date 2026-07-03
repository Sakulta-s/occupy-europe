import type {
  Country,
  CountryData,
  OccupationPoint,
  SizeClass,
} from "@/lib/types/game.types";

/** Shoelace formula — polygon area in map units. */
export function polygonArea(points: [number, number][]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

export function polygonCentroid(points: [number, number][]): [number, number] {
  let cx = 0;
  let cy = 0;
  for (const [x, y] of points) {
    cx += x;
    cy += y;
  }
  return [cx / points.length, cy / points.length];
}

// Thresholds tuned to the generated real-map canvas areas so that the spec
// examples hold: Germany/France/USSR large; Poland/Italy/Spain medium;
// Luxembourg/Baltics/Benelux small.
export function classifySize(area: number): SizeClass {
  if (area < 2600) return "small";
  if (area < 10300) return "medium";
  return "large";
}

/** Ray casting point-in-polygon test. */
export function pointInPolygon(
  x: number,
  y: number,
  points: [number, number][]
): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Countries whose polygons come within `threshold` map units of each other
 * (checked vertex-to-vertex — simplified borders never align exactly).
 * Includes short sea gaps like the Channel or the Danish straits, which is
 * fine for gameplay.
 */
export function computeNeighbors(
  countries: Country[],
  threshold = 25
): Record<string, string[]> {
  const neighbors: Record<string, string[]> = Object.fromEntries(
    countries.map((c) => [c.id, []])
  );
  const t2 = threshold * threshold;
  for (let i = 0; i < countries.length; i++) {
    for (let j = i + 1; j < countries.length; j++) {
      const a = countries[i];
      const b = countries[j];
      let close = false;
      for (const [ax, ay] of a.points) {
        for (const [bx, by] of b.points) {
          const dx = ax - bx;
          const dy = ay - by;
          if (dx * dx + dy * dy <= t2) {
            close = true;
            break;
          }
        }
        if (close) break;
      }
      if (close) {
        neighbors[a.id].push(b.id);
        neighbors[b.id].push(a.id);
      }
    }
  }
  return neighbors;
}

export function buildCountries(data: CountryData[]): Country[] {
  return data.map((c) => {
    const area = polygonArea(c.points);
    return { ...c, area, sizeClass: classifySize(area) };
  });
}

const POINT_COUNT_RANGE: Record<SizeClass, [number, number]> = {
  small: [1, 2],
  medium: [2, 4],
  large: [3, 5],
};

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

/**
 * Places occupation points inside a country polygon via rejection sampling:
 * random points in the bounding box are kept only if they fall inside the
 * polygon and respect a minimum distance to already placed points. The
 * distance constraint is relaxed if the polygon is too tight to satisfy it.
 */
function placePointsInPolygon(
  points: [number, number][],
  count: number
): [number, number][] {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const placed: [number, number][] = [];
  let minDist = Math.min(maxX - minX, maxY - minY) / (count + 1);

  while (placed.length < count) {
    let attempts = 0;
    let found = false;
    while (attempts < 200 && !found) {
      const x = minX + Math.random() * (maxX - minX);
      const y = minY + Math.random() * (maxY - minY);
      if (
        pointInPolygon(x, y, points) &&
        placed.every((p) => Math.hypot(p[0] - x, p[1] - y) >= minDist)
      ) {
        placed.push([Math.round(x), Math.round(y)]);
        found = true;
      }
      attempts++;
    }
    if (!found) {
      minDist /= 2;
      if (minDist < 1) {
        // Degenerate polygon — fall back to the centroid.
        placed.push(polygonCentroid(points).map(Math.round) as [number, number]);
      }
    }
  }
  return placed;
}

/** Generates a fresh random set of occupation points for every country. */
export function generateOccupationPoints(
  countries: Country[]
): OccupationPoint[] {
  const result: OccupationPoint[] = [];
  for (const country of countries) {
    const [min, max] = POINT_COUNT_RANGE[country.sizeClass];
    const count = randomInt(min, max);
    const positions = placePointsInPolygon(country.points, count);
    positions.forEach(([x, y], i) => {
      result.push({
        id: `${country.id}-op-${i}`,
        countryId: country.id,
        ownerId: country.id,
        x,
        y,
      });
    });
  }
  return result;
}

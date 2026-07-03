import type { Army } from "@/lib/types/army.types";
import type { Country, OccupationPoint } from "@/lib/types/game.types";
import type { Relations } from "@/lib/types/diplomacy.types";
import { canCapture, canEnter, getRelation } from "./diplomacy";
import { pointInPolygon } from "./map-utils";

/** Map units an army travels per in-game day. */
const ARMY_SPEED = 30;
/** Distance at which an army captures an occupation point. */
const CAPTURE_RADIUS = 6;
/** Distance at which two hostile armies fight. */
const COMBAT_RADIUS = 8;
/** How far an army can spot foreign armies (fog of war). */
export const ARMY_VISION_RANGE = 45;

interface AdvanceResult {
  armies: Army[];
  occupationPoints: OccupationPoint[];
}

/**
 * Advances all armies by deltaDays: movement, captures, and army-vs-army
 * combat. Pure — returns new arrays, inputs are not mutated.
 *
 * Armies only move where the player (or later, the AI) orders them —
 * hostile occupation points are captured when the army passes or stands
 * within capture range, never chased automatically.
 *
 * Diplomacy rules (spec): borders of countries at peace block movement,
 * war allows entry and capture, alliance allows transit only.
 */
export function advanceArmies(
  armies: Army[],
  countries: Country[],
  occupationPoints: OccupationPoint[],
  relations: Relations,
  deltaDays: number
): AdvanceResult {
  const points = occupationPoints.map((p) => ({ ...p }));
  let updated: Army[] = [];

  for (const army of armies) {
    const moved = { ...army };

    if (moved.target) {
      const [tx, ty] = moved.target;
      const dist = Math.hypot(tx - moved.x, ty - moved.y);
      const step = ARMY_SPEED * deltaDays;
      const nx = dist <= step ? tx : moved.x + ((tx - moved.x) / dist) * step;
      const ny = dist <= step ? ty : moved.y + ((ty - moved.y) / dist) * step;

      // A country at peace blocks ENTRY at its border. Armies already
      // inside (e.g. after a peace treaty) may keep moving and walk out.
      const currentHost = countries.find((c) =>
        pointInPolygon(moved.x, moved.y, c.points)
      );
      const nextHost = countries.find((c) => pointInPolygon(nx, ny, c.points));
      if (
        nextHost &&
        nextHost.id !== currentHost?.id &&
        !canEnter(relations, moved.ownerId, nextHost.id)
      ) {
        moved.target = null;
      } else {
        moved.x = nx;
        moved.y = ny;
        if (dist <= step) moved.target = null; // order fulfilled
      }
    }

    // Capture in-range points owned by countries the army is at war with.
    for (const p of points) {
      if (
        canCapture(relations, moved.ownerId, p.ownerId) &&
        Math.hypot(p.x - moved.x, p.y - moved.y) <= CAPTURE_RADIUS
      ) {
        p.ownerId = moved.ownerId;
      }
    }

    updated.push(moved);
  }

  // Army-vs-army combat (only between countries at war): numeric superiority
  // wins outright (spec), the winner is worn down by the loser's size, ties
  // destroy both.
  const destroyed = new Set<string>();
  for (let i = 0; i < updated.length; i++) {
    for (let j = i + 1; j < updated.length; j++) {
      const a = updated[i];
      const b = updated[j];
      if (getRelation(relations, a.ownerId, b.ownerId) !== "war") continue;
      if (destroyed.has(a.id) || destroyed.has(b.id)) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) > COMBAT_RADIUS) continue;

      if (a.soldiers === b.soldiers) {
        destroyed.add(a.id);
        destroyed.add(b.id);
      } else {
        const [winner, loser] = a.soldiers > b.soldiers ? [a, b] : [b, a];
        winner.soldiers -= loser.soldiers;
        destroyed.add(loser.id);
      }
    }
  }
  if (destroyed.size > 0) {
    updated = updated.filter((a) => !destroyed.has(a.id));
  }

  return { armies: updated, occupationPoints: points };
}

/**
 * Fog of war: the player always sees their own and allied armies; any other
 * army is visible only while it is within vision range of a friendly army
 * (allies share their sightings).
 */
export function getVisibleArmies(
  armies: Army[],
  playerCountryId: string,
  relations: Relations
): Army[] {
  const friendly = armies.filter(
    (a) =>
      a.ownerId === playerCountryId ||
      getRelation(relations, playerCountryId, a.ownerId) === "alliance"
  );
  return armies.filter(
    (army) =>
      friendly.includes(army) ||
      friendly.some(
        (f) => Math.hypot(f.x - army.x, f.y - army.y) <= ARMY_VISION_RANGE
      )
  );
}

/** True when every occupation point of the country is held by someone else. */
export function isCapitulated(
  countryId: string,
  occupationPoints: OccupationPoint[]
): boolean {
  const points = occupationPoints.filter((p) => p.countryId === countryId);
  return points.length > 0 && points.every((p) => p.ownerId !== countryId);
}

/**
 * Returns the id of the country occupying countryId (holder of most of its
 * points), or null while the country still controls any point of its own.
 */
export function getOccupier(
  countryId: string,
  occupationPoints: OccupationPoint[]
): string | null {
  if (!isCapitulated(countryId, occupationPoints)) return null;
  const counts = new Map<string, number>();
  for (const p of occupationPoints) {
    if (p.countryId !== countryId) continue;
    counts.set(p.ownerId, (counts.get(p.ownerId) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [ownerId, count] of counts) {
    if (count > bestCount) {
      best = ownerId;
      bestCount = count;
    }
  }
  return best;
}

import type {
  DiplomaticStatus,
  Relations,
} from "@/lib/types/diplomacy.types";

/** Canonical key for a country pair (order-independent). */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** Relation between two countries. Default is peace. */
export function getRelation(
  relations: Relations,
  a: string,
  b: string
): DiplomaticStatus {
  return relations[pairKey(a, b)] ?? "peace";
}

export function setRelation(
  relations: Relations,
  a: string,
  b: string,
  status: DiplomaticStatus
): Relations {
  return { ...relations, [pairKey(a, b)]: status };
}

/**
 * Spec rules:
 * - peace:    armies may NOT enter the country's borders
 * - war:      armies may enter and capture occupation points
 * - alliance: armies may pass through but never capture
 */
export function canEnter(
  relations: Relations,
  armyOwnerId: string,
  countryId: string
): boolean {
  if (armyOwnerId === countryId) return true;
  return getRelation(relations, armyOwnerId, countryId) !== "peace";
}

export function canCapture(
  relations: Relations,
  armyOwnerId: string,
  pointOwnerId: string
): boolean {
  return (
    armyOwnerId !== pointOwnerId &&
    getRelation(relations, armyOwnerId, pointOwnerId) === "war"
  );
}

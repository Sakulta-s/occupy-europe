import type { OccupationPoint } from "@/lib/types/game.types";
import type { Relations } from "@/lib/types/diplomacy.types";
import { setRelation } from "./diplomacy";

/** Spec: peace treaty options — any combination may be applied. */
export interface PeaceTerms {
  /** Winner permanently keeps the loser's occupation points it holds */
  keepTerritory: boolean;
  /** Loser pays a share of its treasury to the winner */
  reparations: boolean;
  /** Loser becomes the winner's vassal */
  vassalize: boolean;
}

export const WHITE_PEACE: PeaceTerms = {
  keepTerritory: false,
  reparations: false,
  vassalize: false,
};

/** Share of the loser's treasury paid as war reparations. */
export const REPARATIONS_SHARE = 0.5;

/**
 * Positive when `a` is winning the war against `b`: how many of b's points
 * a holds minus how many of a's points b holds.
 */
export function warScore(
  a: string,
  b: string,
  occupationPoints: OccupationPoint[]
): number {
  let score = 0;
  for (const p of occupationPoints) {
    if (p.countryId === b && p.ownerId === a) score++;
    if (p.countryId === a && p.ownerId === b) score--;
  }
  return score;
}

export interface PeaceResult {
  occupationPoints: OccupationPoint[];
  money: Record<string, number>;
  relations: Relations;
  vassals: Record<string, string>;
}

/**
 * Ends the war between winner and loser and applies the chosen terms.
 * Without `keepTerritory` all captured points between the pair revert to
 * their home countries (white peace); the loser always returns what it
 * holds of the winner's territory.
 */
export function applyPeace(
  winnerId: string,
  loserId: string,
  terms: PeaceTerms,
  occupationPoints: OccupationPoint[],
  money: Record<string, number>,
  relations: Relations,
  vassals: Record<string, string>
): PeaceResult {
  const points = occupationPoints.map((p) => {
    if (p.countryId === loserId && p.ownerId === winnerId && !terms.keepTerritory) {
      return { ...p, ownerId: loserId };
    }
    if (p.countryId === winnerId && p.ownerId === loserId) {
      return { ...p, ownerId: winnerId };
    }
    return p;
  });

  const newMoney = { ...money };
  if (terms.reparations) {
    const payment = Math.floor((newMoney[loserId] ?? 0) * REPARATIONS_SHARE);
    newMoney[loserId] = (newMoney[loserId] ?? 0) - payment;
    newMoney[winnerId] = (newMoney[winnerId] ?? 0) + payment;
  }

  // A vassal is bound to its overlord — modeled as a permanent alliance
  // (transit rights) plus the tribute handled by the economy.
  const relationAfter = terms.vassalize ? "alliance" : "peace";
  const newRelations = setRelation(relations, winnerId, loserId, relationAfter);

  const newVassals = { ...vassals };
  if (terms.vassalize) newVassals[loserId] = winnerId;

  return {
    occupationPoints: points,
    money: newMoney,
    relations: newRelations,
    vassals: newVassals,
  };
}

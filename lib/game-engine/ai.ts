import type { Army } from "@/lib/types/army.types";
import type { Country, OccupationPoint } from "@/lib/types/game.types";
import type { Relations } from "@/lib/types/diplomacy.types";
import { computeNeighbors } from "./map-utils";
import { isCapitulated } from "./combat";
import { getRelation } from "./diplomacy";
import { SOLDIER_COST, armyCost, armySize } from "./economy";
import { warScore, type PeaceTerms } from "./peace";

/** AI decisions run every N in-game days, not every frame (spec). */
export const AI_DECISION_INTERVAL_DAYS = 3;

// Probability knobs — prototype values, tune freely.
const RECRUIT_CHANCE = 0.6;
const MAX_AI_ARMIES = 4;
const WAR_STRENGTH_RATIO = 1.4;
const WAR_CHANCE = 0.08;
const ALLIANCE_CHANCE = 0.015;
const COMMON_ENEMY_ALLIANCE_CHANCE = 0.1;
const VASSALIZE_CHANCE = 0.3;

export type AiAction =
  | { type: "recruit"; countryId: string }
  | { type: "declareWar"; a: string; b: string }
  | { type: "alliance"; a: string; b: string }
  | { type: "peace"; winnerId: string; loserId: string; terms: PeaceTerms }
  | { type: "move"; armyId: string; target: [number, number] };

export interface AiView {
  countries: Country[];
  occupationPoints: OccupationPoint[];
  armies: Army[];
  money: Record<string, number>;
  relations: Relations;
  vassals: Record<string, string>;
  playerCountryId: string;
}

// Neighbor lookup is geometry-only, so cache it per country list.
let neighborCache: { key: Country[]; value: Record<string, string[]> } | null =
  null;
function neighborsOf(countries: Country[]): Record<string, string[]> {
  if (!neighborCache || neighborCache.key !== countries) {
    neighborCache = { key: countries, value: computeNeighbors(countries) };
  }
  return neighborCache.value;
}

/** Rough military strength: fielded soldiers + soldiers the treasury could buy. */
function strengthOf(countryId: string, view: AiView): number {
  let fielded = 0;
  for (const a of view.armies) {
    if (a.ownerId === countryId) fielded += a.soldiers;
  }
  return fielded + (view.money[countryId] ?? 0) / SOLDIER_COST;
}

/**
 * Probability-based decisions for every AI country (spec: AI may use every
 * system the player can — war, peace, alliances, recruiting, movement).
 * Peace and alliance offers involving the PLAYER are never initiated by the
 * AI, because the player must consent through the UI; declaring war on the
 * player is allowed.
 */
export function decideAiActions(view: AiView): AiAction[] {
  const { countries, occupationPoints, armies, money, relations, vassals } =
    view;
  const neighbors = neighborsOf(countries);
  const actions: AiAction[] = [];

  for (const country of countries) {
    if (country.id === view.playerCountryId) continue;
    if (isCapitulated(country.id, occupationPoints)) continue;

    const myArmies = armies.filter((a) => a.ownerId === country.id);
    const atWarWith = countries.filter(
      (c) =>
        c.id !== country.id &&
        getRelation(relations, country.id, c.id) === "war"
    );

    // 1. Recruit while affordable and under the army cap.
    if (
      myArmies.length < MAX_AI_ARMIES &&
      (money[country.id] ?? 0) >= armyCost(armySize(country)) &&
      Math.random() < RECRUIT_CHANCE
    ) {
      actions.push({ type: "recruit", countryId: country.id });
    }

    // 2. End won wars against capitulated AI enemies (player wars are
    //    settled by the player through the peace modal).
    for (const enemy of atWarWith) {
      if (enemy.id === view.playerCountryId) continue;
      if (
        isCapitulated(enemy.id, occupationPoints) &&
        warScore(country.id, enemy.id, occupationPoints) > 0
      ) {
        actions.push({
          type: "peace",
          winnerId: country.id,
          loserId: enemy.id,
          terms: {
            keepTerritory: true,
            reparations: true,
            vassalize: Math.random() < VASSALIZE_CHANCE,
          },
        });
      }
    }

    // 3. Declare war on a clearly weaker neighbor — vassals stay loyal and
    //    countries already at war don't open second fronts.
    if (!vassals[country.id] && atWarWith.length === 0) {
      const myStrength = strengthOf(country.id, view);
      for (const neighborId of neighbors[country.id] ?? []) {
        if (getRelation(relations, country.id, neighborId) !== "peace") continue;
        if (isCapitulated(neighborId, occupationPoints)) continue;
        const ratio = myStrength / (strengthOf(neighborId, view) + 1);
        if (ratio >= WAR_STRENGTH_RATIO && Math.random() < WAR_CHANCE) {
          actions.push({ type: "declareWar", a: country.id, b: neighborId });
          break;
        }
      }
    }

    // 4. Offer alliances to fellow AI neighbors (more likely with a common enemy).
    for (const neighborId of neighbors[country.id] ?? []) {
      if (neighborId === view.playerCountryId) continue;
      if (getRelation(relations, country.id, neighborId) !== "peace") continue;
      const commonEnemy = atWarWith.some(
        (e) => getRelation(relations, neighborId, e.id) === "war"
      );
      const chance = commonEnemy
        ? COMMON_ENEMY_ALLIANCE_CHANCE
        : ALLIANCE_CHANCE;
      if (Math.random() < chance) {
        actions.push({ type: "alliance", a: country.id, b: neighborId });
        break;
      }
    }

    // 5. Order idle armies toward the nearest capturable enemy point —
    //    explicit targets only (same pathway as player right-clicks).
    for (const army of myArmies) {
      if (army.target) continue;
      let nearest: OccupationPoint | null = null;
      let nearestDist = Infinity;
      for (const p of occupationPoints) {
        if (getRelation(relations, country.id, p.ownerId) !== "war") continue;
        const d = Math.hypot(p.x - army.x, p.y - army.y);
        if (d < nearestDist) {
          nearest = p;
          nearestDist = d;
        }
      }
      // Standing on the point already? Nothing to order.
      if (nearest && nearestDist > 1) {
        actions.push({
          type: "move",
          armyId: army.id,
          target: [nearest.x, nearest.y],
        });
      }
    }
  }

  return actions;
}

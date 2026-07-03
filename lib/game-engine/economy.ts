import type { Country, OccupationPoint } from "@/lib/types/game.types";

/**
 * Economy formulas. Country power is indexed to map area (spec): bigger
 * country = higher income = bigger armies. All coefficients are prototype
 * values meant to be tuned by hand later.
 */
export const STARTING_MONEY = 1000;

/** Spec: 1 soldier costs 10 money. */
export const SOLDIER_COST = 10;

const BASE_INCOME_PER_DAY = 2;
const INCOME_PER_POWER = 2;
const SOLDIERS_PER_POWER = 1.5;
const MIN_ARMY_SIZE = 20;
const MAX_ARMY_SIZE = 200;

/** Share of a vassal's income paid to its overlord every tick. */
export const VASSAL_TRIBUTE = 0.33;

/** Country power, derived from its map area. */
export function countryPower(country: Country): number {
  return country.area / 1000;
}

/**
 * Daily income for every country at once. A country's economic value
 * (base + power) is split evenly across its occupation points, and each
 * point pays whoever HOLDS it — so capturing territory transfers income,
 * and a fully occupied country earns nothing. Vassals then forward a
 * tribute share to their overlord.
 */
export function computeIncomes(
  countries: Country[],
  occupationPoints: OccupationPoint[],
  vassals: Record<string, string>
): Record<string, number> {
  const incomes: Record<string, number> = Object.fromEntries(
    countries.map((c) => [c.id, 0])
  );

  const homePointCounts = new Map<string, number>();
  for (const p of occupationPoints) {
    homePointCounts.set(p.countryId, (homePointCounts.get(p.countryId) ?? 0) + 1);
  }
  const incomePerPoint = new Map<string, number>();
  for (const c of countries) {
    const count = homePointCounts.get(c.id);
    if (count) {
      incomePerPoint.set(
        c.id,
        (BASE_INCOME_PER_DAY + countryPower(c) * INCOME_PER_POWER) / count
      );
    }
  }

  for (const p of occupationPoints) {
    incomes[p.ownerId] =
      (incomes[p.ownerId] ?? 0) + (incomePerPoint.get(p.countryId) ?? 0);
  }

  for (const [vassalId, overlordId] of Object.entries(vassals)) {
    const tribute = (incomes[vassalId] ?? 0) * VASSAL_TRIBUTE;
    incomes[vassalId] = (incomes[vassalId] ?? 0) - tribute;
    incomes[overlordId] = (incomes[overlordId] ?? 0) + tribute;
  }

  return incomes;
}

/** Convenience for UI panels showing a single country. */
export function incomePerDay(
  countryId: string,
  countries: Country[],
  occupationPoints: OccupationPoint[],
  vassals: Record<string, string>
): number {
  return computeIncomes(countries, occupationPoints, vassals)[countryId] ?? 0;
}

/** Soldiers in a newly recruited army — stronger countries field bigger armies. */
export function armySize(country: Country): number {
  const size = Math.round(MIN_ARMY_SIZE + countryPower(country) * SOLDIERS_PER_POWER);
  return Math.min(MAX_ARMY_SIZE, Math.max(MIN_ARMY_SIZE, size));
}

export function armyCost(soldiers: number): number {
  return soldiers * SOLDIER_COST;
}

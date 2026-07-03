import { create } from "zustand";
import type {
  Country,
  CountryData,
  GameSpeed,
  OccupationPoint,
} from "@/lib/types/game.types";
import type { Army } from "@/lib/types/army.types";
import {
  buildCountries,
  generateOccupationPoints,
} from "@/lib/game-engine/map-utils";
import type { Relations } from "@/lib/types/diplomacy.types";
import { advanceArmies } from "@/lib/game-engine/combat";
import { setRelation } from "@/lib/game-engine/diplomacy";
import {
  STARTING_MONEY,
  armyCost,
  armySize,
  computeIncomes,
} from "@/lib/game-engine/economy";
import { applyPeace, type PeaceTerms } from "@/lib/game-engine/peace";
import { decideAiActions } from "@/lib/game-engine/ai";
import mapData from "@/lib/data/initial-map.json";

export const GAME_START_DATE = new Date(1936, 0, 1);

interface GameStore {
  countries: Country[];
  occupationPoints: OccupationPoint[];
  armies: Army[];
  /** Money per country id */
  money: Record<string, number>;
  /** Diplomatic status per country pair (missing = peace) */
  relations: Relations;
  /** vassalId -> overlordId */
  vassals: Record<string, string>;
  playerCountryId: string | null;
  selectedCountryId: string | null;
  selectedArmyId: string | null;
  speed: GameSpeed;
  /** In-game days elapsed since 1 Jan 1936 (fractional while a day is in progress) */
  time: number;

  initGame: (playerCountryId: string) => void;
  selectCountry: (id: string | null) => void;
  selectArmy: (id: string | null) => void;
  setSpeed: (speed: GameSpeed) => void;
  /** Recruits a new army for a country (player via W key / button, AI later). */
  createArmy: (countryId: string) => void;
  setArmyTarget: (armyId: string, target: [number, number]) => void;
  declareWar: (a: string, b: string) => void;
  /** Offers are accepted instantly for now; the AI step adds real decisions. */
  offerAlliance: (a: string, b: string) => void;
  /** Ends the war between winner and loser, applying the chosen treaty terms. */
  signPeace: (winnerId: string, loserId: string, terms: PeaceTerms) => void;
  /** One frame of game progress: time, army movement, captures, combat. */
  advanceGame: (deltaDays: number) => void;
  /** AI decision pass — runs every few in-game days from the tick loop. */
  runAiTick: () => void;
}

const countries = buildCountries(mapData.countries as CountryData[]);

let nextArmyId = 1;

export const useGameStore = create<GameStore>((set, get) => ({
  countries,
  occupationPoints: [],
  armies: [],
  money: {},
  relations: {},
  vassals: {},
  playerCountryId: null,
  selectedCountryId: null,
  selectedArmyId: null,
  speed: 1,
  time: 0,

  initGame: (playerCountryId) =>
    set({
      playerCountryId,
      selectedCountryId: null,
      selectedArmyId: null,
      speed: 1,
      time: 0,
      armies: [],
      occupationPoints: generateOccupationPoints(countries),
      money: Object.fromEntries(countries.map((c) => [c.id, STARTING_MONEY])),
      relations: {},
      vassals: {},
    }),

  selectCountry: (id) => set({ selectedCountryId: id, selectedArmyId: null }),

  selectArmy: (id) =>
    set(
      id
        ? { selectedArmyId: id, selectedCountryId: null }
        : { selectedArmyId: null }
    ),

  setSpeed: (speed) => set({ speed }),

  createArmy: (countryId) => {
    const { money, occupationPoints, armies } = get();
    const country = countries.find((c) => c.id === countryId);
    if (!country) return;
    const soldiers = armySize(country);
    const cost = armyCost(soldiers);
    if ((money[countryId] ?? 0) < cost) return;

    // Spawn at an occupation point the country still controls (guaranteed to
    // be inside its territory); no point left means the country is occupied.
    const home = occupationPoints.find(
      (p) => p.countryId === countryId && p.ownerId === countryId
    );
    if (!home) return;

    const army: Army = {
      id: `army-${nextArmyId++}`,
      ownerId: countryId,
      x: home.x + (Math.random() - 0.5) * 8,
      y: home.y + (Math.random() - 0.5) * 8,
      soldiers,
      target: null,
    };
    set({
      armies: [...armies, army],
      money: { ...money, [countryId]: money[countryId] - cost },
    });
  },

  setArmyTarget: (armyId, target) =>
    set((state) => ({
      armies: state.armies.map((a) =>
        a.id === armyId ? { ...a, target } : a
      ),
    })),

  declareWar: (a, b) =>
    set((state) => ({ relations: setRelation(state.relations, a, b, "war") })),

  offerAlliance: (a, b) =>
    set((state) => ({
      relations: setRelation(state.relations, a, b, "alliance"),
    })),

  signPeace: (winnerId, loserId, terms) =>
    set((state) =>
      applyPeace(
        winnerId,
        loserId,
        terms,
        state.occupationPoints,
        state.money,
        state.relations,
        state.vassals
      )
    ),

  runAiTick: () => {
    const state = get();
    if (!state.playerCountryId) return;
    // AI decisions go through the same actions the player uses.
    const actions = decideAiActions({
      countries: state.countries,
      occupationPoints: state.occupationPoints,
      armies: state.armies,
      money: state.money,
      relations: state.relations,
      vassals: state.vassals,
      playerCountryId: state.playerCountryId,
    });
    for (const action of actions) {
      const s = get();
      switch (action.type) {
        case "recruit":
          s.createArmy(action.countryId);
          break;
        case "declareWar":
          s.declareWar(action.a, action.b);
          break;
        case "alliance":
          s.offerAlliance(action.a, action.b);
          break;
        case "peace":
          s.signPeace(action.winnerId, action.loserId, action.terms);
          break;
        case "move":
          s.setArmyTarget(action.armyId, action.target);
          break;
      }
    }
  },

  advanceGame: (deltaDays) =>
    set((state) => {
      const result = advanceArmies(
        state.armies,
        state.countries,
        state.occupationPoints,
        state.relations,
        deltaDays
      );

      // Income accrues continuously with delta-time (spec: income per tick,
      // indexed to country power). Held points pay their holder, vassals
      // forward tribute to their overlord.
      const incomes = computeIncomes(
        state.countries,
        result.occupationPoints,
        state.vassals
      );
      const money = { ...state.money };
      for (const country of state.countries) {
        money[country.id] =
          (money[country.id] ?? 0) + (incomes[country.id] ?? 0) * deltaDays;
      }

      return {
        time: state.time + deltaDays,
        armies: result.armies,
        occupationPoints: result.occupationPoints,
        money,
        // Deselect an army that died in combat.
        selectedArmyId:
          state.selectedArmyId &&
          result.armies.some((a) => a.id === state.selectedArmyId)
            ? state.selectedArmyId
            : null,
      };
    }),
}));

export function getGameDate(time: number): Date {
  const date = new Date(GAME_START_DATE);
  date.setDate(date.getDate() + Math.floor(time));
  return date;
}

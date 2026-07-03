export type DiplomaticStatus = "peace" | "war" | "alliance";

/** Relation per country pair, keyed by pairKey(a, b). Missing = peace. */
export type Relations = Record<string, DiplomaticStatus>;

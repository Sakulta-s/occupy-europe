export type SizeClass = "small" | "medium" | "large";

/** 0 = paused */
export type GameSpeed = 0 | 1 | 2 | 4;

export interface CountryData {
  id: string;
  name: string;
  color: string;
  /** Single closed polygon in map coordinates (1000x1000 canvas) */
  points: [number, number][];
}

export interface Country extends CountryData {
  area: number;
  sizeClass: SizeClass;
}

export interface OccupationPoint {
  id: string;
  /** Country the point originally belongs to */
  countryId: string;
  /** Country currently controlling the point */
  ownerId: string;
  x: number;
  y: number;
}

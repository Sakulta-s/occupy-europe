export interface Army {
  id: string;
  /** Country the army belongs to */
  ownerId: string;
  x: number;
  y: number;
  soldiers: number;
  /** Manual move order (right-click). Null = holding position. */
  target: [number, number] | null;
}

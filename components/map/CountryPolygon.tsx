"use client";

import type { Country } from "@/lib/types/game.types";
import type { DiplomaticStatus } from "@/lib/types/diplomacy.types";
import { polygonCentroid } from "@/lib/game-engine/map-utils";

interface Props {
  country: Country;
  isSelected: boolean;
  isPlayer: boolean;
  /** Current map zoom — small-country labels are hidden when zoomed out */
  zoom: number;
  /**
   * Set when the country is fully held by someone else. During an active
   * war it renders as a striped overlay (military occupation); after a
   * peace treaty the polygon takes the occupier's color (annexed).
   */
  occupier: { id: string; color: string; atWar: boolean } | null;
  /** Relation to the player (border color: war = red, alliance = green) */
  relationToPlayer: DiplomaticStatus;
  onSelect: (id: string) => void;
}

export default function CountryPolygon({
  country,
  isSelected,
  isPlayer,
  zoom,
  occupier,
  relationToPlayer,
  onSelect,
}: Props) {
  const annexed = occupier !== null && !occupier.atWar;
  const showLabel = country.sizeClass !== "small" || zoom >= 3 || isSelected;
  const stroke = isSelected
    ? "#ffffff"
    : isPlayer
      ? "#ffd700"
      : relationToPlayer === "war"
        ? "#f85149"
        : relationToPlayer === "alliance"
          ? "#7ee787"
          : "#0d1117";
  const strokeWidth =
    isSelected || isPlayer || relationToPlayer !== "peace" ? 2.5 : 1;
  const [cx, cy] = polygonCentroid(country.points);
  const pointsAttr = country.points.map(([x, y]) => `${x},${y}`).join(" ");

  return (
    <g
      onClick={(e) => {
        e.stopPropagation();
        onSelect(country.id);
      }}
      style={{ cursor: "pointer" }}
    >
      <polygon
        points={pointsAttr}
        fill={annexed ? occupier.color : country.color}
        stroke={stroke}
        strokeWidth={strokeWidth}
        opacity={isSelected ? 1 : 0.88}
      >
        <title>{country.name}</title>
      </polygon>
      {occupier?.atWar && (
        <polygon
          points={pointsAttr}
          fill={`url(#occupied-${occupier.id})`}
          stroke="none"
          pointerEvents="none"
        />
      )}
      {showLabel && (
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        fontSize={country.sizeClass === "small" ? 7 : 11}
        fill="#ffffff"
        stroke="#000000"
        strokeWidth={0.35}
        paintOrder="stroke"
        pointerEvents="none"
        style={{ userSelect: "none" }}
      >
        {country.name}
      </text>
      )}
    </g>
  );
}

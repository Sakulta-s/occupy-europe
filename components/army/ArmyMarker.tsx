"use client";

import type { Army } from "@/lib/types/army.types";

interface Props {
  army: Army;
  color: string;
  isSelected: boolean;
  onSelect: (id: string) => void;
}

export default function ArmyMarker({ army, color, isSelected, onSelect }: Props) {
  return (
    <g
      onClick={(e) => {
        e.stopPropagation();
        onSelect(army.id);
      }}
      style={{ cursor: "pointer" }}
    >
      {/* Movement order indicator */}
      {army.target && (
        <line
          x1={army.x}
          y1={army.y}
          x2={army.target[0]}
          y2={army.target[1]}
          stroke="#ffffff"
          strokeWidth={0.6}
          strokeDasharray="3 3"
          opacity={0.5}
          pointerEvents="none"
        />
      )}
      {/* Invisible, larger hit area for touch */}
      <circle cx={army.x} cy={army.y} r={10} fill="transparent" />
      <circle
        cx={army.x}
        cy={army.y}
        r={6}
        fill={color}
        stroke={isSelected ? "#ffffff" : "#0d1117"}
        strokeWidth={isSelected ? 2 : 1}
      />
      <text
        x={army.x}
        y={army.y + 2.5}
        textAnchor="middle"
        fontSize={6.5}
        fontWeight={700}
        fill="#ffffff"
        stroke="#000000"
        strokeWidth={0.3}
        paintOrder="stroke"
        pointerEvents="none"
        style={{ userSelect: "none" }}
      >
        {army.soldiers}
      </text>
    </g>
  );
}

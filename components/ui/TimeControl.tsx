"use client";

import type { GameSpeed } from "@/lib/types/game.types";
import { getGameDate, useGameStore } from "@/store/gameStore";

const SPEEDS: { value: GameSpeed; label: string }[] = [
  { value: 0, label: "⏸" },
  { value: 1, label: "1x" },
  { value: 2, label: "2x" },
  { value: 4, label: "4x" },
];

export default function TimeControl() {
  const speed = useGameStore((s) => s.speed);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const time = useGameStore((s) => s.time);

  const date = getGameDate(time).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        background: "#161b26",
        border: "1px solid #30363d",
        borderRadius: 8,
        padding: "8px 12px",
      }}
    >
      <span
        style={{
          fontVariantNumeric: "tabular-nums",
          minWidth: 100,
          fontWeight: 600,
        }}
      >
        {date}
      </span>
      {SPEEDS.map(({ value, label }) => (
        <button
          key={value}
          onClick={() => setSpeed(value)}
          style={{
            width: 40,
            height: 30,
            borderRadius: 6,
            border: "1px solid #30363d",
            background: speed === value ? "#2f6feb" : "#1c2333",
            color: "#e6edf3",
            fontWeight: speed === value ? 700 : 400,
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

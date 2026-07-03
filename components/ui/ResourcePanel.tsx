"use client";

import { useGameStore } from "@/store/gameStore";
import { armyCost, armySize, incomePerDay } from "@/lib/game-engine/economy";

export default function ResourcePanel() {
  const playerCountryId = useGameStore((s) => s.playerCountryId);
  const countries = useGameStore((s) => s.countries);
  const money = useGameStore((s) => s.money);
  const armies = useGameStore((s) => s.armies);
  const createArmy = useGameStore((s) => s.createArmy);
  const occupationPoints = useGameStore((s) => s.occupationPoints);
  const vassals = useGameStore((s) => s.vassals);

  const player = countries.find((c) => c.id === playerCountryId);
  if (!player) return null;

  const balance = money[player.id] ?? 0;
  const soldiers = armySize(player);
  const cost = armyCost(soldiers);
  const income = incomePerDay(player.id, countries, occupationPoints, vassals);
  const armyCount = armies.filter((a) => a.ownerId === player.id).length;

  return (
    <div className="hud-panel resource-panel">
      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span
          style={{
            width: 14,
            height: 14,
            borderRadius: 3,
            background: player.color,
            display: "inline-block",
          }}
        />
        <strong>{player.name}</strong>
      </span>
      <span style={{ color: "#f0d060", fontVariantNumeric: "tabular-nums" }}>
        💰 {Math.floor(balance)}
        <span style={{ color: "#7ee787", fontSize: 12, marginLeft: 4 }}>
          +{income.toFixed(1)}/day
        </span>
      </span>
      <span style={{ color: "#a5b1c2" }}>⚔ {armyCount}</span>
      <button
        onClick={() => createArmy(player.id)}
        disabled={balance < cost}
        style={{
          padding: "6px 10px",
          borderRadius: 6,
          border: "1px solid #30363d",
          background: balance >= cost ? "#2f6feb" : "#1c2333",
          color: balance >= cost ? "#ffffff" : "#5b6470",
          fontSize: 13,
        }}
        title="Recruit a new army (or press W)"
      >
        Recruit Army (W) — {soldiers} ⚔ / {cost} 💰
      </button>
    </div>
  );
}

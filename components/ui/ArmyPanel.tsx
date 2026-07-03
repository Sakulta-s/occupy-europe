"use client";

import { useGameStore } from "@/store/gameStore";

export default function ArmyPanel() {
  const selectedArmyId = useGameStore((s) => s.selectedArmyId);
  const armies = useGameStore((s) => s.armies);
  const countries = useGameStore((s) => s.countries);
  const selectArmy = useGameStore((s) => s.selectArmy);

  const army = armies.find((a) => a.id === selectedArmyId);
  if (!army) return null;

  const owner = countries.find((c) => c.id === army.ownerId);

  return (
    <div className="hud-panel army-panel">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              background: owner?.color ?? "#888888",
              display: "inline-block",
            }}
          />
          <strong>Army</strong>
          <span style={{ fontSize: 12, color: "#8b949e" }}>{owner?.name}</span>
        </div>
        <button
          onClick={() => selectArmy(null)}
          style={{
            background: "none",
            border: "none",
            color: "#8b949e",
            fontSize: 16,
          }}
        >
          ✕
        </button>
      </div>
      <div style={{ fontSize: 13, color: "#a5b1c2", lineHeight: 1.8 }}>
        <div>
          Soldiers: <b style={{ color: "#e6edf3" }}>{army.soldiers}</b>
        </div>
        <div>
          Status:{" "}
          <b style={{ color: "#e6edf3" }}>
            {army.target ? "Moving" : "Holding position"}
          </b>
        </div>
        <div style={{ marginTop: 8, fontSize: 12, color: "#8b949e" }}>
          Right-click (or tap) the map to move this army.
        </div>
      </div>
    </div>
  );
}

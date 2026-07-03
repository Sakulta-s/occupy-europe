"use client";

import { useState } from "react";
import { useGameStore } from "@/store/gameStore";
import { isCapitulated } from "@/lib/game-engine/combat";
import {
  REPARATIONS_SHARE,
  WHITE_PEACE,
  warScore,
} from "@/lib/game-engine/peace";

interface Props {
  enemyId: string;
  onClose: () => void;
}

/**
 * Peace treaty dialog. If the player is winning they dictate terms
 * (spec: reparations / territory / vassalage, any combination); otherwise
 * only a white peace (status quo ante) is available.
 */
export default function PeaceModal({ enemyId, onClose }: Props) {
  const playerCountryId = useGameStore((s) => s.playerCountryId)!;
  const countries = useGameStore((s) => s.countries);
  const occupationPoints = useGameStore((s) => s.occupationPoints);
  const money = useGameStore((s) => s.money);
  const signPeace = useGameStore((s) => s.signPeace);

  const [keepTerritory, setKeepTerritory] = useState(false);
  const [reparations, setReparations] = useState(false);
  const [vassalize, setVassalize] = useState(false);

  const enemy = countries.find((c) => c.id === enemyId);
  if (!enemy) return null;

  const score = warScore(playerCountryId, enemyId, occupationPoints);
  const playerWinning = score > 0;
  const enemyCapitulated = isCapitulated(enemyId, occupationPoints);
  const capturedCount = occupationPoints.filter(
    (p) => p.countryId === enemyId && p.ownerId === playerCountryId
  ).length;
  const reparationsAmount = Math.floor(
    (money[enemyId] ?? 0) * REPARATIONS_SHARE
  );

  const sign = () => {
    signPeace(
      playerCountryId,
      enemyId,
      playerWinning ? { keepTerritory, reparations, vassalize } : WHITE_PEACE
    );
    onClose();
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 100,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 360,
          background: "#161b26",
          border: "1px solid #30363d",
          borderRadius: 10,
          padding: 20,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ fontSize: 18, marginBottom: 4 }}>
          Peace Treaty with {enemy.name}
        </h2>
        <div style={{ fontSize: 12, color: "#8b949e", marginBottom: 16 }}>
          War score: {score > 0 ? `+${score}` : score}
          {enemyCapitulated && " — enemy capitulated"}
        </div>

        {playerWinning ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <TermCheckbox
              checked={keepTerritory}
              onChange={setKeepTerritory}
              label={`Take territory — keep the ${capturedCount} occupation point${capturedCount === 1 ? "" : "s"} you hold`}
            />
            <TermCheckbox
              checked={reparations}
              onChange={setReparations}
              label={`War reparations — ${enemy.name} pays you ${reparationsAmount} money`}
            />
            <TermCheckbox
              checked={vassalize}
              onChange={setVassalize}
              disabled={!enemyCapitulated}
              label={
                enemyCapitulated
                  ? `Vassalize — ${enemy.name} becomes your vassal (pays tribute)`
                  : "Vassalize — requires full occupation"
              }
            />
          </div>
        ) : (
          <div style={{ fontSize: 13, color: "#a5b1c2", lineHeight: 1.6 }}>
            You are not winning this war — only a <b>white peace</b> is
            possible. All captured territory returns to its original owners.
          </div>
        )}

        <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
          <button
            onClick={sign}
            style={{
              flex: 1,
              padding: "8px 12px",
              borderRadius: 6,
              border: "none",
              background: "#2f6feb",
              color: "#ffffff",
              fontWeight: 600,
            }}
          >
            {playerWinning ? "Sign Treaty" : "White Peace"}
          </button>
          <button
            onClick={onClose}
            style={{
              padding: "8px 12px",
              borderRadius: 6,
              border: "1px solid #30363d",
              background: "#1c2333",
              color: "#e6edf3",
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function TermCheckbox({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <label
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 8,
        fontSize: 13,
        color: disabled ? "#5b6470" : "#e6edf3",
        cursor: disabled ? "not-allowed" : "pointer",
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        style={{ marginTop: 2 }}
      />
      <span>{label}</span>
    </label>
  );
}

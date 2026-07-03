"use client";

import { useState } from "react";
import { useGameStore } from "@/store/gameStore";
import PeaceModal from "./PeaceModal";
import { getOccupier } from "@/lib/game-engine/combat";
import { incomePerDay } from "@/lib/game-engine/economy";
import { getRelation } from "@/lib/game-engine/diplomacy";

const RELATION_LABEL = {
  peace: { text: "At Peace", color: "#a5b1c2" },
  war: { text: "At War", color: "#f85149" },
  alliance: { text: "Allied", color: "#7ee787" },
} as const;

const diploButtonStyle: React.CSSProperties = {
  flex: 1,
  padding: "6px 8px",
  borderRadius: 6,
  border: "1px solid #30363d",
  background: "#1c2333",
  color: "#e6edf3",
  fontSize: 12,
};

export default function CountryPanel() {
  const selectedCountryId = useGameStore((s) => s.selectedCountryId);
  const playerCountryId = useGameStore((s) => s.playerCountryId);
  const countries = useGameStore((s) => s.countries);
  const occupationPoints = useGameStore((s) => s.occupationPoints);
  const selectCountry = useGameStore((s) => s.selectCountry);

  const money = useGameStore((s) => s.money);
  const relations = useGameStore((s) => s.relations);
  const vassals = useGameStore((s) => s.vassals);
  const declareWar = useGameStore((s) => s.declareWar);
  const offerAlliance = useGameStore((s) => s.offerAlliance);
  const [peaceModalOpen, setPeaceModalOpen] = useState(false);
  const country = countries.find((c) => c.id === selectedCountryId);
  if (!country) return null;

  const points = occupationPoints.filter((op) => op.countryId === country.id);
  const controlled = points.filter((op) => op.ownerId === country.id).length;
  const occupierId = getOccupier(country.id, occupationPoints);
  const occupier = countries.find((c) => c.id === occupierId);
  const overlord = countries.find((c) => c.id === vassals[country.id]);

  return (
    <div className="hud-panel country-panel">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 14,
              height: 14,
              borderRadius: 3,
              background: country.color,
              display: "inline-block",
            }}
          />
          <strong>{country.name}</strong>
          {country.id === playerCountryId && (
            <span style={{ fontSize: 11, color: "#ffd700" }}>(You)</span>
          )}
        </div>
        <button
          onClick={() => selectCountry(null)}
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
          Size: <b style={{ color: "#e6edf3" }}>{country.sizeClass}</b>
        </div>
        <div>
          Occupation points:{" "}
          <b style={{ color: "#e6edf3" }}>
            {controlled}/{points.length}
          </b>{" "}
          controlled
        </div>
        <div>
          Treasury:{" "}
          <b style={{ color: "#e6edf3" }}>
            {Math.floor(money[country.id] ?? 0)}
          </b>{" "}
          <span style={{ color: "#7ee787", fontSize: 12 }}>
            +{incomePerDay(country.id, countries, occupationPoints, vassals).toFixed(1)}/day
          </span>
        </div>
        {occupier && (
          <div style={{ color: "#f85149", fontWeight: 700, marginTop: 4 }}>
            OCCUPIED by {occupier.name}
          </div>
        )}
        {overlord && (
          <div style={{ color: "#d2a8ff", fontWeight: 700, marginTop: 4 }}>
            Vassal of {overlord.name}
          </div>
        )}
      </div>
      {playerCountryId && country.id !== playerCountryId && (
        <DiplomacySection
          relation={getRelation(relations, playerCountryId, country.id)}
          onDeclareWar={() => declareWar(playerCountryId, country.id)}
          onOfferPeace={() => setPeaceModalOpen(true)}
          onOfferAlliance={() => offerAlliance(playerCountryId, country.id)}
        />
      )}
      {peaceModalOpen && (
        <PeaceModal
          enemyId={country.id}
          onClose={() => setPeaceModalOpen(false)}
        />
      )}
    </div>
  );
}

function DiplomacySection({
  relation,
  onDeclareWar,
  onOfferPeace,
  onOfferAlliance,
}: {
  relation: keyof typeof RELATION_LABEL;
  onDeclareWar: () => void;
  onOfferPeace: () => void;
  onOfferAlliance: () => void;
}) {
  const label = RELATION_LABEL[relation];
  return (
    <div
      style={{ marginTop: 12, borderTop: "1px solid #30363d", paddingTop: 10 }}
    >
      <div style={{ fontSize: 13, marginBottom: 8 }}>
        Relation:{" "}
        <b style={{ color: label.color }}>{label.text}</b>
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        {relation !== "war" && (
          <button
            onClick={onDeclareWar}
            style={{ ...diploButtonStyle, color: "#f85149" }}
          >
            ⚔ Declare War
          </button>
        )}
        {relation === "war" && (
          <button onClick={onOfferPeace} style={diploButtonStyle}>
            🕊 Offer Peace
          </button>
        )}
        {relation === "peace" && (
          <button
            onClick={onOfferAlliance}
            style={{ ...diploButtonStyle, color: "#7ee787" }}
          >
            🤝 Alliance
          </button>
        )}
      </div>
    </div>
  );
}

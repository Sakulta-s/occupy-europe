"use client";

import { useRouter } from "next/navigation";
import { useGameStore } from "@/store/gameStore";

export default function HomePage() {
  const router = useRouter();
  const countries = useGameStore((s) => s.countries);
  const initGame = useGameStore((s) => s.initGame);

  const sorted = [...countries].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main
      style={{
        height: "100vh",
        overflowY: "auto",
        padding: "48px 24px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <h1 style={{ fontSize: 36, marginBottom: 8 }}>Occupy Europe</h1>
      <p style={{ color: "#8b949e", marginBottom: 32 }}>
        Choose your nation — Europe, 1936
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
          gap: 10,
          width: "100%",
          maxWidth: 900,
        }}
      >
        {sorted.map((country) => (
          <button
            key={country.id}
            onClick={() => {
              initGame(country.id);
              router.push("/game");
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "12px 14px",
              background: "#161b26",
              border: "1px solid #30363d",
              borderRadius: 8,
              color: "#e6edf3",
              fontSize: 14,
              textAlign: "left",
            }}
          >
            <span
              style={{
                width: 16,
                height: 16,
                borderRadius: 4,
                background: country.color,
                flexShrink: 0,
              }}
            />
            <span style={{ flex: 1 }}>{country.name}</span>
            <span style={{ fontSize: 11, color: "#8b949e" }}>
              {country.sizeClass}
            </span>
          </button>
        ))}
      </div>
    </main>
  );
}

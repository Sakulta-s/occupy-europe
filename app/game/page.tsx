"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import GameMap from "@/components/map/GameMap";
import TimeControl from "@/components/ui/TimeControl";
import CountryPanel from "@/components/ui/CountryPanel";
import ResourcePanel from "@/components/ui/ResourcePanel";
import ArmyPanel from "@/components/ui/ArmyPanel";
import { useGameStore } from "@/store/gameStore";
import { startGameLoop } from "@/lib/game-engine/tick";

export default function GamePage() {
  const router = useRouter();
  const playerCountryId = useGameStore((s) => s.playerCountryId);

  // The store lives in memory only — landing here directly (e.g. a page
  // refresh) means no game was initialized, so go back to country selection.
  useEffect(() => {
    if (!playerCountryId) router.replace("/");
  }, [playerCountryId, router]);

  useEffect(() => {
    if (!playerCountryId) return;
    return startGameLoop();
  }, [playerCountryId]);

  // Spec: pressing W recruits a new army for the player.
  useEffect(() => {
    if (!playerCountryId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.key.toLowerCase() !== "w") return;
      useGameStore.getState().createArmy(playerCountryId);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playerCountryId]);

  if (!playerCountryId) return null;

  return (
    <main style={{ height: "100vh", position: "relative" }}>
      <GameMap />
      <ResourcePanel />
      <CountryPanel />
      <ArmyPanel />
      <div className="time-control-wrap">
        <TimeControl />
      </div>
    </main>
  );
}

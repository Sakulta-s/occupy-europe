import { useGameStore } from "@/store/gameStore";
import { AI_DECISION_INTERVAL_DAYS } from "./ai";

/** Real milliseconds for one in-game day at 1x speed. */
const MS_PER_DAY = 2000;

/**
 * Starts the main game loop. Uses requestAnimationFrame with delta-time so
 * game days advance proportionally to real elapsed time regardless of frame
 * rate (no fixed setInterval drift). Returns a cleanup function.
 */
export function startGameLoop(): () => void {
  let rafId: number;
  let lastTimestamp: number | null = null;

  const frame = (timestamp: number) => {
    if (lastTimestamp !== null) {
      const deltaMs = timestamp - lastTimestamp;
      const { speed, time, advanceGame } = useGameStore.getState();

      if (speed > 0) {
        const deltaDays = (deltaMs / MS_PER_DAY) * speed;
        advanceGame(deltaDays);

        const previousDay = Math.floor(time);
        const currentDay = Math.floor(time + deltaDays);
        for (let day = previousDay + 1; day <= currentDay; day++) {
          onDayTick(day);
        }
      }
    }
    lastTimestamp = timestamp;
    rafId = requestAnimationFrame(frame);
  };

  rafId = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(rafId);
}

/**
 * Runs once per completed in-game day. The AI decision pass runs every few
 * days (spec: not every tick, for performance).
 */
function onDayTick(day: number): void {
  if (day % AI_DECISION_INTERVAL_DAYS === 0) {
    useGameStore.getState().runAiTick();
  }
}

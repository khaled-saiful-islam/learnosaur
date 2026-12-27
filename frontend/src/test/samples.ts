import type { GameContent, Level, Subject } from "../features/games/content";

type Sample = { title: string; subject: Subject; year: number; level: Level; content: GameContent };

/** The server's own sample games. It has checked that they fit their shapes. */
const files = import.meta.glob<Sample>("../../../backend/app/games/samples/*.json", {
  eager: true,
  import: "default",
});
export const SAMPLES = Object.values(files);

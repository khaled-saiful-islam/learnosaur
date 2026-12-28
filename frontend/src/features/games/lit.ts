import { useGame } from "./GameContext";

/** For a button's own style, together with `useLit` */
export const LIT =
  "data-lit:scale-108 data-lit:outline-4 data-lit:outline-offset-2 data-lit:outline-yolk";

/**
 * Hearing "Play again" doesn't tell a child who can't read which button that is. So each button is
 * lit while its own words are read.
 */
export function useLit() {
  const { listen, voice } = useGame();
  return (text: string) => (listen && voice.speaking === text ? { "data-lit": "" } : {});
}

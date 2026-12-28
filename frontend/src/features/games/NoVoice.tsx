import { useGame } from "./GameContext";

/** Nothing here could read aloud, so a child who can't read needs someone. */
export function NoVoice() {
  const { listen, voice } = useGame();
  if (!listen || voice.canSpeak) return null;
  return (
    <p className="font-bold">We can't read aloud just now. Ask a grown-up to read with you.</p>
  );
}

import { useMemo, useSyncExternalStore } from "react";

/** Short and soft, and only after a tap. The game never depends on hearing them. */

/** Five notes that sound good in any order, like a small xylophone. Then the same ones higher. */
const LADDER = [220, 247, 277, 330, 370];
const step = (i: number) => (LADDER[i % LADDER.length] ?? 220) * 2 ** Math.floor(i / LADDER.length);

/** Fifteen notes is as high as it may go. A longer game then climbs again, from a bit above the start. */
const TOP = 15;
const climb = (i: number) => step(i < TOP ? i : 5 + ((i - TOP) % (TOP - 5)));

/** When each star opens: see `ui/art/Stars.tsx`. */
const STAR_S = 0.35;

type Note = { pitch: number; at: number; loud?: number; long?: number };
export type Sound = "right" | "step" | "wrong" | "finish";

const TUNES: Record<Sound, (i: number) => Note[]> = {
  right: (i) => [
    { pitch: climb(i), at: 0 },
    { pitch: climb(i) * 1.5, at: 0.09, loud: 0.7 },
  ],
  /** One plate of several. Softer than a whole item, so that one still feels like more. */
  step: (i) => [{ pitch: climb(i), at: 0, loud: 0.6, long: 0.3 }],
  // Down a little, like "oh?". Never a buzzer.
  wrong: () => [
    { pitch: 294, at: 0, loud: 0.6 },
    { pitch: 247, at: 0.16, loud: 0.5, long: 0.5 },
  ],
  /** A note for each star, and then all together */
  finish: (stars) => [
    ...Array.from({ length: stars }, (_, i) => ({
      pitch: step(5 + i * 2),
      at: STAR_S * (i + 1),
      long: 0.9,
    })),
    ...[5, 8, 10].map((i) => ({
      pitch: step(i),
      at: STAR_S * (stars + 1),
      loud: 0.7,
      long: 1.2,
    })),
  ],
};

/** One for the whole app: browsers allow only a few. It exists from the first tap in a game. */
let speaker: AudioContext | null = null;
let on = true;
const listeners = new Set<() => void>();

function unlock() {
  try {
    speaker ??= new AudioContext();
    void speaker.resume();
  } catch {
    speaker = null; // No sound on this device.
  }
}

/** A wooden bar: the note, and a quiet higher one that fades at once. */
function strike(into: AudioContext, { pitch, at, loud = 1, long = 0.45 }: Note) {
  const from = into.currentTime + at;
  for (const [times, volume, length] of [
    [1, 0.16, long],
    [4, 0.03, 0.09],
  ] as const) {
    const tone = into.createOscillator();
    const gain = into.createGain();
    tone.type = "sine";
    tone.frequency.value = pitch * times;
    gain.gain.setValueAtTime(0.0001, from);
    gain.gain.linearRampToValueAtTime(volume * loud, from + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, from + length);
    tone.connect(gain).connect(into.destination);
    tone.start(from);
    tone.stop(from + length + 0.02);
  }
}

function play(sound: Sound, i = 0) {
  if (!on || speaker?.state !== "running") return;
  for (const note of TUNES[sound](i)) strike(speaker, note);
}

function set(next: boolean) {
  on = next;
  for (const tell of listeners) tell();
}

function listen(tell: () => void) {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
}

/** Sound is on whenever the app opens. A child who can't read needs it. */
export function startWithSound() {
  speaker = null;
  set(true);
}

/** The game's sounds, and the switch for them. It keeps its place until the app is closed. */
export function useSounds() {
  const isOn = useSyncExternalStore(listen, () => on);
  return useMemo(
    () => ({
      on: isOn,
      toggle: () => {
        set(!isOn);
      },
      play,
      unlock,
    }),
    [isOn],
  );
}

import { useEffect, useMemo } from "react";

const TICK_MS = 100;
/** Time to look up, and then to read each letter. A child of six or seven reads slowly. */
const LOOK_MS = 1_600;
const LETTER_MS = 85;
/** Until now it's the second tap of a double tap. After it, someone wants to go on. */
const EARLIEST_MS = 600;
/** If a voice never ends, the game goes on without it. */
const LONGEST_MS = 20_000;

const timeToRead = (text: string) => LOOK_MS + text.length * LETTER_MS;

function createReadingTime() {
  let timer: ReturnType<typeof setInterval> | undefined;
  let passed = 0;
  let speaking: string | null = null;
  let done: (() => void) | null = null;

  const end = () => {
    clearInterval(timer);
    done?.();
    done = null;
  };
  return {
    /** Over once it's read. Never, if the page has closed. */
    read: (text: string) =>
      new Promise<void>((resolve) => {
        passed = 0;
        done = resolve;
        timer = setInterval(() => {
          passed += TICK_MS;
          const isHeard = speaking !== text || passed >= LONGEST_MS;
          if (passed >= timeToRead(text) && isHeard) end();
        }, TICK_MS);
      }),
    goOn: () => {
      if (passed >= EARLIEST_MS) end();
    },
    nowSaying: (text: string | null) => {
      speaking = text;
    },
    forget: () => {
      clearInterval(timer);
      done = null;
    },
  };
}

/**
 * Keeps something on the screen for as long as a child needs to read it, or to hear it to its end.
 * `goOn` ends it sooner. It's for reading, not for show, so it's the same with less movement.
 */
export function useReadingTime(speaking: string | null) {
  const time = useMemo(() => createReadingTime(), []);
  useEffect(() => {
    time.nowSaying(speaking);
  }, [time, speaking]);
  useEffect(() => time.forget, [time]);
  return time;
}

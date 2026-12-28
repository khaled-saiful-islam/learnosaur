/** The server may still have to make the sound, and a line can go quiet halfway. */
const SERVER_QUIET_MS = 5_000;
/** After a failure, use the device's voice for a while instead of waiting every time. */
const SERVER_RESTS_MS = 30_000;
/** Some devices offer a voice, take the words, and never say them. */
const DEVICE_QUIET_MS = 3_000;
/** 160 characters, spoken slowly, are over long before this. */
const DEVICE_LONGEST_MS = 40_000;
/** A sound file with no sound in it */
const SILENCE =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

export type VoiceState = {
  /** False when nothing could say the last thing. The screen has to say so. */
  canSpeak: boolean;
  /** What's being said now, so the screen can show it. */
  speaking: string | null;
};

const clipOf = (gameId: string, text: string) =>
  `/api/voice/${gameId}?text=${encodeURIComponent(text)}`;

/** Something being said. `finish` can be called more than once; only the first time counts. */
function untilOver(start: (finish: (spoken: boolean) => void, over: AbortSignal) => void) {
  const over = new AbortController();
  let finish: (spoken: boolean) => void = () => undefined;
  const spoken = new Promise<boolean>((resolve) => {
    finish = (it) => {
      over.abort();
      resolve(it);
    };
    start(finish, over.signal);
  });
  return {
    spoken,
    stop: () => {
      finish(false);
    },
  };
}

/** Calls `then` when nothing has happened for a while. Call the result each time something does. */
function whenQuiet(ms: number, over: AbortSignal, then: () => void) {
  let timer = setTimeout(then, ms);
  over.addEventListener("abort", () => {
    clearTimeout(timer);
  });
  return (nextMs = ms) => {
    clearTimeout(timer);
    if (!over.aborted) timer = setTimeout(then, nextMs);
  };
}

/** Something that has to end before the device can say the next thing */
const ending = new WeakMap<SpeechSynthesis, Promise<void>>();

/**
 * Stops the device's voice. If it's stopped before it has started, Chrome on a Mac never speaks
 * again, on any page (seen on 2026-12-28). So let it start first.
 */
function stopDevice(device: SpeechSynthesis, words: SpeechSynthesisUtterance, hasStarted: boolean) {
  if (hasStarted) {
    device.cancel();
    return;
  }
  const waiting = new Promise<void>((resolve) => {
    const over = new AbortController();
    const done = () => {
      over.abort();
      if (ending.get(device) === waiting) ending.delete(device);
      resolve();
    };
    const signal = { signal: over.signal };
    words.addEventListener(
      "start",
      () => {
        device.cancel();
        done();
      },
      signal,
    );
    words.addEventListener("error", done, signal);
    whenQuiet(DEVICE_QUIET_MS, over.signal, done);
  });
  ending.set(device, waiting);
}

const fromDevice = (text: string) =>
  untilOver((finish, over) => {
    // Some browsers don't have it, whatever TypeScript thinks.
    const device = window.speechSynthesis as SpeechSynthesis | undefined;
    if (!device) {
      finish(false);
      return;
    }
    const speak = () => {
      if (over.aborted) return;
      const words = new SpeechSynthesisUtterance(text);
      words.lang = "en-GB";
      words.rate = 0.9;
      let step: "asked" | "started" | "over" = "asked";
      const end = (spoken: boolean) => () => {
        step = "over";
        finish(spoken);
      };
      const signal = { signal: over };
      const heardSome = whenQuiet(DEVICE_QUIET_MS, over, () => {
        finish(false);
      });
      over.addEventListener("abort", () => {
        if (step !== "over") stopDevice(device, words, step === "started");
      });
      words.addEventListener(
        "start",
        () => {
          step = "started";
          heardSome(DEVICE_LONGEST_MS);
        },
        signal,
      );
      words.addEventListener("end", end(true), signal);
      words.addEventListener("error", end(false), signal);
      device.speak(words);
    };
    const last = ending.get(device);
    if (last) void last.then(speak);
    else speak();
  });

/** The server's voice, or the device's own when that fails. One thing at a time. */
export function createVoice(gameId: string, show: (state: VoiceState) => void) {
  // Always the same one: a phone lets it speak later only if it was first used in a tap.
  const player = new Audio();
  let state: VoiceState = { canSpeak: true, speaking: null };
  let turn = 0;
  let current: ReturnType<typeof untilOver> | null = null;
  let serverRestsUntil = 0;

  const change = (next: Partial<VoiceState>) => {
    state = { ...state, ...next };
    show(state);
  };

  const fromServer = (text: string) =>
    untilOver((finish, over) => {
      const signal = { signal: over };
      const fail = () => {
        if (over.aborted) return;
        player.pause();
        finish(false);
      };
      const heardSome = whenQuiet(SERVER_QUIET_MS, over, fail);
      over.addEventListener("abort", () => {
        player.pause();
      });
      player.addEventListener(
        "ended",
        () => {
          finish(true);
        },
        signal,
      );
      player.addEventListener("error", fail, signal);
      player.addEventListener(
        "timeupdate",
        () => {
          heardSome();
        },
        signal,
      );
      player.src = clipOf(gameId, text);
      player.play().catch(fail);
    });

  /** False if nothing could say it, or if it was stopped. */
  async function sayOne(text: string, isMine: () => boolean) {
    if (Date.now() >= serverRestsUntil) {
      current = fromServer(text);
      if (await current.spoken) return true;
      if (!isMine()) return false;
      serverRestsUntil = Date.now() + SERVER_RESTS_MS;
    }
    current = fromDevice(text);
    const spoken = await current.spoken;
    // With no other voice to go on with, the server is worth asking every time.
    if (!spoken && isMine()) serverRestsUntil = 0;
    return spoken;
  }

  async function sayAll(texts: readonly string[]) {
    turn += 1;
    const mine = turn;
    const isMine = () => mine === turn;
    current?.stop();
    for (const text of texts) {
      change({ speaking: text });
      const spoken = await sayOne(text, isMine);
      if (!isMine()) return;
      change({ canSpeak: spoken });
      if (!spoken) break;
    }
    change({ speaking: null });
  }

  return {
    /** Say one thing, or several one after another. It stops whatever is being said. */
    say: (text: string | readonly string[]) => {
      void sayAll([text].flat());
    },
    stop: () => {
      turn += 1;
      current?.stop();
      if (state.speaking !== null) change({ speaking: null });
    },
    /** Call this inside a tap. Until then a phone refuses every sound. */
    unlock: () => {
      player.src = SILENCE;
      // It's only there to ask. Nobody misses it if it doesn't play.
      player.play().catch(() => undefined);
      const device = window.speechSynthesis as SpeechSynthesis | undefined;
      device?.speak(new SpeechSynthesisUtterance(" "));
    },
  };
}

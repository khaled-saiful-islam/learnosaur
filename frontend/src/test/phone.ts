import { vi } from "vitest";

/** What was heard, in order: the server's voice, the device's own, or a note of a tune. */
type Heard = { by: "server" | "device"; text: string };

type Options = {
  /** refuses: 404 or 503. hangs: no answer. stalls: starts, then the line drops. */
  server?: "speaks" | "refuses" | "hangs" | "stalls";
  /** silent: it has the button but no voice, so nothing ever happens. */
  device?: "speaks" | "silent" | "fails" | "missing";
  /** Clips go on until `endClip` is called. */
  hold?: boolean;
};

const CLIP = /^\/api\/voice\/([^?]+)\?text=(.*)$/;

/**
 * Stand in for a phone's sound. As on an iPhone, nothing plays until it's asked for inside a tap,
 * and later only what was asked for in one. jsdom can't play anything itself.
 */
export function fakePhone(options: Options = {}) {
  const now = { server: "speaks", device: "speaks", hold: false, ...options };
  const heard: Heard[] = [];
  const games: string[] = [];
  /** Sound that was asked for too early. The child would have heard nothing. */
  const refused: string[] = [];
  const notes: number[] = [];
  let inTap = false;
  let end: (() => void) | null = null;
  const tapStarts = () => (inTap = true);
  const tapEnds = () => (inTap = false);
  for (const tap of ["click", "pointerup"]) {
    window.addEventListener(tap, tapStarts, { capture: true });
    window.addEventListener(tap, tapEnds);
  }

  const run = (finish: () => void) => {
    end = finish;
    if (!now.hold) setTimeout(finish, 1);
  };

  const players: { paused: boolean }[] = [];
  class FakeAudio extends EventTarget {
    src = "";
    paused = true;
    #mayPlay = false;
    constructor() {
      super();
      players.push(this);
    }
    play() {
      const { src } = this;
      if (inTap) this.#mayPlay = true;
      const [, game = "", text = ""] = CLIP.exec(src) ?? [];
      const words = decodeURIComponent(text);
      if (!this.#mayPlay) {
        refused.push(words);
        return Promise.reject(new DOMException("Tap first", "NotAllowedError"));
      }
      // The silent clip that only asks for permission
      if (!words) return Promise.resolve();
      if (now.server === "refuses") {
        this.dispatchEvent(new Event("error"));
        return Promise.reject(new DOMException("Not a sound", "NotSupportedError"));
      }
      if (now.server === "hangs") return new Promise<void>(() => undefined);
      this.paused = false;
      heard.push({ by: "server", text: words });
      games.push(game);
      this.dispatchEvent(new Event("timeupdate"));
      if (now.server === "speaks")
        run(() => {
          if (this.paused || this.src !== src) return;
          this.paused = true;
          this.dispatchEvent(new Event("ended"));
        });
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
    }
  }

  let deviceMayPlay = false;
  /** Asked for, but not a sound yet */
  let starting: SpeechSynthesisUtterance | null = null;
  let saying: SpeechSynthesisUtterance | null = null;
  let isJammed = false;
  const speechSynthesis = {
    speak(words: SpeechSynthesisUtterance) {
      if (inTap) deviceMayPlay = true;
      if (!words.text.trim()) return;
      if (!deviceMayPlay) {
        refused.push(words.text);
        return;
      }
      if (now.device === "silent") return;
      if (now.device === "fails") {
        words.dispatchEvent(new Event("error"));
        return;
      }
      starting = words;
      setTimeout(() => {
        if (starting !== words || isJammed) return;
        starting = null;
        saying = words;
        heard.push({ by: "device", text: words.text });
        words.dispatchEvent(new Event("start"));
        run(() => {
          if (saying !== words) return;
          saying = null;
          words.dispatchEvent(new Event("end"));
        });
      });
    },
    cancel() {
      // Seen in Chrome on a Mac, 2026-12-28: after this no page can speak until Chrome restarts.
      if (starting) isJammed = true;
      saying = null;
    },
  };

  class FakeUtterance extends EventTarget {
    lang = "";
    rate = 1;
    volume = 1;
    constructor(readonly text: string) {
      super();
    }
  }

  const param = () => ({
    value: 0,
    setValueAtTime: () => undefined,
    linearRampToValueAtTime: () => undefined,
    exponentialRampToValueAtTime: () => undefined,
  });
  class FakeAudioContext {
    state = inTap ? "running" : "suspended";
    currentTime = 0;
    destination = {};
    resume() {
      if (inTap) this.state = "running";
      return Promise.resolve();
    }
    createGain = () => ({ gain: param(), connect: (next: unknown) => next });
    createOscillator = () => {
      const frequency = param();
      return {
        type: "sine",
        frequency,
        connect: (next: unknown) => next,
        start: () => {
          if (this.state === "running") notes.push(frequency.value);
        },
        stop: () => undefined,
      };
    };
  }

  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.stubGlobal("speechSynthesis", now.device === "missing" ? undefined : speechSynthesis);

  return {
    heard,
    games,
    refused,
    notes,
    texts: () => heard.map(({ text }) => text),
    /** Forget what was heard so far. */
    clear: () => {
      heard.length = 0;
    },
    /** Change what works from now on, such as when the connection comes back. */
    change: (next: Partial<Options>) => Object.assign(now, next),
    endClip: () => end?.(),
    isTalking: () => saying !== null || players.some(({ paused }) => !paused),
    /** Someone taps something that isn't part of the test. */
    tap: (then: () => void) => {
      inTap = true;
      then();
      inTap = false;
    },
  };
}

import { api, ApiError } from "../../api/client";
import type { Me } from "../../api/me";
import type { Tries } from "./stars";

/**
 * Saves how a child did. Without a connection the result stays on the device until it can be sent.
 *
 * It's stored with the child's ID, never a name, and only that child can send it. Another child on
 * the same device leaves it alone, so it waits for its own child to come back.
 */

const STORE = "learnosaur-results";
const KEEP_FOR_MS = 30 * 24 * 60 * 60 * 1000;

export type Result = {
  childId: string;
  roundId: string;
  tries: Tries;
  /** With it, a round whose start never reached the server is started before it's saved. */
  gameId?: string;
};
type Kept = Result & { at: number };

export type Outcome =
  | { how: "saved"; stars: number; best_stars: number }
  /** Kept on the device, and sent later: by itself, or once this child has entered their PIN. */
  | { how: "waiting"; needsPin: boolean }
  /** The server knows this child, and still doesn't want it. It's gone. */
  | { how: "refused" };

/** For a device that can't store anything. It lasts as long as the page. */
let inMemory: Kept[] = [];
const onTheirWay = new Map<string, Promise<Outcome>>();

function isKept(it: unknown): it is Kept {
  if (typeof it !== "object" || it === null) return false;
  const { childId, roundId, tries, gameId, at } = it as Partial<Record<keyof Kept, unknown>>;
  return (
    typeof childId === "string" &&
    typeof roundId === "string" &&
    typeof at === "number" &&
    (gameId === undefined || typeof gameId === "string") &&
    typeof tries === "object" &&
    tries !== null
  );
}

function read(): Kept[] {
  let stored: unknown;
  try {
    stored = JSON.parse(localStorage.getItem(STORE) ?? "[]");
  } catch {
    stored = [];
  }
  const all = [...(Array.isArray(stored) ? stored.filter(isKept) : []), ...inMemory];
  return all.filter(({ at }) => Date.now() - at < KEEP_FOR_MS);
}

function write(all: Kept[]) {
  try {
    if (all.length > 0) localStorage.setItem(STORE, JSON.stringify(all));
    else localStorage.removeItem(STORE);
    inMemory = [];
  } catch {
    clearStore();
    inMemory = all;
  }
}

/** Or an old copy would come back beside the one in memory. */
function clearStore() {
  try {
    localStorage.removeItem(STORE);
  } catch {
    // Storing isn't allowed on this device at all, so there's no old copy either.
  }
}

const drop = (roundId: string) => {
  write(read().filter((it) => it.roundId !== roundId));
};

/** Save one round. It's kept first, so it isn't lost if the page closes meanwhile. */
export function saveResult({ childId, roundId, tries, gameId }: Result): Promise<Outcome> {
  const kept = { childId, roundId, tries, gameId, at: Date.now() };
  write([...read().filter((it) => it.roundId !== roundId), kept]);
  return send(kept);
}

/** Send what's waiting for the child who is playing now. */
export async function sendWaiting(childId: string) {
  const all = read();
  write(all);
  for (const kept of all.filter((it) => it.childId === childId)) {
    if (!read().some(({ roundId }) => roundId === kept.roundId)) continue;
    await send(kept);
  }
}

const listeners = new Set<() => void>();
/** Call `then` each time a result has reached the server. Returns how to stop listening. */
export function onSaved(then: () => void) {
  listeners.add(then);
  return () => {
    listeners.delete(then);
  };
}

/** Nothing about a family stays on a device that has forgotten them. */
export function forgetResults() {
  write([]);
  inMemory = [];
}

/** Never the same one twice at once. */
function send(kept: Kept): Promise<Outcome> {
  const { roundId } = kept;
  const already = onTheirWay.get(roundId);
  if (already) return already;
  const sending = put(kept, kept.gameId).finally(() => onTheirWay.delete(roundId));
  onTheirWay.set(roundId, sending);
  return sending;
}

/** `gameId` is only given while starting the round could still help. */
async function put(kept: Kept, gameId?: string): Promise<Outcome> {
  const { roundId, tries } = kept;
  try {
    const stars = await api<{ stars: number; best_stars: number }>(`/api/child/rounds/${roundId}`, {
      method: "PUT",
      json: { tries },
    });
    drop(roundId);
    for (const tell of listeners) tell();
    return { how: "saved", ...stars };
  } catch (error) {
    const outcome = await whatNow(error, kept);
    const isUnknown = error instanceof ApiError && error.status === 404;
    if (outcome.how === "refused" && isUnknown && gameId) return startThenPut(kept, gameId);
    if (outcome.how === "refused") drop(roundId);
    return outcome;
  }
}

/** Asking twice for the same round is safe: the server knows it by its ID. */
async function startThenPut(kept: Kept, gameId: string): Promise<Outcome> {
  const { roundId } = kept;
  try {
    await api(`/api/child/games/${gameId}/rounds`, { method: "POST", json: { id: roundId } });
  } catch (error) {
    const outcome = await whatNow(error, kept);
    if (outcome.how === "refused") drop(roundId);
    return outcome;
  }
  return put(kept);
}

/**
 * It's refused only when the server knows this child and still says no. Otherwise it may be another
 * child's turn on this device, and to the server a round that isn't theirs looks missing.
 */
async function whatNow(error: unknown, { childId }: Kept): Promise<Outcome> {
  if (!(error instanceof ApiError)) throw error;
  const { status } = error;
  const isFinal = status >= 400 && status < 500 && status !== 429;
  if (!isFinal) return { how: "waiting", needsPin: false };
  try {
    const { child } = await api<Me>("/api/me");
    return child?.id === childId ? { how: "refused" } : { how: "waiting", needsPin: true };
  } catch {
    return { how: "waiting", needsPin: false };
  }
}

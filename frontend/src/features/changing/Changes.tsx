import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api, ApiError } from "../../api/client";
import { onNotesForgotten } from "../../api/notes";
import { useMe, useRefreshMe } from "../../api/me";
import type { OpenGame } from "../games/games";
import { questionsIn } from "../games/questions";
import { isSame, onTopOf, questionIn, tidy, type Question } from "./question";

/** One question that a parent is changing */
export type Change = {
  /** As it was when they started */ was: Question;
  /** With what they've written since */ now: Question;
  state: "writing" | "checking" | "saved";
  /** Why it isn't saved */ problem: ApiError | null;
};
type All = Record<string, Change>;
type Newest = (game: OpenGame) => void;
/** A question that was just deleted */
export type Gone = {
  gameId: string;
  /** How many questions the game has left */ left: number;
  /** The one that has its place now */ at: string | undefined;
};

type Changes = {
  find: (gameId: string, itemId: string) => Change | undefined;
  /** Remember what they've written. If it's the same as before, there's nothing to remember. */
  write: (gameId: string, was: Question, now: Question) => void;
  /** Check and save it. Whoever leaves the page meanwhile finds out on the game's own page. */
  save: (gameId: string, change: Change, onNewest: Newest) => Promise<void>;
  /** It turns out to be saved already. */
  settle: (gameId: string, change: Change) => void;
  /** It was deleted, and what they wrote goes too. The game's own page says so once. */
  forgetQuestion: (game: OpenGame, itemId: string, newest: OpenGame) => void;
  /** The question of this game that was just deleted */
  goneFrom: (gameId: string) => Gone | null;
  /** They've seen what was saved and what was deleted. */
  forgetNews: (gameId: string) => void;
  /** The game was deleted, and its changes go too. The parent's home says so once. */
  forgetGame: (gameId: string, title: string) => void;
  /** The title of the game that was just deleted */ deleted: string | null;
  forgetDeleted: () => void;
  /** How many were saved since they last looked */
  countNews: (gameId: string) => number;
};

const ChangesContext = createContext<Changes | null>(null);

const keyOf = (gameId: string, itemId: string) => `${gameId}/${itemId}`;
const isOf = (gameId: string) => (key: string) => key.startsWith(`${gameId}/`);
const without = (all: All, isGone: (key: string, change: Change) => boolean): All =>
  Object.fromEntries(Object.entries(all).filter(([key, change]) => !isGone(key, change)));

const KEY = "learnosaur-changes-1";

/** Only this tab has it, and only until it's closed. A browser may refuse to keep anything. */
function readKept(): All {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as All;
  } catch {
    return {};
  }
}
/** After a reload nobody waits for a check any more, so it's something they've written again. */
function keep(all: All) {
  const kept = Object.entries(without(all, (_, { state }) => state === "saved")).map(
    ([key, { was, now }]) => [key, { was, now, state: "writing", problem: null }],
  );
  try {
    sessionStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    // Then a reload starts with the question as it was, and everything else works.
  }
}

const LOST =
  "The connection broke while we were checking, so we don't know if it's saved. What you wrote is still here.";
/** AI answers the question before it's saved. The server itself gives up after 45 seconds. */
const A_CHECK_TAKES_MS = 60_000;

/** Someone was faster, or the reply got lost and it's saved after all. 503 says that it isn't. */
const isUnsure = ({ status }: ApiError) =>
  status === 0 || status === 409 || (status >= 500 && status !== 503);

/**
 * Check a change and save it. Says the game as it is now, with this change in it. The server
 * refuses if it isn't what this parent saw any more: then the page has to ask them.
 */
async function checkAndSave(
  gameId: string,
  { was, now }: Pick<Change, "was" | "now">,
  onNewest: Newest,
  isAgain = false,
): Promise<OpenGame> {
  const path = `/api/games/${encodeURIComponent(gameId)}`;
  const isOffline = !navigator.onLine;
  try {
    return await api<OpenGame>(`${path}/items/${encodeURIComponent(now.item.id)}`, {
      method: "PUT",
      json: { ...tidy(now).item, instead_of: was.item },
      patience: A_CHECK_TAKES_MS,
    });
  } catch (error) {
    if (!(error instanceof ApiError) || !isUnsure(error)) throw error;
    const game = await api<OpenGame>(path).catch(() => null);
    const newest = game && questionIn(game.content, now.item.id);
    if (newest && isSame(newest, now)) return game;
    if (newest) onNewest(game);
    if (newest && error.status === 409 && isSame(newest, was) && !isAgain)
      return checkAndSave(gameId, { was: newest, now: onTopOf(newest, was, now) }, onNewest, true);
    throw error.status === 0 && !isOffline ? new ApiError(0, LOST) : error;
  }
}

/** What a parent is changing in their games. It's above the pages, so leaving one loses nothing. */
export function ChangesProvider({ children }: { children: ReactNode }) {
  const [all, setAll] = useState(readKept);
  const [deleted, setDeleted] = useState<string | null>(null);
  const [gone, setGone] = useState<Gone | null>(null);
  const refresh = useRefreshMe();
  const { role } = useMe();
  const [holder, setHolder] = useState(role);
  if (role !== holder) {
    // They had to give their password again. That was why it wasn't saved, and now it's old news.
    setHolder(role);
    setAll((old) =>
      Object.fromEntries(
        Object.entries(old).map(([key, change]) => [
          key,
          change.problem?.isRefusal ? { ...change, problem: null } : change,
        ]),
      ),
    );
  }
  /** One check at a time for each question, also after a double tap */
  const checking = useRef(new Set<string>());
  /** A check can end after its question was deleted. Then there's nothing left to say about it. */
  const forgotten = useRef(new Set<string>());
  useEffect(() => {
    keep(all);
  }, [all]);
  /** Goes up when they sign out. A check that began before that has nothing left to say (D-31). */
  const timesForgotten = useRef(0);
  useEffect(
    () =>
      onNotesForgotten(() => {
        timesForgotten.current += 1;
        checking.current.clear();
        setAll({});
        setGone(null);
        setDeleted(null);
      }),
    [],
  );

  const set = useCallback((gameId: string, change: Change) => {
    const key = keyOf(gameId, change.now.item.id);
    if (!forgotten.current.has(key)) setAll((old) => ({ ...old, [key]: change }));
  }, []);
  const settle = useCallback(
    (gameId: string, change: Change) => {
      set(gameId, { ...change, state: "saved", problem: null });
    },
    [set],
  );
  const write = useCallback(
    (gameId: string, was: Question, now: Question) => {
      if (JSON.stringify(was) === JSON.stringify(now))
        setAll((old) => without(old, (key) => key === keyOf(gameId, now.item.id)));
      else set(gameId, { was, now, state: "writing", problem: null });
    },
    [set],
  );
  const save = useCallback(
    async (gameId: string, change: Change, onNewest: Newest) => {
      const key = keyOf(gameId, change.now.item.id);
      if (checking.current.has(key)) return;
      checking.current.add(key);
      const before = timesForgotten.current;
      const say = (now: Partial<Change>) => {
        if (before === timesForgotten.current) set(gameId, { ...change, problem: null, ...now });
      };
      say({ state: "checking" });
      try {
        onNewest(await checkAndSave(gameId, change, onNewest));
        say({ state: "saved" });
      } catch (error) {
        const problem = error instanceof ApiError ? error : null;
        say({ state: "writing", problem });
        if (!problem) throw error;
        // Perhaps the parent area has locked, or another tab signed out. Then this page must close.
        if (problem.isRefusal) void refresh();
      } finally {
        checking.current.delete(key);
      }
    },
    [refresh, set],
  );

  const changes = useMemo<Changes>(
    () => ({
      find: (gameId, itemId) => all[keyOf(gameId, itemId)],
      write,
      save,
      settle,
      forgetQuestion: (game, itemId, newest) => {
        const key = keyOf(game.id, itemId);
        forgotten.current.add(key);
        setAll((old) => without(old, (it) => it === key));
        const place = questionsIn(game.content).findIndex(({ id }) => id === itemId);
        const left = questionsIn(newest.content);
        const at = (left[place] ?? left.at(-1))?.id;
        setGone({ gameId: game.id, left: left.length, at });
      },
      goneFrom: (gameId) => (gone?.gameId === gameId ? gone : null),
      forgetNews: (gameId) => {
        setAll((old) => without(old, (key, { state }) => isOf(gameId)(key) && state === "saved"));
        setGone((old) => (old?.gameId === gameId ? null : old));
      },
      forgetGame: (gameId, title) => {
        setAll((old) => without(old, isOf(gameId)));
        setDeleted(title);
      },
      deleted,
      forgetDeleted: () => {
        setDeleted(null);
      },
      countNews: (gameId) =>
        Object.entries(all).filter(([key, { state }]) => isOf(gameId)(key) && state === "saved")
          .length,
    }),
    [all, deleted, gone, write, save, settle],
  );
  return <ChangesContext value={changes}>{children}</ChangesContext>;
}

export function useChanges() {
  const changes = use(ChangesContext);
  if (!changes) throw new Error("This needs a <ChangesProvider> around it.");
  return changes;
}

import { useState, type ReactNode } from "react";
import { api } from "../../api/client";
import { useSave } from "../../api/useSave";
import type { FamilyChild } from "../children/useChildren";
import type { Drop } from "../games/dragging/useEggDrag";
import type { ParentsGame } from "../games/games";
import { newsOf } from "../games/shelf/newsOf";
import { needsWarning, useSharing, whatHappened, type Change, type Done } from "../games/useShares";
import type { BankGame } from "./bank";

/** The children who get a game */
type Into = FamilyChild[];
type Asking = { game: BankGame; into: Into };
/** What was taken: where the game is now, and what undoes only what they did here */
type Taken = Omit<Done, "id">;

/**
 * Taking games out of the bank (BANK-6). The first step gives the family its own copy, in the nests
 * they chose or in none. After that it's a game like any other, and it's shared like one.
 */
export function useTaking(
  family: FamilyChild[],
  /** The family has it now, or has shared it with somebody else. */
  onTaken: (copy: ParentsGame) => Promise<void> | void = () => undefined,
) {
  const { problem: notTaken, save, forget } = useSave();
  const [asking, setAsking] = useState<Asking | null>(null);
  const [taken, setTaken] = useState<Taken | null>(null);
  /** The last one they took, as it's shared now */
  const [copy, setCopy] = useState<ParentsGame | null>(null);
  const own = useSharing<ParentsGame>(family, (now) => {
    setCopy(now);
    void onTaken(now);
  });
  const problem = notTaken ?? own.problem;
  const latest = {
    asking: asking ?? own.asking,
    // What they did with it after taking it is newer.
    done: own.done ?? (problem ? null : taken),
    problem,
  };

  const takeIt = ({ game, into }: Asking) =>
    save(async () => {
      const path = `/api/bank/${encodeURIComponent(game.id)}/copy`;
      const json = { child_ids: into.map(({ id }) => id) };
      const theirs = await api<ParentsGame>(path, { method: "POST", json });
      await onTaken(theirs);
      setCopy(theirs);
      setAsking(null);
      // Another tab can have been faster. Then it's in more nests than they chose here.
      const isIn = family.filter(({ id }) => theirs.shared_with.includes(id));
      setTaken({ title: game.title, change: { put: isIn }, undo: { take: into } });
    });
  const cancel = () => {
    setAsking(null);
    forget();
    own.cancel();
  };
  const forgetNews = () => {
    cancel();
    setTaken(null);
    own.startOver();
  };

  return {
    copy,
    /** What to answer first, because their years differ (SHARE-5) */
    asking: asking
      ? { game: asking.game, change: { put: asking.into } satisfies Change }
      : own.asking,
    problem,
    news: newsOf(latest, ({ title, change }) => (
      <Said copy={copy}>
        {change.put?.length || change.take?.length ? (
          whatHappened(title, change)
        ) : (
          <>{title} is yours now.</>
        )}
      </Said>
    )),
    take: async (game: BankGame, into: Into, fly?: Drop["fly"]) => {
      forgetNews();
      if (needsWarning({ put: into }, game, family)) {
        await fly?.("back");
        setAsking({ game, into });
        return;
      }
      const saving = takeIt({ game, into });
      await fly?.("there");
      await saving;
    },
    /** It's theirs already. Taking it out of a nest asks first, as on every game's own page. */
    share: (change: Change) => {
      setTaken(null);
      if (copy) void own.start(copy, change, change.take ? { asks: true } : {});
    },
    goAhead: () => void (asking ? takeIt(asking) : own.goAhead()),
    cancel,
    /** Out of the nests again. It stays the family's own, so a slip never deletes anything. */
    undo: () => {
      if (copy && latest.done) void own.start(copy, latest.done.undo, { isAgreed: true });
    },
    /** They've gone on to something else. */ forgetNews,
  };
}

/** A game in no nest has to be somewhere, or they'd think it's gone. */
const Said = ({ copy, children }: { copy: ParentsGame | null; children: ReactNode }) => (
  <>
    {children}
    {copy?.shared_with.length === 0 && " It's waiting for a nest on your home page."}
  </>
);

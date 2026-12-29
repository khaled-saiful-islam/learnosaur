import { wait } from "./wait";
import { useCallback, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import type { EggLook } from "../../ui/art/GameEgg";
import { Button } from "../../ui/Button";
import { prefersStillness } from "../../ui/stillness";
import { AskToStop, STOP_ALOUD } from "./AskToStop";
import type { Phase } from "./Board";
import { kindOf } from "./boards";
import type { GameContent } from "./content";
import { Finish } from "./Finish";
import { GameContext } from "./GameContext";
import { PHRASES } from "./phrases";
import { Progress } from "./Progress";
import { useSounds } from "./sounds";
import { SoundSwitch } from "./SoundSwitch";
import { Start } from "./Start";
import { starsFor, type Tries } from "./stars";
import { useIsOpen } from "./useIsOpen";
import { useRound } from "./useRound";
import { useVoice } from "./useVoice";

/** Time to see the last item land, when its board doesn't say how long that takes. */
const LAST_LOOK_MS = 900;
/** Nobody can read something new and answer it faster than this. */
const FIRST_LOOK_MS = 500;
/** Nobody waits longer for other questions than this. Then it's the same ones again. */
const OTHERS_COME_WITHIN_MS = 3_000;

type GameProps = {
  /** The game's ID, not the round's. The voice needs it. */
  id: string;
  title: string;
  content: GameContent;
  /** For Years 1 and 2: everything can be heard. */
  listen: boolean;
  /** The last item is done. `tries` has every item, 1 being right first time. */
  onFinish: (tries: Tries) => void;
  /** They want to go. If something would be lost, they've already been asked. */
  onLeave: () => void;
  /**
   * They play again, and a new round starts here. If it has other questions, it's a promise of
   * those. Otherwise it's the same ones in another order.
   */
  onAgain?: () => Promise<GameContent | null> | undefined;
  /** The game's egg, as on the page they came from */
  egg?: EggLook;
  /** From the server, once it knows. Until then the finish counts them itself, by the same rule. */
  stars?: number;
  /** One line in the finish, such as "This play isn't counted." */
  note?: string | null;
  /** More to do in the finish, such as sharing. Between "Play again" and "Done". */
  after?: ReactNode;
};

/** Plays any game, from its start to its stars. Another game starts from its own beginning. */
export const Game = (props: GameProps) => <Play key={props.id} {...props} />;

const MATHS: EggLook = { subject: "maths" };

function Play(props: GameProps) {
  const { id, title, listen, onFinish, onLeave, onAgain, egg = MATHS, stars, note, after } = props;
  const [calm] = useState(prefersStillness);
  const [phase, setPhase] = useState<Phase>("waiting");
  const [asking, setAsking] = useState(false);
  /** The same, for a move that began before the question */
  const isAsking = useRef(false);
  /** Other questions are on their way. */
  const [isComing, setIsComing] = useState(false);
  const round = useRound(props.content);
  const voice = useVoice(id);
  const sounds = useSounds();
  const isOpen = useIsOpen();
  const back = useRef<HTMLDivElement>(null);
  const { content, done, total, tries, why } = round;
  const { Board, finished } = kindOf(content);
  const readsItself = listen && sounds.on;
  /** When the newest question came */
  const askedAt = useRef(-Infinity);
  const onAsked = useCallback(() => {
    askedAt.current = performance.now();
  }, []);

  /**
   * Some taps aren't meant for what's there now: a child taps twice, and the next question comes in
   * between, or taps on after the last one. With less movement a new question is there at once, so
   * there `useSecondTap` tells a double tap from an answer.
   */
  function holdBackTaps(tap: MouseEvent) {
    // The finger came down then. On a slow phone the page may only get to it much later.
    const isTooSoon = !calm && tap.timeStamp - askedAt.current < FIRST_LOOK_MS;
    if (!isTooSoon && !round.isOver()) return;
    if (tap.target instanceof Element && tap.target.closest("[data-hear], [data-go-on]")) return;
    tap.stopPropagation();
  }

  function start() {
    voice.unlock();
    setPhase("playing");
  }

  /** Say why the last move was wrong. After a right one, just be quiet. */
  function explain(reason: string | null) {
    // A move can end just after they tapped Back. Then the stop question goes on.
    if (isAsking.current) return;
    if (readsItself && reason) voice.say([PHRASES.notQuite, reason]);
    else voice.stop();
  }

  function onStep(itemId: string, isRight: boolean) {
    const now = round.step(itemId, isRight);
    if (!now) return;
    explain(now.why);
    sounds.play(isRight ? "step" : "wrong", now.done.length);
  }

  function onTry(itemId: string, isRight: boolean, until?: Promise<unknown>) {
    const now = round.record(itemId, isRight);
    if (!now) return;
    explain(now.why);
    sounds.play(isRight ? "right" : "wrong", now.done.length - 1);
    if (now.done.length < total) return;
    onFinish(now.tries);
    void (until ?? wait(calm ? 0 : LAST_LOOK_MS)).then(() => {
      // They may have left, or be playing again.
      if (!isOpen() || !round.isNow(now.number)) return;
      ask(false);
      setPhase("finished");
      sounds.play("finish", starsFor(now.tries));
    });
  }

  function playAgain() {
    if (isComing) return;
    voice.stop();
    const others = onAgain?.();
    if (!others) {
      begin();
      return;
    }
    setIsComing(true);
    const tooLate = wait(OTHERS_COME_WITHIN_MS).then(() => null);
    void Promise.race([others, tooLate]).then((next) => {
      if (!isOpen()) return;
      setIsComing(false);
      begin(next ?? undefined);
    });
  }

  function begin(others?: GameContent) {
    round.again(others);
    setPhase("playing");
  }

  function leave() {
    if (phase !== "playing" || Object.keys(tries).length === 0 || done.length === total) {
      onLeave();
      return;
    }
    ask(true);
    if (readsItself) voice.say(STOP_ALOUD);
  }

  function ask(is: boolean) {
    isAsking.current = is;
    setAsking(is);
  }

  function stop() {
    voice.stop();
    onLeave();
  }

  function stay() {
    voice.stop();
    ask(false);
    // The button is asleep until React has drawn the page again.
    setTimeout(() => back.current?.querySelector("button")?.focus());
  }

  function switchSound() {
    if (sounds.on) voice.stop();
    sounds.toggle();
  }

  const now = useMemo(
    () => ({
      phase,
      listen,
      readsItself,
      asking,
      calm,
      voice,
      why,
      onAsked,
      done: done.length,
      total,
    }),
    [phase, listen, readsItself, asking, calm, voice, why, onAsked, done.length, total],
  );

  return (
    <GameContext value={now}>
      {/* Any tap wakes the sound again, for example after a phone call. */}
      <main className="relative bg-land wrap-anywhere" onClickCapture={sounds.unlock}>
        <div inert={asking} className="flex min-h-dvh flex-col overflow-x-clip">
          <div className="relative isolate flex flex-1 flex-col bg-sky">
            <header className="gutter relative z-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5 sideways:absolute sideways:inset-x-0 sideways:top-0">
              <div ref={back}>
                <Button look="child" onClick={leave}>
                  Back
                </Button>
              </div>
              {phase !== "waiting" && (
                <h1 className="min-w-24 flex-1 text-center text-[clamp(1.25rem,3vw,1.75rem)] sideways:sr-only">
                  {/* The same colour as the sky, for when the volcano stands behind it */}
                  <span className="inline-block rounded-2xl bg-sky/85 px-2">{title}</span>
                </h1>
              )}
              <SoundSwitch on={sounds.on} onSwitch={switchSound} />
            </header>
            {phase === "waiting" && <Start id={id} title={title} egg={egg} onPlay={start} />}
            {phase === "finished" && (
              <Finish
                heading={finished}
                tries={tries}
                stars={stars ?? starsFor(tries)}
                note={note}
                after={after}
                onAgain={playAgain}
                isWaiting={isComing}
                onLeave={onLeave}
              />
            )}
            <div className="contents" onClickCapture={holdBackTaps}>
              <Board
                key={round.number}
                content={content}
                order={round.order}
                onTry={onTry}
                onStep={onStep}
                phase={phase}
                listen={listen}
                voice={voice}
                calm={calm}
                egg={egg}
              />
            </div>
          </div>
          <Progress done={done.length} total={total} />
        </div>
        {asking && <AskToStop onStay={stay} onStop={stop} />}
      </main>
    </GameContext>
  );
}

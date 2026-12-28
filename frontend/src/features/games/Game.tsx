import { useMemo, useRef, useState, type ReactNode } from "react";
import type { EggLook } from "../../ui/art/GameEgg";
import { Button } from "../../ui/Button";
import { prefersStillness } from "../../ui/stillness";
import { AskToStop } from "./AskToStop";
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
  /** They play again, with the same questions in another order. A new round starts here. */
  onAgain?: () => void;
  /** The game's egg, as on the page they came from */
  egg?: EggLook;
  /** From the server, once it knows. Until then the finish counts them itself, by the same rule. */
  stars?: number;
  /** One line in the finish, such as "This play isn't counted." */
  note?: ReactNode;
  /** More to do in the finish, such as sharing. Between "Play again" and "Done". */
  after?: ReactNode;
};

/** Plays any game, from its start to its stars. Another game starts from its own beginning. */
export const Game = (props: GameProps) => <Play key={props.id} {...props} />;

const MATHS: EggLook = { subject: "maths" };

function Play(props: GameProps) {
  const { id, title, listen, onFinish, onLeave, onAgain, egg = MATHS, stars, note, after } = props;
  // Keep the first one: the page may load the same game again halfway.
  const [content] = useState(props.content);
  const [calm] = useState(prefersStillness);
  const [phase, setPhase] = useState<Phase>("waiting");
  const [asking, setAsking] = useState(false);
  const round = useRound(content);
  const voice = useVoice(id);
  const sounds = useSounds();
  const isOpen = useIsOpen();
  const back = useRef<HTMLDivElement>(null);
  const { Board, finished } = kindOf(content);
  const readsItself = listen && sounds.on;
  const { done, total, tries, why } = round;

  function start() {
    voice.unlock();
    setPhase("playing");
  }

  function onTry(itemId: string, isRight: boolean, until?: Promise<unknown>) {
    const now = round.record(itemId, isRight);
    if (!now) return;
    if (isRight) voice.stop();
    else if (readsItself && now.why) voice.say([PHRASES.notQuite, now.why]);
    else voice.stop();
    sounds.play(isRight ? "right" : "wrong", now.done.length - 1);
    if (now.done.length < total) return;
    onFinish(now.tries);
    void (until ?? pause(calm ? 0 : LAST_LOOK_MS)).then(() => {
      // They may have left, or be playing again.
      if (!isOpen() || !round.isNow(now.number)) return;
      setAsking(false);
      setPhase("finished");
      sounds.play("finish", starsFor(now.tries));
    });
  }

  function playAgain() {
    voice.stop();
    round.again();
    setPhase("playing");
    onAgain?.();
  }

  function leave() {
    if (phase !== "playing" || Object.keys(tries).length === 0 || done.length === total) {
      onLeave();
      return;
    }
    setAsking(true);
    if (readsItself) voice.say(PHRASES.wantToStop);
  }

  function stay() {
    voice.stop();
    setAsking(false);
    // The button is asleep until React has drawn the page again.
    setTimeout(() => back.current?.querySelector("button")?.focus());
  }

  function switchSound() {
    if (sounds.on) voice.stop();
    sounds.toggle();
  }

  const now = useMemo(
    () => ({ phase, listen, readsItself, calm, voice, why, done: done.length, total }),
    [phase, listen, readsItself, calm, voice, why, done.length, total],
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
                  {title}
                </h1>
              )}
              <SoundSwitch on={sounds.on} onSwitch={switchSound} />
            </header>
            {phase === "waiting" && <Start title={title} egg={egg} onPlay={start} />}
            {phase === "finished" && (
              <Finish
                heading={finished}
                tries={tries}
                stars={stars ?? starsFor(tries)}
                note={note}
                after={after}
                onAgain={playAgain}
                onLeave={onLeave}
              />
            )}
            <Board
              key={round.number}
              content={content}
              order={round.order}
              onTry={onTry}
              phase={phase}
              listen={listen}
              voice={voice}
              calm={calm}
              egg={egg}
            />
          </div>
          <Progress done={done.length} total={total} />
        </div>
        {asking && <AskToStop onStay={stay} onStop={onLeave} />}
      </main>
    </GameContext>
  );
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

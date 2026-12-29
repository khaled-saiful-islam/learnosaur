import { useEffect, useEffectEvent, type ReactNode } from "react";
import type { Child } from "../../api/me";
import { Avatar } from "../../ui/art/Avatar";
import { PaintedEgg } from "../../ui/art/Egg";
import { Nest } from "../../ui/art/Nest";
import { range } from "../../ui/art/paint";
import { Notice } from "../../ui/Notice";
import { FrontDoor } from "../accounts/FrontDoor";
import { Nickname } from "../children/ChildNest";
import { PIN_LENGTH } from "../children/pin";
import { KEYS, RUB_OUT, usePin } from "./usePin";

/** The children's way in, on a device where their parent has signed in. The PIN says who it is. */
export function TypePin() {
  const { typed, press, wait, sending, message, samePin, choose } = usePin();
  const isAsking = samePin.length > 0;

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // A key held down too long counts once. Without this, Enter presses the same number again.
    if (event.repeat && event.key === "Enter") event.preventDefault();
    if (!event.repeat) press(event.key);
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      onKey(event);
    };
    window.addEventListener("keydown", listen);
    return () => {
      window.removeEventListener("keydown", listen);
    };
  }, []);

  return (
    <FrontDoor
      who="children"
      tab={isAsking ? "Who are you?" : "Type your PIN"}
      title={isAsking ? "Who are you?" : "Type your PIN"}
      welcome="Ready to play?"
      isShort={isAsking}
      picture={
        <Nest>
          <PaintedEgg painted={Math.min(typed, 3)} hatched={isAsking} />
        </Nest>
      }
    >
      {/* Room for the longest message, so the numbers never move away from under a finger. */}
      <div className="mt-2 grid min-h-[4.75rem] text-lg [&>[role=alert]]:self-center">
        <Lead wait={wait} sending={sending} message={message} isAsking={isAsking} />
      </div>
      {isAsking ? (
        <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-3">
          {samePin.map((child) => (
            <Who
              key={child.id}
              child={child}
              asleep={sending}
              onChoose={() => {
                choose(child);
              }}
            />
          ))}
        </div>
      ) : (
        <div className="mt-2 grid justify-items-center gap-4">
          <Eggs typed={typed} />
          <div className="grid grid-cols-3 gap-2.5">
            {KEYS.map((key) => (
              <Key
                key={key}
                asleep={wait > 0}
                onPress={() => {
                  press(key);
                }}
                last={key === "0"}
              >
                {key}
              </Key>
            ))}
            <Key
              asleep={wait > 0}
              label="Rub out"
              onPress={() => {
                press(RUB_OUT);
              }}
            >
              <RubOut />
            </Key>
          </div>
        </div>
      )}
    </FrontDoor>
  );
}

type LeadProps = { wait: number; sending: boolean; message: string | undefined; isAsking: boolean };

/** What to do now, or what just went wrong. */
function Lead({ wait, sending, message, isAsking }: LeadProps) {
  if (wait > 0) {
    return (
      <p role="alert" className="cut bg-pink px-5 py-2.5 font-bold text-ink">
        Too many tries. Wait {/* Read out once with the rest, not again every second. */}
        <span role="timer" aria-live="off">
          {wait} {wait === 1 ? "second" : "seconds"}
        </span>
        .
      </p>
    );
  }
  if (sending) {
    return (
      <p role="status" className="animate-late">
        Opening…
      </p>
    );
  }
  if (message) return <Notice>{message}</Notice>;
  return <p>{isAsking ? "Tap your name." : "Forgot it? Ask your parent."}</p>;
}

/** Each number paints an egg, so nobody looking on can read the PIN. Pale eggs need dark ground. */
const Eggs = ({ typed }: { typed: number }) => (
  <div className="cut flex gap-[14px] bg-land px-6 py-2.5">
    {range(PIN_LENGTH).map((i) => (
      <div key={i} className={`w-[calc(38px*var(--big))] ${i < typed ? "animate-pop" : ""}`}>
        <PaintedEgg painted={i < typed ? 3 : 0} hatched={false} />
      </div>
    ))}
    <p role="status" aria-label="PIN" className="sr-only">
      {typed} of {PIN_LENGTH}
    </p>
  </div>
);

type WhoProps = { child: Child; asleep: boolean; onChoose: () => void };

const Who = ({ child, asleep, onChoose }: WhoProps) => (
  <button
    type="button"
    aria-disabled={asleep}
    onClick={onChoose}
    className="cut grid content-between justify-items-center gap-2 bg-sky p-3 text-ink hover:bg-sun active:bg-yolk"
  >
    <span className="block h-24 w-full">
      <Avatar name={child.avatar} />
    </span>
    <span className="text-center font-display text-xl leading-tight">
      <Nickname>{child.nickname}</Nickname>
    </span>
  </button>
);

type KeyProps = {
  children: ReactNode;
  label?: string;
  asleep: boolean;
  /** Zero stands in the middle of the last row. */
  last?: boolean;
  onPress: () => void;
};

const Key = ({ children, label, asleep, last = false, onPress }: KeyProps) => (
  <button
    type="button"
    aria-label={label}
    aria-disabled={asleep}
    onClick={onPress}
    className={`cut grid h-[clamp(56px,7.6vh,calc(68px*var(--big)))] w-[clamp(64px,22vw,calc(92px*var(--big)))] place-items-center bg-sun font-display text-3xl text-ink transition-[background,scale] duration-150 hover:bg-yolk active:scale-93 active:bg-yolk aria-disabled:bg-far aria-disabled:text-hill ${last ? "col-start-2" : ""}`}
  >
    {children}
  </button>
);

const RubOut = () => (
  <svg viewBox="0 0 40 30" aria-hidden="true" className="w-[36px]">
    <path
      d="M12 3H34Q38 3 38 7V23Q38 27 34 27H12L2 15ZM18 10L28 20M28 10L18 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

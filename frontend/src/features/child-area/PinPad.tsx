import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { api, ApiError } from "../../api/client";
import { useRefreshMe, type Child } from "../../api/me";
import { useSave } from "../../api/useSave";
import { Avatar } from "../../ui/art/Avatar";
import { PaintedEgg } from "../../ui/art/Egg";
import { Nest } from "../../ui/art/Nest";
import { range } from "../../ui/art/paint";
import { useBusy } from "../../ui/Busy";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { currentStep, goBack } from "../../ui/route";
import { Nickname } from "../children/ChildNest";
import { isLongName } from "../children/isLongName";
import { PIN_LENGTH } from "../children/pin";
import { ChildPage } from "./ChildPage";
import { useCountdown } from "./useCountdown";

const RUB_OUT = "Backspace";
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

/** Four numbers, then the server says whether they open this child's area. */
function usePin(childId: string) {
  const refresh = useRefreshMe();
  const { problem, save } = useSave();
  // Also true while a PIN from just before is being checked: they may have gone back and returned.
  const { busy } = useBusy();
  const pause = useCountdown();
  const [pin, setPin] = useState("");

  async function enter(whole: string) {
    try {
      await api("/api/child-session", { method: "POST", json: { child_id: childId, pin: whole } });
      await refresh();
      // Unless they've gone back themselves while they waited. Twice would be too far.
      if (currentStep() === childId) goBack("/play");
    } catch (error) {
      setPin("");
      if (error instanceof ApiError && error.retryAfter) pause.start(error.retryAfter);
      throw error;
    }
  }

  function press(key: string) {
    if (busy || pause.left) return;
    if (key === RUB_OUT) {
      setPin(pin.slice(0, -1));
    } else if (KEYS.includes(key) && pin.length < PIN_LENGTH) {
      const longer = pin + key;
      setPin(longer);
      if (longer.length === PIN_LENGTH) void save(() => enter(longer));
    }
  }

  // Once a pause is over, what went wrong is old news.
  const message = problem?.retryAfter ? "You can try again now." : problem?.message;
  return { typed: pin.length, press, wait: pause.left, sending: busy, message };
}

type PinPadProps = { child: Child; onBack: () => void };

export function PinPad({ child, onBack }: PinPadProps) {
  const { typed, press, wait, sending, message } = usePin(child.id);
  const long = isLongName(child.nickname);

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
    <ChildPage
      tab="Type your PIN"
      title={
        <>
          Hi <Nickname>{child.nickname}</Nickname>!
        </>
      }
      long={long}
      lead={<Lead wait={wait} sending={sending} message={message} />}
      left={
        <Button look="child" onClick={onBack}>
          Back
        </Button>
      }
    >
      <div className="gutter mx-auto mt-auto grid w-full max-w-[1000px] items-end justify-items-center gap-x-16 gap-y-4 pt-3 pb-[4vh] md:grid-cols-2">
        <div
          className={`w-[min(42vw,190px)] md:w-[min(100%,340px)] ${long ? "max-md:hidden" : "max-md:[@media(max-height:760px)]:hidden"}`}
        >
          <Nest wide>
            <span className="block h-[clamp(80px,15vh,120px)] md:h-[clamp(150px,19vw,230px)]">
              <Avatar name={child.avatar} />
            </span>
          </Nest>
        </div>
        <div className="grid justify-items-center gap-3">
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
      </div>
    </ChildPage>
  );
}

export const Opening = () => (
  <p role="status" className="animate-late">
    Opening…
  </p>
);

type LeadProps = { wait: number; sending: boolean; message: string | undefined };

/** What to do now, or what just went wrong. */
function Lead({ wait, sending, message }: LeadProps) {
  if (wait > 0) {
    return (
      <p role="alert" className="cut bg-shell px-5 py-2.5 font-bold">
        Too many tries. Wait {/* Read out once with the rest, not again every second. */}
        <span role="timer" aria-live="off">
          {wait} {wait === 1 ? "second" : "seconds"}
        </span>
        .
      </p>
    );
  }
  if (sending) return <Opening />;
  return message ? <Notice>{message}</Notice> : <p>Type your PIN.</p>;
}

/** Each number paints an egg, so nobody looking on can read the PIN. */
const Eggs = ({ typed }: { typed: number }) => (
  <div className="cut flex gap-[12px] bg-ink px-[20px] py-[10px]">
    {range(PIN_LENGTH).map((i) => (
      <div key={i} className="w-[36px]">
        <PaintedEgg painted={i < typed ? 3 : 0} hatched={false} />
      </div>
    ))}
    <p role="status" aria-label="PIN" className="sr-only">
      {typed} of {PIN_LENGTH}
    </p>
  </div>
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
    className={`cut cast grid size-[clamp(64px,9vh,80px)] place-items-center bg-shell font-display text-3xl text-ink -outline-offset-7 transition-[background,scale] duration-150 hover:bg-sun active:scale-93 active:bg-yolk aria-disabled:bg-far aria-disabled:text-hill ${last ? "col-start-2" : ""}`}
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

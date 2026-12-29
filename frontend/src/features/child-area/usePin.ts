import { useEffect, useState } from "react";
import { ApiError } from "../../api/client";
import type { Child } from "../../api/me";
import { useOpenArea } from "../../api/useOpenArea";
import { useSave } from "../../api/useSave";
import { useBusy } from "../../ui/Busy";
import { onLeave } from "../../ui/onLeave";
import { PIN_LENGTH } from "../children/pin";
import { useCountdown } from "./useCountdown";

export const RUB_OUT = "Backspace";
export const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

/** `child` is in, and `key` is our half of their key. Or two have this PIN. */
type AtTheDoor = { key: string | null; child: Child | null; same_pin: Child[] };

/** Two children with the same PIN. Only somebody who typed it gets to see them. */
type SamePin = { pin: string; children: Child[] };

/** Four numbers, then the server says whose they are. Nobody sees a name before that (D-31). */
export function usePin() {
  const openArea = useOpenArea();
  const { problem, save } = useSave();
  // Also true while a PIN from just before is being checked: they may have gone back and returned.
  const { busy } = useBusy();
  const pause = useCountdown();
  const [pin, setPin] = useState("");
  const [same, setSame] = useState<SamePin | null>(null);

  const startAgain = () => {
    setPin("");
    setSame(null);
  };
  // Whoever comes back may be somebody else.
  useEffect(() => onLeave(startAgain), []);

  async function enter(whole: string, chosen?: Child) {
    try {
      const { same_pin: children } = await openArea<AtTheDoor>("/api/child-session", {
        json: { pin: whole, ...(chosen && { child_id: chosen.id }) },
        who: ({ child }) => child && { role: "child", child },
        away: "You were away, so type your PIN again.",
      });
      if (children.length > 0) setSame({ pin: whole, children });
    } catch (error) {
      startAgain();
      if (error instanceof ApiError && error.retryAfter) pause.start(error.retryAfter);
      throw error;
    }
  }

  function press(key: string) {
    if (busy || same || pause.left) return;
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
  return {
    typed: pin.length,
    press,
    wait: pause.left,
    sending: busy,
    message,
    samePin: same?.children ?? [],
    choose: (child: Child) => {
      if (same && !busy) void save(() => enter(same.pin, child));
    },
  };
}

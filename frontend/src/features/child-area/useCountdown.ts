import { useEffect, useState } from "react";

const LOOK_AGAIN_MS = 250;

/** The day's clock goes on while a device sleeps. The steady one can't be set back by anyone. */
const readClocks = () => ({ day: Date.now(), steady: performance.now() });

/** Whole seconds left. Still right after the device has slept, or if its clock is changed. */
export function useCountdown() {
  const [started, setStarted] = useState({ day: 0, steady: 0, seconds: 0 });
  const [now, setNow] = useState({ day: 0, steady: 0 });
  const passed = Math.max(now.day - started.day, now.steady - started.steady);
  const left = Math.max(0, Math.ceil(started.seconds - passed / 1000));
  const running = left > 0;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setNow(readClocks());
    }, LOOK_AGAIN_MS);
    return () => {
      clearInterval(timer);
    };
  }, [running]);

  function start(seconds: number) {
    const clocks = readClocks();
    setNow(clocks);
    setStarted({ ...clocks, seconds });
  }
  return { left, start };
}

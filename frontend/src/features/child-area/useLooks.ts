import { useCallback, useState, type CSSProperties, type RefObject } from "react";

/** As far as it can turn its eyes, from the middle of the dinosaur to the middle of an egg */
function towards(dinosaur: HTMLElement, egg: HTMLElement): CSSProperties {
  const from = dinosaur.getBoundingClientRect();
  const to = egg.getBoundingClientRect();
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - (from.top + from.height / 3);
  const far = Math.hypot(x, y) || 1;
  return { ["--look-x" as string]: x / far, ["--look-y" as string]: y / far };
}

/** The child's own dinosaur looks at the egg someone points at. `valley.css` moves its eyes. */
export function useLooks(dinosaur: RefObject<HTMLElement | null>) {
  const [looks, setLooks] = useState<CSSProperties | null>(null);
  const lookAt = useCallback(
    (egg: HTMLElement | null) => {
      setLooks(egg && dinosaur.current ? towards(dinosaur.current, egg) : null);
    },
    [dinosaur],
  );
  return { looks, lookAt };
}

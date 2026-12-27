import { useId } from "react";
import { EGG_SHAPE } from "./art/Egg";

/** The name, with a painted egg for its "o". The thick outline keeps it readable as a letter. */
export function Logo() {
  const id = useId();
  return (
    <span
      role="img"
      aria-label="Learnosaur"
      className="font-display text-[min(1.75rem,9vw)] whitespace-nowrap"
    >
      Learn
      <svg
        viewBox="-2 -4 104 130"
        aria-hidden="true"
        className="mx-[.05em] inline-block h-[.76em] align-[-.055em]"
      >
        <defs>
          <clipPath id={id}>
            <path d={EGG_SHAPE} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id})`}>
          <path d={EGG_SHAPE} className="fill-yolk" />
          <path
            d="M-2 76l13 -18l13 18l13 -18l13 18l13 -18l13 18l13 -18l13 18"
            fill="none"
            strokeWidth="11"
            strokeLinejoin="round"
            className="stroke-verm"
          />
        </g>
        <path d={EGG_SHAPE} fill="none" stroke="currentColor" strokeWidth="15" />
      </svg>
      saur
    </span>
  );
}

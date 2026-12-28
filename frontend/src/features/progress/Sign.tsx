import { Bloom, Bud } from "../../ui/art/Bloom";
import { C, Leaf, Stroke } from "../../ui/art/paint";
import type { State } from "./progress";

type SignProps = {
  state: State;
  kind: number;
  /** Beside words: no room around it */ close?: boolean;
};

/** A leaf grows into a bud, and a bud opens. Each looks different, whatever its colour. */
export function Sign({ state, kind, close = false }: SignProps) {
  if (state === "well") return <Bloom kind={kind} petals={8} />;
  if (state === "practising") return <Bud kind={kind} close={close} />;
  return (
    <svg
      viewBox={close ? "-20 -18 46 45" : "-36 -36 72 72"}
      aria-hidden="true"
      className="block w-full overflow-visible"
    >
      <Stroke d="M0 26Q-3 10 0 -6" c={C.grass} width={3.4} />
      <Leaf x={0} y={12} turn={52} size={0.95} c={C.grass} />
      <Leaf x={0} y={2} turn={-46} size={0.8} c={C.grass} />
    </svg>
  );
}

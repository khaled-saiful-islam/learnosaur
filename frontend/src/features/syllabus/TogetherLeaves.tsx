import { C, Leaf, Stroke } from "../../ui/art/paint";

/** Two yellow leaves on one stem: something for two people. */
export const TogetherLeaves = () => (
  <svg viewBox="-28 -20 56 42" aria-hidden="true" className="block w-full overflow-visible">
    <Stroke d="M0 20Q-2 10 0 2" c={C.grass} width={3.4} />
    <Leaf x={0} y={6} turn={-52} size={0.95} c={C.yolk} />
    <Leaf x={0} y={6} turn={52} size={0.95} c={C.yolk} />
  </svg>
);

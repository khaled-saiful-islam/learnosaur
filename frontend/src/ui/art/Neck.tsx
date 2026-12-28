import { motion, type MotionValue } from "motion/react";

const STRIPES = [
  { colour: "stroke-plum", width: 48, dashes: [], cap: "round" },
  { colour: "stroke-verm", width: 48, dashes: [0, 58, 5, 9, 5, 13], cap: "butt" },
  { colour: "stroke-yolk", width: 48, dashes: [0, 65, 5, 20], cap: "butt" },
  { colour: "stroke-pink", width: 9, dashes: [0, 45], shift: -39, cap: "round" },
] as const;

/** A long-neck's neck, from its body to its head. The path can move without React. */
export const Neck = ({ path, scale }: { path: MotionValue<string>; scale: number }) =>
  STRIPES.map(({ colour, width, dashes, cap, ...rest }) => (
    <motion.path
      key={colour}
      d={path}
      fill="none"
      className={colour}
      strokeWidth={width * scale}
      strokeLinecap={cap}
      strokeDasharray={dashes.map((dash) => dash * scale).join(" ")}
      strokeDashoffset={"shift" in rest ? rest.shift * scale : undefined}
    />
  ));

import { motion } from "motion/react";
import { GameEgg } from "../../../ui/art/GameEgg";
import type { ParentsGame } from "../games";
import { HIGH, type Flight } from "./useFlight";

type FlyingEggProps = { game: ParentsGame; width: number; style: Flight["style"] };

/** The egg in someone's hand. It lies over everything, and nothing can touch it. */
export const FlyingEgg = ({ game, width, style }: FlyingEggProps) => (
  <motion.div
    aria-hidden="true"
    data-testid="flying-egg"
    className="pointer-events-none fixed top-0 left-0 z-40"
    style={{ ...style, width, marginLeft: -width / 2, marginTop: (-width * HIGH) / 2 }}
  >
    <GameEgg {...game} />
  </motion.div>
);

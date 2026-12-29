import type { CSSProperties } from "react";
import { Avatar, type AvatarName } from "../../ui/art/Avatar";
import { C } from "../../ui/art/paint";
import { Sun } from "../../ui/art/Scenery";
import { Hill, outlineOf } from "../../ui/art/Valley";
import { goAcross, Link } from "../../ui/route";
import { YEARS } from "../children/years";
import { farOutline, outline, riseAt } from "./hillside";

type YearsProps = {
  /** Whose dinosaur it is that grows up here */ avatar: AvatarName;
  year: number;
  /** The same page for another year */ to: (year: number) => string;
};

const HILL = outlineOf(outline);
const FAR_HILL = outlineOf(farOutline);

/** Each year has its place on the hillside, and the child's dinosaur is larger in each of them. */
export const Years = ({ avatar, year, to }: YearsProps) => (
  <nav aria-label="Years" className="bank-years @container">
    <Hill outline={HILL} c={C.plum} className="bank-hill -z-10 -translate-y-2 opacity-20" />
    <Hill outline={HILL} c={C.hill} print="grass" className="bank-hill -z-10" />
    <ul className="relative grid grid-cols-6 items-end @max-[17rem]:grid-cols-3 @max-[17rem]:gap-y-2">
      {YEARS.map((each, i) => {
        const isHere = each === year;
        const [age, up] = [i / (YEARS.length - 1), riseAt((i + 0.5) / YEARS.length)];
        return (
          <li
            key={each}
            style={{ "--age": age, "--up": up } as CSSProperties}
            className="bank-year"
          >
            <Link
              to={to(each)}
              go={goAcross}
              aria-current={isHere ? "page" : undefined}
              className="group pointer-events-auto grid justify-items-center outline-offset-2"
            >
              <span
                // Whoever is chosen is glad about it.
                key={String(isHere)}
                className={`bank-dino ${isHere ? "animate-bump" : ""}`}
              >
                <Avatar name={avatar} />
              </span>
              <span className="cut cast grid min-h-12 w-[92%] max-w-[7rem] content-center bg-shell px-1 py-1 text-center text-ink transition-colors duration-150 group-hover:bg-pink group-aria-[current]:bg-yolk group-aria-[current]:shadow-[inset_0_0_0_3px_var(--color-ink)]">
                <span className="text-[0.9375rem] leading-none">Year</span>{" "}
                <b className="font-display text-[1.375rem] leading-none font-normal">{each}</b>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  </nav>
);

/** The sun comes up where the largest one stands, and there's a pale hill far behind them all. */
export const YearsSky = () => (
  <>
    <svg viewBox="-240 -240 480 480" aria-hidden="true" className="scenery bank-sun absolute -z-10">
      <Sun x={0} y={0} r={150} />
    </svg>
    <Hill outline={FAR_HILL} c={C.far} print="mark" className="bank-far -z-10" />
  </>
);

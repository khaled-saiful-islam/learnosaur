import { useLayoutEffect, useRef, useState } from "react";
import { Goals } from "./Goals";
import { Growing } from "./Growing";
import { SheetHead } from "./SheetHead";
import { TopicRow } from "./TopicRow";
import type { Plant, ShapeProps } from "./Topics";
import { useFitsScreen } from "./useFitsScreen";
import { NEXT } from "./useOpenTopic";

const STAYS = "sticky top-3";
/** About as high as what stands below the sheet, at the very end of the page */
const BELOW_PX = 200;

/**
 * On a wide screen: the topics on the left, and the open one on a sheet of paper on the right. Its
 * row is a piece of the same paper. The sheet is never shorter than the list, so it keeps its shape
 * from topic to topic, and every row meets it. Only the page scrolls, never a part of it. The
 * shorter one stays in sight while the other goes by, if it fits on the screen.
 */
export function BesideEachOther({ next, beds, open, choose, list }: ShapeProps) {
  // Counts the taps, because someone may also tap the one that's open, to go there.
  const [taps, setTaps] = useState(0);
  const { part: rows, fits } = useFitsScreen<HTMLDivElement>();
  const plants = beds.flatMap((bed) => bed.plants);
  const plant = [...(next ? [next] : []), ...plants].find(({ kind }) => kind === open);
  const row = ({ topic, kind, about }: Plant) => (
    <li key={topic.name}>
      <TopicRow
        topic={topic}
        kind={kind}
        about={about}
        isOpen={kind === open}
        aria-current={kind === open}
        onClick={() => {
          choose(kind);
          setTaps(taps + 1);
        }}
        className="rounded-l-[22px] rounded-r-none pr-4 aria-[current=true]:bg-shell"
      />
    </li>
  );
  return (
    <div className="grid grid-cols-[max(17rem,min(23rem,30%))_minmax(0,1fr)] items-stretch">
      <nav ref={list} tabIndex={-1} aria-label="Topics">
        <div ref={rows} className={`pb-6 ${fits ? STAYS : ""}`}>
          {next && <ul className={`mb-3 ${next.isSeen ? "" : "invisible"}`}>{row(next)}</ul>}
          {beds.map((bed) => (
            <div key={bed.name} className="not-first:mt-2.5">
              <h2 className="pb-1.5 pl-3 text-[1.3125rem] text-far">{bed.name}</h2>
              <ul>{bed.plants.map(row)}</ul>
            </div>
          ))}
        </div>
      </nav>
      {plant && <Sheet key={plant.kind} plant={plant} taps={taps} />}
    </div>
  );
}

const SHEET =
  "@container scroll-mt-3 grid min-w-0 overflow-clip rounded-[24px_30px_22px_28px/28px_22px_30px_24px] bg-shell [--sheet:clamp(22px,2.4vw,46px)] text-ink";

/** The open topic. Whoever has just tapped it goes on from its name. */
function Sheet({ plant, taps }: { plant: Plant; taps: number }) {
  const { topic, kind, parts } = plant;
  const sheet = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { part: words, fits, left } = useFitsScreen<HTMLDivElement>();
  const lastTap = useRef(0);
  useLayoutEffect(() => {
    const name = heading.current;
    // Where the name is depends on whether it all fits.
    if (taps === lastTap.current || fits === null || !name) return;
    lastTap.current = taps;
    name.focus({ preventScroll: true });
    const { top, bottom } = name.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) sheet.current?.scrollIntoView();
  }, [taps, fits]);
  return (
    <section
      ref={sheet}
      aria-labelledby={`topic-${String(kind)}`}
      // The first row is level with its corner, so the two are one edge there.
      className={`${SHEET} ${kind === NEXT ? "rounded-tl-none" : ""}`}
    >
      <div className="flex min-w-0 animate-note flex-col">
        <div className="flex-[1_0_auto]">
          <div ref={words} className={`p-(--sheet) ${fits ? STAYS : ""}`}>
            <SheetHead plant={plant}>
              <h2
                id={`topic-${String(kind)}`}
                ref={heading}
                tabIndex={-1}
                className="hyphenate text-[min(clamp(1.5rem,2.3vw,2rem),11cqw)] focus-visible:outline-ink"
              >
                {topic.name}
              </h2>
            </SheetHead>
            <Goals topic={topic} parts={parts} level={3} />
          </div>
        </div>
        {/* What's held at the top never has to make room for the flower. */}
        <Growing topic={topic} kind={kind} most={fits ? left - BELOW_PX : null} />
      </div>
    </section>
  );
}

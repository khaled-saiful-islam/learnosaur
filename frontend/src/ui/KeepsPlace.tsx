import { Component, type ReactNode } from "react";

type KeepsPlaceProps = {
  /** What comes later. When this changes, the page may grow above what someone is reading. */
  when: unknown;
  children: ReactNode;
};
type Place = { line: Element; top: number };

/** A line about halfway down the screen. Between two columns it's the one on the left. */
function findLine(): Place | null {
  for (const share of [0.5, 0.25, 0.75]) {
    const there = document.elementFromPoint(window.innerWidth * share, window.innerHeight / 2);
    const line = there?.closest("li, p, h2");
    if (line) return { line, top: line.getBoundingClientRect().top };
  }
  return null;
}

/**
 * Something arrives late and makes the page longer. The line someone is reading stays where it is.
 * Browsers do that only for the line at the top of the screen, and Safari not at all. Of two columns
 * only one can stay, because each grows by its own amount. It's a class because only a class can
 * look at the page just before React changes it.
 */
export class KeepsPlace extends Component<KeepsPlaceProps> {
  getSnapshotBeforeUpdate({ when }: KeepsPlaceProps): Place | null {
    // At the top nobody has started reading, and there everything keeps its place already.
    return when === this.props.when || window.scrollY === 0 ? null : findLine();
  }
  componentDidUpdate(_: KeepsPlaceProps, __: unknown, place: Place | null) {
    if (place) window.scrollBy(0, place.line.getBoundingClientRect().top - place.top);
  }
  render() {
    return this.props.children;
  }
}

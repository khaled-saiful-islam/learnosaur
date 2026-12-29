import { Component, type ReactNode } from "react";

type KeepsPlaceProps = {
  /** What comes later: null until then. When it changes, the page may grow above what they read. */
  when: unknown;
  children: ReactNode;
};
type Place = { line: Element; top: number };

/** Lines about halfway down the screen, the best one first. Any of them may be gone afterwards. */
const findLines = (): Place[] =>
  [0.5, 0.25, 0.75].flatMap((share) => {
    const there = document.elementFromPoint(window.innerWidth * share, window.innerHeight / 2);
    const line = there?.closest("li, p, h2");
    return line ? [{ line, top: line.getBoundingClientRect().top }] : [];
  });

/**
 * Something arrives late and makes the page longer. The line someone is reading stays where it is.
 * Browsers do that only for the line at the top of the screen, and Safari not at all. Of two columns
 * only one can stay, because each grows by its own amount. It's a class because only a class can
 * look at the page just before React changes it.
 */
export class KeepsPlace extends Component<KeepsPlaceProps> {
  getSnapshotBeforeUpdate({ when }: KeepsPlaceProps): Place[] {
    // The first time, nobody has started reading at the top, and there everything keeps its place
    // already. When something newer comes, they may have read there for a while.
    const isUnread = !when && window.scrollY === 0;
    return when === this.props.when || isUnread ? [] : findLines();
  }
  componentDidUpdate(_: KeepsPlaceProps, __: unknown, places: Place[]) {
    const place = places.find(({ line }) => line.isConnected);
    if (place) window.scrollBy(0, place.line.getBoundingClientRect().top - place.top);
  }
  render() {
    return this.props.children;
  }
}

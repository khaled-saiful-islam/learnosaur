import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefCallback,
} from "react";
import type { FamilyChild } from "../../children/useChildren";
import type { ParentsGame } from "../games";
import { followPointer, type Point } from "./followPointer";
import { areInSight, landingIn, placesFor, placeUnder, type Place } from "./places";
import { useFlight } from "./useFlight";

/** The egg that's in someone's hand, or on its way out of it */
export type Carried = {
  game: ParentsGame;
  /** Its width there, in px */ width: number;
  /** Where it can go */ places: Place[];
  /** The place it would go to now */ over: Place | null;
  /** Not every place is on the screen, so the bar shows them. */ needsBar: boolean;
  /** False once it's let go */ isHeld: boolean;
};

export type Drop = {
  game: ParentsGame;
  from: Place;
  place: Place;
  /** Let it hop in, or go back to where it was. After that it's no longer in the air. */
  fly: (to: "there" | "back") => Promise<void>;
};

type Taken = {
  /** The shelf that says how it went */ shelf: Place;
  /** The nest it lay in, if it isn't that shelf itself */ nest?: Place;
};
type Options = {
  family: FamilyChild[];
  /** Something is being saved, and it's one thing at a time. */ isBusy: boolean;
  onLift: () => void;
  onDrop: (drop: Drop) => void;
};

const eggIn = (element: Element) => element.querySelector("[data-egg]") ?? element;

/** Pick up a game's egg, carry it, and let it go over a nest. */
export function useEggDrag({ family, isBusy, onLift, onDrop }: Options) {
  const [carried, setCarried] = useState<Carried | null>(null);
  const flight = useFlight();
  const { moves } = flight;
  const stop = useRef<(() => void) | null>(null);
  const isHeld = carried?.isHeld === true;

  useEffect(() => () => stop.current?.(), []);
  // The whole page shows a closed hand. Nothing on it can be selected, or scrolled by a finger.
  useLayoutEffect(() => {
    const page = document.documentElement;
    if (isHeld) page.dataset.dragging = "";
    return () => {
      delete page.dataset.dragging;
    };
  }, [isHeld]);

  function pickUp(event: PointerEvent<HTMLElement>, game: ParentsGame, taken: Taken) {
    if (event.button !== 0 || !event.isPrimary || isBusy || carried) return;
    const source = event.currentTarget;
    const isFinger = event.pointerType !== "mouse";
    const { shelf, nest = shelf } = taken;
    const places = placesFor(game, family, nest);
    let box = eggIn(source).getBoundingClientRect();
    const look = (at: Point) => placeUnder(isFinger ? [at, moves.middle()] : [at], places);

    const fly = async (to: DOMRect, isHop: boolean) => {
      setCarried((old) => old && { ...old, isHeld: false, over: null });
      await moves.fly(to, box.width, isHop);
      setCarried(null);
    };
    // The page may have moved since, and then so has its place.
    const back = () => fly(source.isConnected ? eggIn(source).getBoundingClientRect() : box, false);

    stop.current = followPointer(event.nativeEvent, {
      onLift: (at) => {
        document.getSelection()?.removeAllRanges();
        box = eggIn(source).getBoundingClientRect();
        moves.lift(box, at, isFinger);
        onLift();
        const over = look(at)?.place ?? null;
        const needsBar = !areInSight(places);
        setCarried({ game, places, width: box.width, over, needsBar, isHeld: true });
      },
      onMove: (at) => {
        moves.follow(at);
        const over = look(at)?.place ?? null;
        const needsBar = !areInSight(places);
        setCarried((old) =>
          old && (old.over !== over || old.needsBar !== needsBar)
            ? { ...old, over, needsBar }
            : old,
        );
      },
      onDrop: (at) => {
        const there = look(at);
        if (!there) {
          void back();
          return;
        }
        const { place, element } = there;
        const { width, height } = box;
        const spot = landingIn(element, { ...moves.middle(), width, height });
        onDrop({
          ...{ game, from: shelf, place },
          fly: (to) => (to === "back" ? back() : fly(spot, true)),
        });
      },
      onCancel: () => void back(),
    });
  }

  return {
    carried,
    flight,
    /** For the element of an egg that can be picked up */
    hold: (game: ParentsGame, taken: Taken) => ({
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        pickUp(event, game, taken);
      },
    }),
  };
}

/**
 * For whatever holds eggs. Once one is picked up, the finger moves it and not the page. The browser
 * has to know before the finger comes down that someone may say so, and React can't tell it.
 */
export function useKeepsStill<T extends HTMLElement>(): RefCallback<T> {
  return useCallback((element: T) => {
    const keep = (event: TouchEvent) => {
      if (document.documentElement.dataset.dragging !== undefined && event.cancelable)
        event.preventDefault();
    };
    element.addEventListener("touchmove", keep, { passive: false });
    return () => {
      element.removeEventListener("touchmove", keep);
    };
  }, []);
}

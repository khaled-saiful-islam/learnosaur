import type { FamilyChild } from "../../children/useChildren";
import type { ParentsGame } from "../games";
import { choicesFor } from "../shelf/choices";
import type { Change } from "../useShares";
import type { Point } from "./followPointer";

/** Where a game can go: a nest, by its child's ID, or one of these. */
export type Place = string;
export const BOTH: Place = "both";
export const WAITING: Place = "waiting";

type Shared = Pick<ParentsGame, "shared_with">;

/** The same choices as the button under an egg has (SHARE-3), each at its place on the page */
const dropsFor = (game: Shared, family: FamilyChild[]) =>
  choicesFor(game, family).map(({ key, change }) => ({
    place: key === "out" ? WAITING : key,
    change,
  }));

/** Where it can go. Not back into the nest it's taken from, even if another one has it too. */
export const placesFor = (game: Shared, family: FamilyChild[], from: Place): Place[] =>
  dropsFor(game, family)
    .map(({ place }) => place)
    .filter((place) => place !== from);

export const changeTo = (place: Place, game: Shared, family: FamilyChild[]): Change =>
  dropsFor(game, family).find((it) => it.place === place)?.change ?? {};

/** Every place on the page that a game can be dropped on says which one it is. */
export const placeIs = (place: Place) => ({ "data-place": place });
const elementsOf = (places: Place[]) =>
  [...document.querySelectorAll<HTMLElement>("[data-place]")].filter((it) =>
    places.includes(it.dataset.place ?? ""),
  );
const isOnBar = (element: HTMLElement) => element.closest("[data-nest-bar]") !== null;

/** Someone aims with a whole egg, not with one point. */
const AROUND_PX = 18;
const farFrom = ({ left, right, top, bottom }: DOMRect, { x, y }: Point) =>
  Math.hypot(Math.max(left - x, x - right, 0), Math.max(top - y, y - bottom, 0));

/** The nearest place to the first of these points that has one. The bar lies over the page. */
export function placeUnder(points: Point[], places: Place[]) {
  const all = elementsOf(places);
  for (const point of points) {
    const [nearest] = all
      .map((element) => ({
        element,
        place: element.dataset.place ?? "",
        onPage: Number(!isOnBar(element)),
        far: farFrom(element.getBoundingClientRect(), point),
      }))
      .filter(({ far }) => far <= AROUND_PX)
      .sort((a, b) => a.onPage - b.onPage || a.far - b.far);
    if (nearest) return nearest;
  }
  return null;
}

/** How much of a nest has to be on the screen */
const ENOUGH = 0.6;
/** Is each of these places on the screen? If not, the bar at the bottom shows them all. */
export const areInSight = (places: Place[]) =>
  places.every((place) =>
    elementsOf([place]).some((element) => {
      const { top, bottom, height } = element.getBoundingClientRect();
      const seen = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
      return !isOnBar(element) && seen >= height * ENOUGH;
    }),
  );

type Egg = Point & { width: number; height: number };

/** Where an egg lands in a place: in the spot that's kept for it, or else right where it is. */
export function landingIn(place: Element, { x, y, width, height }: Egg): DOMRect {
  const spot = place.querySelector("[data-landing]");
  return spot?.getBoundingClientRect() ?? new DOMRect(x - width / 2, y - height / 2, width, height);
}

import { Avatar } from "../../../ui/art/Avatar";
import { Nest } from "../../../ui/art/Nest";
import { Land } from "../../../ui/Land";
import { Nickname } from "../../children/ChildNest";
import type { FamilyChild } from "../../children/useChildren";
import { EmptyPlace } from "../shelf/EmptyPlace";
import { Straw } from "../shelf/Straw";
import { BOTH, WAITING, type Place } from "./places";

type NestBarProps = { family: FamilyChild[]; places: Place[]; over: Place | null };

/**
 * While an egg is carried and a nest isn't on the screen, the nests come to the bottom of it. They
 * stand in the order they have at the top, with both of them between.
 */
export function NestBar({ family, places, over }: NestBarProps) {
  const [first, second] = family;
  const order = [first?.id, BOTH, second?.id, WAITING].filter(
    (it): it is Place => it !== undefined && places.includes(it),
  );
  return (
    <div
      data-nest-bar
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 animate-from-below select-none"
    >
      <Land ground="soil" className="pt-1 pb-3 [&>div]:px-3">
        <ul className="mx-auto flex max-w-[40rem] justify-center gap-2">
          {order.map((place) => (
            <li
              key={place}
              data-place={place}
              data-target={place === over ? "over" : "ready"}
              className="cut group grid min-w-0 flex-1 content-start justify-items-center gap-1 px-1 pt-3 pb-2 transition-[background,color,translate] duration-200 data-[target=over]:bg-yolk data-[target=over]:text-ink motion-safe:data-[target=over]:-translate-y-2"
            >
              <Picture place={place} family={family} isOver={place === over} />
              <span className="text-center text-[min(1.0625rem,5.6vw)] leading-tight font-bold wrap-anywhere">
                <PlaceName place={place} family={family} />
              </span>
            </li>
          ))}
        </ul>
      </Land>
    </div>
  );
}

const PlaceName = ({ place, family }: { place: Place; family: FamilyChild[] }) => {
  if (place === BOTH) return <>Both nests</>;
  if (place === WAITING) return <>Take it out</>;
  const child = family.find(({ id }) => id === place);
  return (
    <>
      <Nickname>{child?.nickname ?? ""}</Nickname>'s nest
    </>
  );
};

type PictureProps = { place: Place; family: FamilyChild[]; isOver: boolean };

function Picture({ place, family, isOver }: PictureProps) {
  const landing = isOver && (
    <span data-landing>
      <EmptyPlace className="stroke-ink" />
    </span>
  );
  if (place === WAITING)
    return (
      <span className="relative block w-full max-w-28">
        <span data-landing className="mx-auto -mb-1 block w-9">
          <EmptyPlace className="stroke-current" />
        </span>
        <Straw />
      </span>
    );
  const inside = family.filter(({ id }) => place === BOTH || id === place);
  return (
    <span className="block w-full max-w-32">
      <Nest wide eggs={landing}>
        <span className="flex h-[clamp(52px,15vw,76px)] justify-center">
          {inside.map(({ id, avatar }) => (
            <span key={id} className="min-w-0 flex-1">
              <Avatar name={avatar} />
            </span>
          ))}
        </span>
      </Nest>
    </span>
  );
}

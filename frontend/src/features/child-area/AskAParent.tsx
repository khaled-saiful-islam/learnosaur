import { PaintedEgg } from "../../ui/art/Egg";
import { Nest } from "../../ui/art/Nest";
import { LOOKS } from "../../ui/Button";
import { goLeft, Link } from "../../ui/route";
import { FrontDoor } from "../accounts/FrontDoor";

const STEPS = ["Your parent signs in here, once.", "You type your PIN.", "You play!"];

/** Nobody has signed in on this device, so no PIN can work yet (ACC-9). */
export const AskAParent = () => (
  <FrontDoor
    who="children"
    tab="Children"
    title="Ask your parent to sign in"
    welcome="Ready to play?"
    picture={
      <Nest>
        <PaintedEgg painted={0} hatched={false} />
      </Nest>
    }
  >
    {/* One more part of the egg is painted at each step. A low phone has no room for the eggs. */}
    <ol className="mt-4 grid gap-2.5 @[54rem]:mt-6 @[54rem]:gap-4 low:max-lg:gap-1">
      {STEPS.map((step, i) => (
        <li key={step} className="flex items-center gap-4">
          <span className="cut w-[calc(64px*var(--big))] shrink-0 bg-land px-4 py-2 @[54rem]:w-[calc(80px*var(--big))] @[54rem]:px-5 @[54rem]:py-2.5 low:max-lg:hidden">
            <PaintedEgg painted={i + 1} hatched={false} />
          </span>
          <span className="text-lg">{step}</span>
        </li>
      ))}
    </ol>
    <Link
      to="/sign-in"
      go={goLeft}
      className={`${LOOKS.main} mt-5 grid place-items-center text-center @[54rem]:mt-7`}
    >
      I'm the parent
    </Link>
  </FrontDoor>
);

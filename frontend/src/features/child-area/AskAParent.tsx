import { PaintedEgg } from "../../ui/art/Egg";
import { Nest } from "../../ui/art/Nest";
import { LOOKS } from "../../ui/Button";
import { Link } from "../../ui/route";
import { FrontDoor } from "../accounts/FrontDoor";

/** Nobody has signed in on this device, so no PIN can work yet (ACC-9). */
export const AskAParent = () => (
  <FrontDoor
    who="children"
    tab="Children"
    title="Ask your parent to sign in"
    welcome="Ready to play?"
    isShort
    picture={
      <Nest>
        <PaintedEgg painted={0} hatched={false} />
      </Nest>
    }
  >
    <p className="mt-3 text-lg">They do it once here. After that, you only need your PIN.</p>
    <Link to="/sign-in" className={`${LOOKS.main} mt-5 grid place-items-center text-center`}>
      I'm the parent
    </Link>
  </FrontDoor>
);

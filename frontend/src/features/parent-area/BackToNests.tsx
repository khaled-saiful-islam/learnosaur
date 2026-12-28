import { Button } from "../../ui/Button";
import { goBack } from "../../ui/route";
import { nestsWith } from "./nestsWith";

/** The parent's home as they left it. `to`: whose nest to open if they came from outside the app. */
export const BackToNests = ({ to }: { to?: string }) => (
  <Button
    onClick={() => {
      goBack(nestsWith(to));
    }}
  >
    Back to nests
  </Button>
);

import { useBecomeParent } from "../../api/useBecomeParent";
import { useForm } from "../../api/useForm";
import { PaintedEgg } from "../../ui/art/Egg";
import { Nest } from "../../ui/art/Nest";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/Notice";
import { passwordProblem } from "../accounts/answers";
import { FrontDoor, Instead } from "../accounts/FrontDoor";
import { PasswordField } from "../accounts/PasswordField";

/**
 * The way back from the children's area. The device knows the family, so the password is enough. No
 * dinosaur sits here: someone could take it for a child's own (D-31).
 */
export function OpenParentArea() {
  const becomeParent = useBecomeParent();
  const { answers, change, problems, problemWith, failure, saving, submit } = useForm({
    start: { password: "" },
    check: ({ password }) => ({ password: passwordProblem(password) }),
    secret: "password",
    send: (json) => becomeParent("/api/parent-session", json),
  });
  return (
    <FrontDoor
      who="parents"
      tab="For parents"
      title="Welcome back"
      welcome="Practice games, made by you"
      picture={
        <Nest>
          <PaintedEgg painted={problems.password ? 1 : 3} hatched={false} />
        </Nest>
      }
    >
      <form noValidate onSubmit={submit} className="mt-6 grid gap-y-5 @[54rem]:gap-y-7">
        <PasswordField
          value={answers.password}
          problem={problemWith("password")}
          onChange={(password) => {
            change({ password });
          }}
        />
        {failure && <Notice>{failure}</Notice>}
        <Button type="submit" look="main">
          {saving ? "Opening…" : "Open"}
        </Button>
      </form>
      <Instead ask="Not you?" to="/sign-in" label="Use another account" />
    </FrontDoor>
  );
}

import { Nest } from "../../ui/art/Nest";
import { ChildPage, ForParents } from "./ChildPage";

/** Nobody has signed in on this device, so it knows no names (ACC-9). */
export const AskAParent = () => (
  <ChildPage
    tab="Children's area"
    title="Ask your parent to sign in"
    lead={<p>Then your nest will be here.</p>}
    right={<ForParents to="/sign-in" />}
  >
    <div className="mx-auto mt-auto w-[min(70vw,340px)] pt-24 pb-[8vh]">
      <Nest wide>{null}</Nest>
    </div>
  </ChildPage>
);

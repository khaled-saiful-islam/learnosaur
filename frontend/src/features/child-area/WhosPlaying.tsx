import type { Child } from "../../api/me";
import { useGuarded } from "../../api/useGuarded";
import { useBusy } from "../../ui/Busy";
import { Failed, Waiting } from "../../ui/Moments";
import { goBack, goTo, useStep } from "../../ui/route";
import { ChildNest } from "../children/ChildNest";
import { ChildPage, ForParents } from "./ChildPage";
import { Opening, PinPad } from "./PinPad";

/** The family's children, on a device where their parent has signed in. */
export function WhosPlaying() {
  const { data: children, problem, tryAgain, reload } = useGuarded<Child[]>("/api/device/children");
  // In the address, so the device's own Back button leads from the PIN to here.
  const chosenId = useStep();
  // Someone may have gone back while their PIN was still being checked.
  const { busy } = useBusy();
  if (problem) return <Failed problem={problem.message} tryAgain={tryAgain} />;
  if (!children) return <Waiting />;

  // Look them up each time: another tab may have changed their name or deleted them.
  const chosen = children.find(({ id }) => id === chosenId);
  if (chosen) {
    return (
      <PinPad
        key={chosen.id}
        child={chosen}
        onBack={() => {
          goBack("/play");
          void reload({ quietly: true });
        }}
      />
    );
  }
  const nobody = children.length === 0;
  return (
    <ChildPage
      tab="Who's playing?"
      title="Who's playing?"
      lead={busy ? <Opening /> : <p>{nobody ? "Ask your parent to add you." : "Tap your nest."}</p>}
      right={<ForParents />}
    >
      <div
        className={`mx-auto mt-auto grid w-full max-w-[1120px] items-start justify-items-center gap-x-2.5 gap-y-6 px-4 pt-6 pb-[6vh] ${children.length > 1 ? "nests md:gap-x-[12vw]" : ""}`}
      >
        {children.map((child) => (
          <ChildNest
            key={child.id}
            nickname={child.nickname}
            avatar={child.avatar}
            onOpen={() => {
              goTo(`/play#${child.id}`);
            }}
          />
        ))}
      </div>
    </ChildPage>
  );
}

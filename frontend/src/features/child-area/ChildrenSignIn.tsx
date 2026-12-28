import { useId, type ReactNode } from "react";
import { useMe, type Child } from "../../api/me";
import { useGuarded } from "../../api/useGuarded";
import { Nest } from "../../ui/art/Nest";
import { Button } from "../../ui/Button";
import { goTo } from "../../ui/route";
import { ChildNest, RoomForANest } from "../children/ChildNest";

/** The children's way in, on the page where their parent signs in (ACC-12, D-22). */
export function ChildrenSignIn() {
  const { role, child } = useMe();
  if (role === "device") return <FamilysNests />;
  if (child)
    return (
      <Section lead="Tap your nest to go back in.">
        <div className={HALF}>
          <ChildNest
            nickname={child.nickname}
            avatar={child.avatar}
            onOpen={() => {
              goTo("/play");
            }}
          />
        </div>
      </Section>
    );
  return (
    <Section lead="First, your parent signs in below. After that, you only need your PIN.">
      <EmptyNest />
    </Section>
  );
}

/** The parent can sign in below even if these never arrive. */
function FamilysNests() {
  const { data: children, problem, tryAgain } = useGuarded<Child[]>("/api/device/children");
  if (problem)
    return (
      <Section lead={problem.message}>
        <div className="self-center">
          <Button look="light" onClick={tryAgain}>
            Try again
          </Button>
        </div>
      </Section>
    );
  if (children?.length === 0)
    return (
      <Section lead="Ask your parent to add you.">
        <EmptyNest />
      </Section>
    );
  if (!children) return <Section lead="Looking for your nest…" />;
  return (
    <Section lead="Tap your nest, then type your PIN.">
      {children.map(({ id, nickname, avatar }) => (
        <div key={id} className={HALF}>
          <ChildNest
            nickname={nickname}
            avatar={avatar}
            onOpen={() => {
              // By way of "Who's playing?": that's where the PIN page leads when it closes.
              goTo("/play");
              goTo(`/play#${id}`);
            }}
          />
        </div>
      ))}
    </Section>
  );
}

const EmptyNest = () => (
  <div className="w-full max-w-[240px] self-end pb-6">
    <Nest wide>{null}</Nest>
  </div>
);

/**
 * Half the row, also for an only child, so every nest is the same size. With large text a name needs
 * more, and then each nest has a row of its own.
 */
const HALF = "w-[max(calc(50%-0.5rem),min(100%,8rem))]";

/** It has room for a nest from the start, so the form below doesn't move when the nests arrive. */
function Section({ lead, children }: { lead: string; children?: ReactNode }) {
  const title = useId();
  return (
    <section aria-labelledby={title} className="text-center">
      <h2 id={title} className="text-[clamp(1.625rem,3vw,2.25rem)]">
        Children
      </h2>
      <p className="mx-auto mt-1 grid min-h-[2lh] max-w-[26rem] place-content-center text-balance">
        {lead}
      </p>
      <div className="mt-2 grid grid-cols-1 *:col-start-1 *:row-start-1">
        <div className={HALF}>
          <RoomForANest />
        </div>
        <div className="flex flex-wrap justify-center gap-4">{children}</div>
      </div>
    </section>
  );
}

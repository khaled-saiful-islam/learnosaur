import { BELOW_NAME, Code, Goal } from "./Goal";
import { GoalWords } from "./GoalWords";
import { useWhyNoGames } from "./picking";
import type { Topic } from "./syllabus";
import { TogetherLeaves } from "./TogetherLeaves";
import type { Part } from "./Topics";

const idOf = (title: string) => title.replaceAll(/\W+/g, "-");

type GoalsProps = {
  topic: Topic;
  /** Its goals in parts, instead of one after the other */ parts?: Part[];
  level: 3 | 4;
};
const HEADING = "font-display text-[1.3125rem] leading-tight";

/** Everything there is to learn in a topic. What a game can't help with comes last, said once. */
export function Goals({ topic: { objectives }, parts, level }: GoalsProps) {
  const forGames = objectives.filter(({ practice }) => practice === "game");
  const together = objectives.filter(({ practice }) => practice === "together");
  const why = useWhyNoGames();
  const Heading = `h${String(level)}` as "h3" | "h4";
  if (parts)
    return parts.map(({ title, goals }) => (
      <div key={title} className="mt-5">
        <Heading id={idOf(title)} className={HEADING}>
          {title}
        </Heading>
        <ul aria-labelledby={idOf(title)} className="mt-0.5">
          {goals.map((goal) => (
            <Goal key={goal.code} {...goal} />
          ))}
        </ul>
      </div>
    ));
  return (
    <>
      {why && forGames.length > 0 && <p className="mt-3">{why}</p>}
      {forGames.length > 0 && (
        <ul className="mt-2">
          {forGames.map((goal) => (
            <Goal key={goal.code} {...goal} />
          ))}
        </ul>
      )}
      {together.length > 0 && (
        <div className="mt-5">
          <div className="flex items-center gap-3">
            {/* A topic with nothing else has these leaves for a flower already. */}
            {forGames.length > 0 && (
              <span className="w-[calc(44px*var(--big))] flex-none">
                <TogetherLeaves />
              </span>
            )}
            <div>
              <Heading className={HEADING}>Do these together</Heading>
              <p className="text-[0.9375rem]">No game can help with these.</p>
            </div>
          </div>
          <ul className="mt-2 grid gap-2">
            {together.map(({ code, words }) => (
              <li key={code} className={`text-pretty ${BELOW_NAME}`}>
                <GoalWords>{words}</GoalWords> <Code>{code}</Code>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

import { GoalWords } from "../syllabus/GoalWords";
import type { Goal } from "./games";

/** The goals of a game. Its own older games have none. */
export const WhatItPractises = ({ goals }: { goals: Goal[] }) =>
  goals.length > 0 && (
    <section className="mt-8">
      <h2 className="text-[clamp(1.625rem,3vw,2.25rem)]">What it practises</h2>
      <ul className="mt-3 grid max-w-[62ch] gap-1.5">
        {goals.map(({ code, words }) => (
          <li key={code}>
            <GoalWords>{words}</GoalWords>{" "}
            <span className="text-[0.9375rem] whitespace-nowrap text-far">{code}</span>
          </li>
        ))}
      </ul>
    </section>
  );

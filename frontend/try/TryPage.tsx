import { useState } from "react";
import type { Level, Subject } from "../src/features/games/content";
import { Game } from "../src/features/games/Game";
import type { Tries } from "../src/features/games/stars";
import { LONGEST } from "../src/test/longest";
import { SAMPLES } from "../src/test/samples";
import { WORDY } from "../src/test/wordy";
import { GameEgg } from "../src/ui/art/GameEgg";
import { LOOKS } from "../src/ui/Button";

/**
 * Every sample game, one with the longest words we allow, and English games. For whoever builds the games: it's
 * only on the development server, at /try/. The address keeps what was chosen, so a test or a
 * reload can open one game directly: /try/?game=sort-3&listen
 */

const SUBJECTS: Subject[] = ["maths", "english", "science", "computing", "humanities"];
const LEVELS: Level[] = ["easy", "medium", "advanced"];

type Choice = Omit<(typeof SAMPLES)[number], "year"> & { id: string; year: number | null };
const GAMES: Choice[] = [
  ...SAMPLES.map((sample) => ({ ...sample, id: `${sample.content.type}-${String(sample.year)}` })),
  ...LONGEST.map((it, i) => ({
    ...it,
    id: `${it.content.type}-longest`,
    year: null,
    subject: SUBJECTS[i % 5] ?? "maths",
    level: "advanced" as const,
  })),
  ...WORDY.map((it) => ({
    ...it,
    id: `${it.content.type}-wordy`,
    year: null,
    subject: "english" as const,
    level: "medium" as const,
  })),
];

const chosenNow = () => new URLSearchParams(window.location.search);

export function TryPage() {
  const [chosen, setChosen] = useState(chosenNow);
  const [result, setResult] = useState<Tries | null>(null);
  const listen = chosen.has("listen");
  const game = GAMES.find(({ id }) => id === chosen.get("game"));

  function choose(next: { game?: string; listen: boolean }) {
    const words = new URLSearchParams();
    if (next.game) words.set("game", next.game);
    if (next.listen) words.set("listen", "");
    window.history.replaceState(null, "", `/try/?${words.toString()}`);
    setChosen(words);
    setResult(null);
  }

  if (game) {
    const { id, title, content, subject, level } = game;
    return (
      <Game
        id={id}
        title={title}
        content={content}
        listen={listen}
        egg={{ subject, level }}
        onFinish={setResult}
        onLeave={() => {
          choose({ listen });
        }}
        after={
          result && (
            <details className="text-base font-normal">
              <summary>The result that would be sent</summary>
              <code data-testid="result">{JSON.stringify(result)}</code>
            </details>
          )
        }
      />
    );
  }
  return (
    <main className="gutter mx-auto max-w-[960px] py-8">
      <h1 className="text-4xl">Try the games</h1>
      <p className="mt-2">Every sample, for whoever builds them. This page is never published.</p>
      <label className="cut mt-5 inline-flex min-h-16 items-center gap-3 bg-shell px-5">
        <input
          type="checkbox"
          checked={listen}
          onChange={({ target }) => {
            choose({ listen: target.checked });
          }}
          className="size-6 accent-ink"
        />
        Listening, as in Years 1 and 2
      </label>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {GAMES.map(({ id, title, year, content, subject, level }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => {
                choose({ game: id, listen });
              }}
              className={`${LOOKS.child} flex w-full items-center gap-4 text-left wrap-anywhere`}
            >
              <span className="w-12 shrink-0">
                <GameEgg subject={subject} level={level} />
              </span>
              <span>
                <b className="block">{title}</b>
                {content.type},{" "}
                {year ? `Year ${String(year)}` : id.endsWith("wordy") ? "English" : "longest words"}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <h2 className="mt-10 text-2xl">Eggs</h2>
      <div className="mt-3 grid grid-cols-5 gap-3">
        {SUBJECTS.flatMap((subject) =>
          LEVELS.map((level, i) => (
            <GameEgg
              key={subject + level}
              subject={subject}
              level={level}
              state={(["whole", "cracked", "hatched"] as const)[i]}
            />
          )),
        )}
      </div>
    </main>
  );
}

import { Bloom } from "../../ui/art/Bloom";
import { useProgressHere } from "../progress/marks";
import { petalsOf, stateOf } from "../progress/progress";
import { Sign } from "../progress/Sign";
import type { Topic } from "./syllabus";
import { TogetherLeaves } from "./TogetherLeaves";
import { NEXT } from "./useOpenTopic";

type TopicFlowerProps = { topic: Topic; kind: number; onPaper?: boolean };

/**
 * Practise next has the sign of its first goal: a bud if something's hard, or else a leaf.
 *
 * The flower of a topic: a petal for each goal that a game can practise, painted by how it's going.
 * Where they do everything together there are none, and it has the two leaves of doing it together.
 *
 * It was drawn for dark ground, with pale outlines. On paper the same lines are dark enough to see.
 */
export function TopicFlower({ topic, kind, onPaper = false }: TopicFlowerProps) {
  const progress = useProgressHere();
  const petals = petalsOf(topic.objectives, progress);
  const isBare = Array.isArray(petals) && petals.length === 0;
  if (kind === NEXT) {
    const [first] = topic.objectives;
    return (
      <span className={`block ${onPaper ? "" : "[--color-grass:var(--color-far)]"}`}>
        <Sign state={stateOf(progress?.marks?.get(first?.code ?? ""))} kind={0} />
      </span>
    );
  }
  return (
    <span
      className={`block ${onPaper ? "[--color-far:var(--color-grass)] [--color-hill:var(--color-shell)]" : ""}`}
    >
      {isBare ? <TogetherLeaves /> : <Bloom kind={kind} petals={petals} />}
    </span>
  );
}

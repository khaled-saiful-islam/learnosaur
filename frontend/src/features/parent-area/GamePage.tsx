import { useStep } from "../../ui/route";
import { readStep } from "../changing/address";
import { OneGame } from "./OneGame";

/** One game, for the parent: play it, share it, or change what's in it (SHARE-1, SHARE-4). */
export function GamePage() {
  const { gameId, itemId } = readStep(useStep());
  return <OneGame key={gameId} id={gameId} at={itemId} />;
}

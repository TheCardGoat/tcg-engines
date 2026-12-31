import { immediateEffects } from "../src/effect-walk.ts";
import type { GameState } from "../src/types.ts";

/** Attribute victory to the command that actually ended the game. A battlefield
 * can also award the final point when its optional hold trigger resolves. */
export function replayEnding(before: GameState, after: GameState) {
  const winner = after.winner;
  if (!winner) throw new Error("Expected a finished game");
  const previousSequence = before.events.at(-1)?.sequence ?? -1;
  for (let i = after.events.length - 1; i >= 0; i--) {
    const event = after.events[i]!;
    if (event.sequence <= previousSequence) break;
    if (event.player === winner && (event.type === "hold" || event.type === "conquer"))
      return { method: event.type, location: event.location };
  }
  const item = before.resolution?.item ?? before.chain.at(-1);
  if (
    item?.controller === winner &&
    after.players[winner].points > before.players[winner].points &&
    [...immediateEffects(item.ability.effects)].some((effect) => effect.type === "points") &&
    "event" in item.ability &&
    (item.ability.event === "hold" || item.ability.event === "conquer")
  ) {
    return {
      method: item.ability.event,
      location: item.eventLocation,
      trigger: item.source.cardId,
    };
  }
  return { method: "other", source: item?.source.cardId };
}

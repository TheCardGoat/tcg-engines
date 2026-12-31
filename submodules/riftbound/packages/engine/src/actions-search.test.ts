import { expect, it } from "vitest";
import { candidateActions } from "./actions.ts";
import { RiftboundTestEngine } from "./test-engine.ts";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

it("keeps a later unit reachable beside a spell with many target combinations", () => {
  const fallingStar = getGameplayCard("ogn-029-298");
  const poro = getGameplayCard("ogn-210-298");
  const sergeant = getGameplayCard("ogn-219-298");
  const game = new RiftboundTestEngine({
    p1: { hand: [fallingStar, poro], board: [{ cardId: sergeant }] },
    p2: { board: [{ cardId: poro }, { cardId: sergeant }] },
  });
  const ordinary = [...candidateActions(game.state, "p1")];
  const interleaved = [...candidateActions(game.state, "p1", { interleavePlays: true })];
  expect(
    interleaved.slice(0, 2).map((action) => (action.type === "play" ? action.card : null)),
  ).toEqual([game.playerOne.card(fallingStar, "hand").id, game.playerOne.card(poro, "hand").id]);
  // Reordering must preserve the complete native proposal set.
  expect(new Set(interleaved.map((action) => JSON.stringify(action)))).toEqual(
    new Set(ordinary.map((action) => JSON.stringify(action))),
  );
});

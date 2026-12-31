import { expect } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

/** Cast a damage spell and check its target restriction and resolved damage. */
export function expectBattlefieldDamage(cardId: string, amount: number, draws: number): void {
  const rune = "ogn-007-298";
  const targetCard = "ogn-088-298";
  const game = new RiftboundTestEngine(
    {
      p1: { hand: [cardId], board: Array.from({ length: 12 }, () => ({ cardId: rune })) },
      p2: { board: [{ cardId: targetCard, location: "battlefield:0" }, { cardId: targetCard }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const cost = getGameplayCard(cardId).cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", rune, cost.power);
  const targets = game.ids("p2", targetCard, "board");
  const target = targets.find((id) => game.state.cards[id].location === "battlefield:0")!;
  const base = targets.find((id) => id !== target)!;
  const card = game.id("p1", cardId, "hand");
  game.playerOne.expectFailure({ type: "play", card, targets: [[base]] });
  game.playerOne.play(card, { targets: [[target]] });
  game.resolveChain();
  expect(game.state.cards[target].damage).toBe(amount);
  expect(game.state.players.p1.hand).toHaveLength(draws);
}

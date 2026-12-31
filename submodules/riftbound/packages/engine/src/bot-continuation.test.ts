import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { expect, it } from "vitest";
import { createRiftboundExpert } from "./bot.ts";
import { applyAction } from "./reducer.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

it("retains a payment across reordered JSON fields but discards it after a real state change", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: [getGameplayCard("ogn-219-298")],
      board: Array.from({ length: 4 }, () => ({ cardId: getGameplayCard("ogn-214-298") })),
    },
  });
  const decide = createRiftboundExpert({ reviewSafety: true, maxNodes: 768 });
  const first = decide(game.state);
  expect(first.action.type).toBe("rune");
  game.playerOne.act(first.action);
  const reordered = JSON.parse(
    JSON.stringify(game.state, (_key, value) =>
      value && typeof value === "object" && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).reverse())
        : value,
    ),
  );
  expect(reordered).toEqual(JSON.parse(JSON.stringify(game.state)));
  const continued = decide(reordered);
  expect(continued.continuation).toBe(true);
  game.playerOne.act(continued.action);

  game.playerOne.endTurn();
  const changed = game.state;
  const replanned = decide(changed);
  expect(replanned.continuation).not.toBe(true);
  expect(
    applyAction(changed, changed.prompt?.player ?? changed.priority, replanned.action).ok,
  ).toBe(true);
});

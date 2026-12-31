import { expect, it } from "vitest";
import { createRiftboundExpert } from "./bot.ts";
import { lilliaSpritePlan } from "./bot-sprite-plan.ts";
import { applyAction } from "./reducer.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

const bloom = "unl-189-219";
const rune = "ogn-042-298";
const sprite = "unl-t07";

it.each([
  { maxNodes: 40 },
  { maxNodes: 768, reviewSafety: true, depth: 6, beamWidth: 3, candidatesPerNode: 24 },
])("uses Lillia's spare Energy for a ready Sprite at $maxNodes nodes", (options) => {
  const game = new RiftboundTestEngine({
    p1: {
      legend: bloom,
      board: [
        { cardId: sprite, ready: false },
        ...Array.from({ length: 3 }, () => ({ cardId: rune })),
      ],
    },
  });
  const expert = createRiftboundExpert(options);
  const actions = [];
  for (let i = 0; i < 4; i++) {
    const decision = expert(game.state);
    expect(decision.nodes).toBeLessThanOrEqual(options.maxNodes);
    actions.push(decision.action);
    game.act("p1", decision.action);
  }
  expect(actions.map((a) => a.type)).toEqual(["rune", "rune", "rune", "activate"]);
  game.settle();
  const sprites = game.ids("p1", sprite, "board");
  expect(sprites).toHaveLength(2);
  expect(sprites.some((id) => game.card(id).ready)).toBe(true);
  expect(game.ids("p1", rune, "board")).toHaveLength(3);
});

it("leaves Energy available to deploy a permanent unit", () => {
  const game = new RiftboundTestEngine({
    p1: {
      legend: bloom,
      hand: ["unl-053-219"],
      board: Array.from({ length: 4 }, () => ({ cardId: rune })),
    },
  });
  expect(lilliaSpritePlan(game.state, "p1", applyAction)).toBeUndefined();
});

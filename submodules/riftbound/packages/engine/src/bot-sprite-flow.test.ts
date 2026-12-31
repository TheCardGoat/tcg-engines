import { expect, it } from "vitest";
import { candidateActions } from "./actions.ts";
import { createRiftboundExpert } from "./bot.ts";
import { lilliaSpriteFlow, spriteFlowPosition } from "./bot-sprite-flow.ts";
import { definition } from "./queries.ts";
import { applyAction, previewPlayPrice } from "./reducer.ts";
import { RiftboundTestEngine } from "./test-engine.ts";
import { runeBoard } from "./test-fixtures.ts";
import type { Action } from "./types.ts";

const sprite = "unl-t07";
const shroud = "ven-031-166";
const bloom = "rad-035-167";
const preparations = "rad-032-167";
const golem = "sfd-174-221";
const field = "battlefield:0";

function position({
  energy = 8,
  points = 7,
  ready = true,
  secondHold = false,
  combatTrick = true,
} = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        legend: "unl-189-219",
        points: 4,
        hand: [shroud, bloom, ...(combatTrick ? [preparations] : [])],
        board: [...runeBoard(energy, ["calm"]), { cardId: sprite, ready }],
      },
      p2: {
        points,
        board: [
          { cardId: golem, location: field },
          ...(secondHold ? [{ cardId: golem, location: "battlefield:1" as const }] : []),
        ],
      },
    },
    ["ogn-280-298", "sfd-217-221"],
  );
}

it.each([40, 64])(
  "funds both copies of Twilight Shroud and keeps the Sprite after combat at %s nodes",
  (maxNodes) => {
    const game = position();
    const pilot = createRiftboundExpert({ maxNodes });
    const spells: { id: string; origin: string }[] = [];
    let attacker: string | undefined;
    let decisions = 0;
    let highestNodes = 0;
    const spriteId = game.id("p1", sprite, "board");
    for (
      let i = 0;
      i < 50 && !game.state.winner && game.state.battlefields[0]!.controller !== "p1";
      i++
    ) {
      const state = game.state;
      const player = state.prompt?.player ?? state.priority;
      let action: Action;
      if (player === "p1") {
        const decision = pilot(state);
        highestNodes = Math.max(highestNodes, decision.nodes);
        decisions++;
        action = decision.action;
        if (action.type === "play")
          spells.push({
            id: state.cards[action.card]!.cardId,
            origin: state.cards[action.card]!.zone,
          });
        if (action.type === "move") attacker = action.cards[0];
      } else {
        action = state.prompt ? candidateActions(state, player).next().value! : { type: "pass" };
      }
      game[player === "p1" ? "playerOne" : "playerTwo"].act(action);
    }
    expect(highestNodes).toBeLessThanOrEqual(maxNodes);
    expect(decisions).toBeGreaterThan(1);
    expect(spells).toEqual([
      { id: bloom, origin: "hand" },
      { id: shroud, origin: "hand" },
      { id: shroud, origin: "trash" },
      { id: preparations, origin: "hand" },
    ]);
    expect(attacker).toBe(spriteId);
    expect(game.card(spriteId).location).toBe(field);
    expect(game.state.battlefields[0]!.controller).toBe("p1");
    expect(game.ids("p2", golem, "board")).toEqual([]);
  },
);

it.each([
  ["a later hold", { points: 6 }],
  ["an exhausted attacker", { ready: false }],
  ["two enemy holds", { secondHold: true }],
  ["a defender the Sprite cannot survive", { combatTrick: false }],
] as const)("leaves %s to the normal search without spending a probe", (_name, options) => {
  const game = position(options);
  expect(spriteFlowPosition(game.state, "p1")).toBeUndefined();
});

it("rejects a line that can fund both Shrouds but cannot pay for the combat trick", () => {
  const game = position({ energy: 7 });
  let probes = 0;
  expect(spriteFlowPosition(game.state, "p1")).toBeDefined();
  const plan = lilliaSpriteFlow(
    game.state,
    "p1",
    (state, player, action) => {
      probes++;
      return applyAction(state, player, action);
    },
    (state, action) => {
      probes++;
      return previewPlayPrice(state, "p1", action);
    },
  );
  expect(plan).toBeUndefined();
  expect(probes).toBeGreaterThan(0);
  expect(probes).toBeLessThanOrEqual(34);
  expect(game.state.players.p1.hand.map((id) => definition(game.state.cards[id]!).id)).toContain(
    shroud,
  );
});

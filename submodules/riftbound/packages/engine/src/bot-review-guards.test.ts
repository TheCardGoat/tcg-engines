import { expect, it } from "vitest";
import {
  canUseMoreEnergy,
  isUnansweredPureLoss,
  reviewDefensiveCoverage,
  reviewAttackReach,
} from "./bot-review-guards.ts";
import { candidateActions } from "./actions.ts";
import { applyAction } from "./reducer.ts";
import { RiftboundTestEngine } from "./test-engine.ts";
import type { Action, GameState } from "./types.ts";

const poro = "ogn-210-298";
const sergeant = "ogn-219-298";
const bodyRune = "ogn-126-298";
const punchFirst = "sfd-097-221";

it("values extra defense only against a ready army that can reach the field", () => {
  for (const enemy of [
    { ready: true, location: "p2:base" as const, coverage: 4 },
    { ready: false, location: "p2:base" as const, coverage: 0 },
    { ready: true, location: "battlefield:1" as const, coverage: 0 },
  ]) {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: Array.from({ length: 3 }, () => ({
            cardId: sergeant,
            location: "battlefield:0" as const,
          })),
        },
        p2: {
          board: Array.from({ length: 3 }, () => ({
            cardId: sergeant,
            location: enemy.location,
            ready: enemy.ready,
          })),
        },
      },
      ["sfd-209-221", "unl-215-219"],
    );
    expect(reviewDefensiveCoverage(game.state, "p1")).toBe(enemy.coverage);
  }
});

it("does not lower enemy attack reach when a defender retreats from its winning hold", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        board: [
          { cardId: sergeant, location: "battlefield:0" },
          { cardId: sergeant, location: "battlefield:0" },
        ],
      },
      p2: { board: Array.from({ length: 3 }, () => ({ cardId: sergeant, ready: false })) },
    },
    ["sfd-209-221", "unl-215-219"],
  );
  const before = game.state;
  // A legal fixture at seven points. The transition itself uses the reducer.
  before.players.p1.points = 7;
  const defender = game.ids("p1", sergeant, "board")[0]!;
  const moved = applyAction(before, "p1", {
    type: "move",
    cards: [defender],
    destination: "p1:base",
  });
  expect(moved.ok).toBe(true);
  if (!moved.ok) return;
  expect(moved.state.battlefields[0].controller).toBe("p1");
  expect(reviewAttackReach(before, "p2")).toBeGreaterThan(0);
  expect(reviewAttackReach(moved.state, "p2")).toBe(reviewAttackReach(before, "p2"));
});

function fight(response: boolean, trade = false) {
  const game = new RiftboundTestEngine({
    p1: {
      hand: response ? [punchFirst] : [],
      board: [
        { cardId: trade ? sergeant : poro },
        ...(response ? [{ cardId: bodyRune }, { cardId: bodyRune }] : []),
      ],
    },
    p2: { board: [{ cardId: sergeant, location: "battlefield:0" }] },
  });
  const before = game.state;
  const action: Action = {
    type: "move",
    cards: [game.playerOne.card(trade ? sergeant : poro, "board").id],
    destination: "battlefield:0",
  };
  game.playerOne.move(action.cards, action.destination);
  const opened = game.state;
  let settled: GameState = opened;
  for (let step = 0; step < 12 && (settled.showdown || settled.chain.length); step++) {
    const player = settled.prompt?.player ?? settled.priority;
    let action: Action | undefined = { type: "pass" };
    if (settled.prompt) {
      action = undefined;
      for (const candidate of candidateActions(settled, player)) {
        if (candidate.type !== "assignDamage") continue;
        action = candidate;
        break;
      }
    }
    expect(action).toBeDefined();
    const result = applyAction(settled, player, action!);
    expect(result.ok).toBe(true);
    settled = result.state;
  }
  expect(settled.showdown).toBeUndefined();
  return { before, opened, settled, action };
}

it("rejects a settled loss without a response but keeps a trade", () => {
  for (const trade of [false, true]) {
    const { before, opened, settled, action } = fight(false, trade);
    const snapshot = structuredClone(opened);
    expect(isUnansweredPureLoss(before, opened, settled, "p1", action, applyAction)).toBe(!trade);
    expect(opened).toEqual(snapshot);
  }
});

it("keeps an attack with an affordable combat response", () => {
  const { before, opened, settled, action } = fight(true);
  expect(isUnansweredPureLoss(before, opened, settled, "p1", action, applyAction)).toBe(false);
});

it("keeps an uncertain attack when the probe budget is exhausted", () => {
  const { before, opened, settled, action } = fight(true);
  expect(isUnansweredPureLoss(before, opened, settled, "p1", action, () => null)).toBe(false);
});

it("allows needed Energy, then stops tapping once the card is funded", () => {
  const game = new RiftboundTestEngine({
    p1: {
      hand: [poro],
      board: Array.from({ length: 3 }, () => ({ cardId: bodyRune })),
    },
  });
  expect(canUseMoreEnergy(game.state, "p1", applyAction)).toBe(true);
  game.playerOne.energy(2);
  expect(canUseMoreEnergy(game.state, "p1", applyAction)).toBe(false);
  game.playerOne.play(poro);
  expect(canUseMoreEnergy(game.state, "p1", applyAction)).toBe(false);
});

it("keeps resource choices when the probe cannot finish", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: bodyRune }] } });
  expect(canUseMoreEnergy(game.state, "p1", () => null)).toBe(true);
});

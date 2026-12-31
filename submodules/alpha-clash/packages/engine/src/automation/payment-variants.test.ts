import { expect, it } from "vite-plus/test";
import { action, contender } from "@tcg/alpha-clash-cards";
import { applyCommand } from "../commands.ts";
import type { AcCommand } from "../types.ts";
import { Spec } from "../testing/index.ts";
import { alphaClashPaymentVariants } from "./candidates.ts";
import { evaluateAlphaClash } from "./evaluate.ts";
import { createAlphaClashExpert } from "./expert-oracle.ts";

const quiet = contender({
  id: "payment-search-quiet",
  name: "Quiet contender",
  colors: [],
  affiliation: "alpha",
  health: 30,
  attack: 0,
  defense: 1,
});
const red = action({
  id: "payment-search-red",
  name: "Red resource",
  colors: ["red"],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const blank = action({ ...red, id: "payment-search-blank", colors: [] });
const dual = action({ ...red, id: "payment-search-dual", colors: ["red", "blue"] });
const probe = action({
  ...red,
  id: "payment-search-probe",
  name: "Payment search probe",
  cost: { total: 1 },
  effects: [
    {
      type: "conditional",
      condition: { type: "paidResourceColor", color: "red" },
      then: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
      otherwise: [{ type: "gainHealth", controller: "friendly", amount: 8 }],
    },
  ],
});
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it.each(["colorless", "face-down"])(
  "search offers a legal %s payment while retaining a colored resource",
  (kind) => {
    const game = Spec.fromFixture({
      definitions: [red, blank, probe],
      playerOne: {
        health: 10,
        hand: [probe],
        resource: [
          red,
          { card: kind === "colorless" ? blank : red, faceDown: kind === "face-down" },
        ],
      },
    });
    const before = JSON.parse(JSON.stringify(game.state));
    const resources = Object.values(game.state.cards).filter(
      (card) => card.controller === "player-one" && card.zone === "resource",
    );
    const command: AcCommand = {
      type: "playCard",
      playerId: "player-one",
      cardId: game.playerOne.hand(probe).instanceId,
    };
    game.run(command);
    const variants = alphaClashPaymentVariants(before, command, game.state);
    const payment = variants.find(
      (candidate) =>
        candidate.type === "playCard" &&
        candidate.resourcePayment?.[0]?.cardId === resources[1].instanceId,
    );
    expect(payment).toMatchObject({
      resourcePayment: [{ cardId: resources[1].instanceId, color: "colorless" }],
    });
    if (!payment) throw Error("Missing alternative resource payment");
    const restored = Spec.fromState(structuredClone(before));
    restored.run(payment);
    settle(restored);
    expect(restored.playerOne.health()).toBe(18);
    expect(resources.map((card) => restored.state.cards[card.instanceId].ready)).toEqual([
      true,
      false,
    ]);
    for (const variant of variants)
      expect(applyCommand(structuredClone(before), variant).success).toBe(true);
  },
);
it("expert considers generated colors even when a play spends every ready resource", () => {
  const game = Spec.fromFixture({
    definitions: [red, dual, probe, quiet],
    playerOne: { contender: quiet, health: 10, hand: [probe], resource: [dual] },
  });
  const before = structuredClone(game.state);
  const decision = createAlphaClashExpert({ maxNodes: 192 }).decide(game.state, "player-one");
  expect(game.state).toEqual(before);
  expect(decision.diagnostics.nodesEvaluated).toBeLessThanOrEqual(192);
  expect(decision.command).toMatchObject({
    type: "playCard",
    resourcePayment: [{ cardId: game.playerOne.at(dual, "resource").instanceId, color: "blue" }],
  });
  if (!decision.command) throw Error("Missing expert decision");
  game.run(decision.command);
  settle(game);
  expect(game.playerOne.health()).toBe(18);
});

it("does not value a face-down resource as covering printed colored pips", () => {
  const pipProbe = action({
    ...probe,
    id: "payment-search-pip",
    cost: { total: 1, pips: { red: 1 } },
  });
  const fixture = (faceDown: boolean) =>
    Spec.fromFixture({
      definitions: [red, blank, pipProbe],
      playerOne: { hand: [pipProbe], resource: [{ card: faceDown ? red : blank, faceDown }] },
    });
  expect(evaluateAlphaClash(fixture(true).state, "player-one")).toBe(
    evaluateAlphaClash(fixture(false).state, "player-one"),
  );
});

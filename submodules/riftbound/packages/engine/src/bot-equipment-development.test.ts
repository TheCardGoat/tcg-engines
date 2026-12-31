import { expect, it } from "vitest";
import { createRiftboundExpert, decideRiftboundExpert } from "./bot.ts";
import { RiftboundTestEngine } from "./test-engine.ts";
import { applyAction } from "./reducer.ts";

const gear = "sfd-042-221",
  rune = "ogn-042-298",
  unit = "ogn-044-298";
const setup = (points = 0) =>
  new RiftboundTestEngine({
    p1: {
      legend: "sfd-195-221",
      hand: ["sfd-051-221"],
      board: [
        { cardId: unit, ready: false },
        { cardId: gear },
        ...Array.from({ length: 4 }, () => ({ cardId: rune })),
      ],
    },
    p2: { points, board: [{ cardId: unit, location: "battlefield:0" }] },
  });
it("groups the verified quiet payment within the caller's node limit", () => {
  const game = setup();
  const id = game.ids("p1", rune, "board")[0]!;
  game.playerOne.act({ type: "rune", card: id, mode: "energy" });
  const decide = createRiftboundExpert({
    maxNodes: 25,
    reviewSafety: true,
    equipmentDevelopment: true,
    groupPayments: true,
  });
  const found = decide(game.state);
  expect(found.nodes).toBeLessThanOrEqual(25);
  expect(found.effectiveLimits).toEqual({
    maxNodes: 25,
    depth: 10,
    beamWidth: 4,
    candidatesPerNode: 48,
    reviewSafety: false,
  });
  expect(found.actions).toMatchObject([
    { type: "rune", mode: "power" },
    { type: "activate", card: game.id("p1", gear, "board") },
  ]);
  const single = createRiftboundExpert({
    maxNodes: 25,
    reviewSafety: true,
    equipmentDevelopment: true,
  });
  let singleState = game.state;
  for (const action of found.actions!) {
    const next = single(singleState);
    expect(next.action).toEqual(action);
    expect(next.effectiveLimits).toEqual(found.effectiveLimits);
    const step = applyAction(singleState, "p1", next.action);
    if (!step.ok) throw new Error(step.error);
    singleState = step.state;
    game.playerOne.act(action);
  }
  expect(singleState).toEqual(game.state);
});
it("compares the authoritative quiet continuation after a JSON round-trip", () => {
  const game = setup();
  game.playerOne.act({ type: "rune", card: game.ids("p1", rune, "board")[0]!, mode: "energy" });
  const decide = createRiftboundExpert({
    maxNodes: 25,
    reviewSafety: true,
    equipmentDevelopment: true,
  });
  const first = decide(game.state);
  expect(first.action.type).toBe("rune");
  game.playerOne.act(first.action);
  const next = decide(JSON.parse(JSON.stringify(game.state)));
  expect(next).toMatchObject({
    continuation: true,
    nodes: 1,
    effectiveLimits: first.effectiveLimits,
    action: { type: "activate", card: game.id("p1", gear, "board") },
  });
  expect(applyAction(game.state, "p1", next.action).ok).toBe(true);
});
it("uses full review when the opponent can win with its next hold", () => {
  const game = setup(7);
  const options = {
    maxNodes: 768,
    depth: 6,
    beamWidth: 3,
    candidatesPerNode: 24,
    reviewSafety: true,
  };
  const guarded = createRiftboundExpert({ ...options, equipmentDevelopment: true })(game.state);
  expect(guarded).toEqual(createRiftboundExpert(options)(game.state));
  expect(guarded.nodes).toBeGreaterThan(40);
});

it("reports the quick policy at the stateless entry point only when both options are enabled", () => {
  const game = setup();
  const review = {
    maxNodes: 80,
    depth: 6,
    beamWidth: 3,
    candidatesPerNode: 24,
    reviewSafety: true,
  };
  const { effectiveLimits, ...selected } = decideRiftboundExpert(game.state, {
    ...review,
    equipmentDevelopment: true,
  });
  expect(effectiveLimits).toEqual({
    maxNodes: 40,
    depth: 10,
    beamWidth: 4,
    candidatesPerNode: 48,
    reviewSafety: false,
  });
  expect(selected).toEqual(decideRiftboundExpert(game.state, { maxNodes: 40 }));
  expect(decideRiftboundExpert(game.state, review).effectiveLimits).toBeUndefined();
  expect(
    decideRiftboundExpert(game.state, { maxNodes: 40, equipmentDevelopment: true }).effectiveLimits,
  ).toBeUndefined();
});

it("discards a retained quiet payment after a review state intervenes", () => {
  const game = setup();
  game.playerOne.act({ type: "rune", card: game.ids("p1", rune, "board")[0]!, mode: "energy" });
  const options = { maxNodes: 25, reviewSafety: true, equipmentDevelopment: true };
  const decide = createRiftboundExpert(options);
  const payment = decide(game.state);
  expect(payment.action.type).toEqual("rune");
  game.playerOne.act(payment.action);
  const transported = JSON.parse(JSON.stringify(game.state));
  const threatened = setup(7);
  const guarded = decide(threatened.state);
  expect(guarded.effectiveLimits).toBeUndefined();
  const restored = decide(transported);
  expect(restored).toEqual(createRiftboundExpert(options)(transported));
  expect(restored.continuation).toBeUndefined();
});

it("uses full review to answer a quiet-turn equipment deck's native target prompt", () => {
  const tide = "ogn-199-298";
  const game = new RiftboundTestEngine({
    p1: {
      legend: "sfd-195-221",
      hand: [tide],
      board: [{ cardId: rune }, { cardId: rune }, { cardId: unit, location: "battlefield:0" }],
    },
  });
  game.playerOne.energy(2).play(game.id("p1", tide, "hand"));
  expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
  expect(game.state.showdown).toBeUndefined();
  const review = {
    maxNodes: 75,
    depth: 6,
    beamWidth: 3,
    candidatesPerNode: 24,
    reviewSafety: true,
  };
  const guarded = decideRiftboundExpert(game.state, { ...review, equipmentDevelopment: true });
  expect(guarded.effectiveLimits).toBeUndefined();
  expect(guarded).toEqual(decideRiftboundExpert(game.state, review));
  expect(applyAction(game.state, "p1", guarded.action).ok).toBe(true);
});

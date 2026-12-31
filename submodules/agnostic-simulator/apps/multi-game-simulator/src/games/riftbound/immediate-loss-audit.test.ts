import { RiftboundTestEngine, applyAction } from "@tcg/riftbound-engine";
import { expect, it } from "vitest";
import { auditImmediateLoss } from "./immediate-loss-audit";
import { riftboundDecider } from "./practice";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

it("finds removal instead of ending the turn into an opponent hold win", () => {
  const removal = getGameplayCard("ogn-229-298");
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: [removal.id],
        board: Array.from({ length: 12 }, () => ({ cardId: "ogn-214-298" })),
      },
      p2: {
        points: 7,
        board: [{ cardId: "sfd-036-221", location: "battlefield:0" }],
        deck: ["ogn-219-298"],
      },
    },
    ["ogn-280-298", "ogn-297-298"],
  );
  game.playerOne.energy(removal.cost.energy);
  game.playerOne.power("ogn-214-298", removal.cost.power);
  const state = game.state;
  const before = structuredClone(state);
  const losing = applyAction(state, "p1", { type: "endTurn" });
  if (!losing.ok) throw new Error(losing.error);
  expect(losing.state.winner).toBe("p2");
  const report = auditImmediateLoss(state, { type: "endTurn" });
  expect(report.searchComplete).toBe(true);
  expect(report.coverage).toBe("suggested-actions-only");
  expect(report).not.toHaveProperty("avoidsImmediateLoss");
  expect(report.immediateThreat?.losing).toBe(true);
  expect(report.candidateAvoidance?.map((action) => action.type)).toEqual(["play", "pass"]);
  // The continuation and opponent replies consume the same fixed probe budget.
  for (let limit = 1; limit < report.checked; limit++) {
    const bounded = auditImmediateLoss(state, { type: "endTurn" }, limit);
    expect(bounded.searchComplete).toBe(false);
    expect(bounded.checked).toBeLessThanOrEqual(limit);
    expect(bounded.candidateAvoidance).toBeUndefined();
  }
  if (!report.candidateAvoidance) throw new Error("Expected native removal alternative");
  for (const action of report.candidateAvoidance) game.playerOne.act(action);
  expect(riftboundDecider(game.state)).toBe("p2");
  game.settle({ triggerOrder: "listed" });
  expect(game.playerTwo.card("sfd-036-221", "trash").zone).toBe("trash");
  game.playerOne.endTurn();
  expect(game.state.winner).toBeUndefined();
  expect(game.playerTwo.state.points).toBe(7);
  expect(state).toEqual(before);
});

it("detects an opponent winning reply after native combat", () => {
  const game = new RiftboundTestEngine(
    {
      p1: {
        points: 7,
        board: [{ cardId: "ven-044-166" }, { cardId: "ogn-219-298" }],
      },
      p2: {
        board: [{ cardId: "sfd-036-221", location: "battlefield:0" }],
        deck: ["ogn-219-298"],
      },
    },
    ["ogn-280-298", "ogn-297-298"],
  );
  game.playerOne.move([game.id("p1", "ogn-219-298")], "battlefield:1");
  game.pass();
  game.pass();
  const attacker = game.id("p1", "ven-044-166");
  const defender = game.id("p2", "sfd-036-221");
  game.playerOne.move([attacker], "battlefield:0");
  game.settle({ triggerOrder: "listed" });
  game.pass();
  game.pass();
  game.playerOne.assignDamage([defender]);
  game.playerTwo.assignDamage([attacker]);
  const state = game.state;
  const before = structuredClone(state);
  expect(riftboundDecider(state)).toBe("p2");
  const report = auditImmediateLoss(state, { type: "pass" });
  expect(report.immediateThreat).toEqual({ losing: true, complete: true, reply: { type: "pass" } });
  const selected = applyAction(state, "p2", { type: "pass" });
  if (!selected.ok) throw new Error(selected.error);
  expect(selected.state.winner).toBeUndefined();
  expect(riftboundDecider(selected.state)).toBe("p1");
  if (!report.immediateThreat?.reply) throw new Error("Expected a winning opponent reply");
  const reply = applyAction(selected.state, "p1", report.immediateThreat.reply);
  if (!reply.ok) throw new Error(reply.error);
  expect(reply.state.winner).toBe("p1");
  expect(state).toEqual(before);
});

it("finds a native alternative to immediate defeat without mutating the input", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }] },
    p2: { deck: ["ogn-219-298"] },
  });
  const state = game.state;
  const before = structuredClone(state);
  const report = auditImmediateLoss(state, { type: "concede" });
  expect(report.searchComplete).toBe(true);
  expect(report.immediateThreat?.losing).toBe(true);
  expect(report.candidateAvoidance).toBeDefined();
  if (!report.candidateAvoidance) throw new Error("Expected a safe native alternative");
  expect(report.candidateAvoidance).toHaveLength(1);
  const result = applyAction(state, "p1", report.candidateAvoidance[0]);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error);
  expect(result.state.winner).not.toBe("p2");
  expect(riftboundDecider(result.state)).toBe("p2");
  expect(state).toEqual(before);
});
it("does not certify a retained-priority continuation", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-126-298" }] } });
  const report = auditImmediateLoss(game.state, {
    type: "rune",
    card: game.id("p1", "ogn-126-298"),
    mode: "energy",
  });
  expect(report).toMatchObject({ searchComplete: false, checked: 0 });
  expect(report.invalid).toBeUndefined();
  expect(report.candidateAvoidance).toBeUndefined();
});
it("keeps exhausted searches incomplete", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }] } });
  const report = auditImmediateLoss(game.state, { type: "concede" }, 1);
  expect(report).toMatchObject({ searchComplete: false, checked: 1 });
  expect(report.candidateAvoidance).toBeUndefined();
});
it("reports invalid commands and rejects invalid budgets", () => {
  const game = new RiftboundTestEngine({});
  expect(auditImmediateLoss(game.state, { type: "pass" }).invalid).toBeTruthy();
  for (const limit of [0, -1, 1.5, Infinity])
    expect(() => auditImmediateLoss(game.state, { type: "endTurn" }, limit)).toThrow();
});

it("accepts a checked opponent decision boundary with no immediate winning reply", () => {
  const game = new RiftboundTestEngine({ p2: { deck: ["ogn-219-298"] } });
  const report = auditImmediateLoss(game.state, { type: "endTurn" });
  expect(report.searchComplete).toBe(true);
  expect(report.checked).toBeGreaterThan(0);
  expect(report.immediateThreat).toBeUndefined();
  expect(report.candidateAvoidance).toBeUndefined();
});

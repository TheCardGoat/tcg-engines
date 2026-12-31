import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { expect, it, vi } from "vitest";
import { auditResponsePaths } from "./response-audit";
import { auditAdversarialResponses } from "./adversarial-response-audit";
it("uses the recorded player when the selected concession does not hold priority", () => {
  const game = new RiftboundTestEngine({ p2: { deck: ["ogn-219-298"] } });
  game.playerOne.endTurn();
  expect(game.state.priority).toBe("p2");
  expect(
    auditAdversarialResponses(game.state, { type: "concede" }, { selectedPlayer: "p1" }),
  ).toMatchObject({
    defender: "p1",
    opponent: "p2",
    assessment: "opponent-win-within-suggestions",
  });
});
it("does not promote a cooperative End Turn loss to an adversarial threat", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-126-298" }, { cardId: "ogn-126-298" }] },
    p2: {
      points: 7,
      board: [{ cardId: "ogn-219-298", location: "battlefield:0" }],
      deck: ["ogn-219-298"],
    },
  });
  const state = game.state;
  const before = structuredClone(state);
  const action = {
    type: "rune" as const,
    card: game.ids("p1", "ogn-126-298", "board")[0],
    mode: "energy" as const,
  };
  expect(auditResponsePaths(state, action).stop).toBe("witness-found");
  const report = auditAdversarialResponses(state, action, { maxCommands: 1 });
  expect(report.assessment).toBe("unknown");
  expect(report.horizonLeaves).toBeGreaterThan(0);
  expect(report.requiresReview).toBe(false);
  expect(state).toEqual(before);
  expect(auditAdversarialResponses(state, action, { maxCommands: 1 })).toEqual(report);
});
it("recognizes terminal selected losses without claiming a full legal response search", () => {
  const game = new RiftboundTestEngine({});
  expect(
    auditAdversarialResponses(game.state, { type: "concede" }, { maxProbes: 1 }),
  ).toMatchObject({
    assessment: "opponent-win-within-suggestions",
    coverage: "suggested-actions-only",
    checked: 1,
    line: [],
    requiresReview: true,
  });
});
it("counts the selected command and leaves exhausted searches unknown", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-126-298" }] } });
  const action = {
    type: "rune" as const,
    card: game.id("p1", "ogn-126-298"),
    mode: "energy" as const,
  };
  expect(auditAdversarialResponses(game.state, action, { maxProbes: 1 })).toMatchObject({
    assessment: "unknown",
    checked: 1,
    budgetExits: 1,
  });
  for (const value of [0, -1, 1.5, Infinity])
    expect(() => auditAdversarialResponses(game.state, action, { maxProbes: value })).toThrow();
  expect(auditAdversarialResponses(game.state, { type: "pass" }).invalid).toBeTruthy();
});
it("finds the opponents native winning reply without requiring defender cooperation", () => {
  const game = new RiftboundTestEngine(
    {
      p1: { points: 7, board: [{ cardId: "ven-044-166" }, { cardId: "ogn-219-298" }] },
      p2: { board: [{ cardId: "sfd-036-221", location: "battlefield:0" }], deck: ["ogn-219-298"] },
    },
    ["ogn-280-298", "ogn-297-298"],
  );
  game.playerOne.move([game.id("p1", "ogn-219-298")], "battlefield:1");
  game.pass();
  game.pass();
  const attacker = game.id("p1", "ven-044-166"),
    defender = game.id("p2", "sfd-036-221");
  game.playerOne.move([attacker], "battlefield:0");
  game.settle({ triggerOrder: "listed" });
  game.pass();
  game.pass();
  game.playerOne.assignDamage([defender]);
  game.playerTwo.assignDamage([attacker]);
  const state = game.state;
  const report = auditAdversarialResponses(state, { type: "pass" });
  expect(report.assessment).toBe("opponent-win-within-suggestions");
  expect(report.line).toEqual([{ player: "p1", action: { type: "pass" } }]);
  expect(report.defenderBranches).toBe(0);
  game.playerTwo.pass();
  expect(auditAdversarialResponses(game.state, { type: "pass" }, { maxProbes: 1 }).assessment).toBe(
    "defender-terminal-escape",
  );
  game.playerOne.pass();
  expect(game.state.winner).toBe("p1");
  const escape = auditAdversarialResponses(state, { type: "pass" }, { maxProbes: 1 });
  expect(escape.assessment).toBe("unknown");
});
it("requires every suggested defender branch to end in the opposing win", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-126-298" }] },
    p2: {
      points: 7,
      board: [{ cardId: "ogn-219-298", location: "battlefield:0" }],
      deck: ["ogn-219-298"],
    },
  });
  const report = auditAdversarialResponses(game.state, {
    type: "rune",
    card: game.id("p1", "ogn-126-298"),
    mode: "energy",
  });
  expect(report.assessment).toBe("opponent-win-within-suggestions");
  expect(report.defenderBranches).toBeGreaterThan(0);
  expect(report.horizonLeaves).toBe(0);
});

it("counts every actual native reducer call against the hard cap", async () => {
  const native = await import("../../../../../../riftbound/packages/engine/src/reducer");
  const apply = vi.spyOn(native, "applyAction");
  try {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-126-298" }] } });
    const action = {
      type: "rune" as const,
      card: game.id("p1", "ogn-126-298"),
      mode: "energy" as const,
    };
    const report = auditAdversarialResponses(game.state, action, { maxProbes: 1 });
    expect(report.assessment).toBe("unknown");
    expect(apply).toHaveBeenCalledTimes(1);
  } finally {
    apply.mockRestore();
  }
});

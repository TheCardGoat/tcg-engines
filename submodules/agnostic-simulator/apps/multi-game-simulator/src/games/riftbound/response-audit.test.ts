import { RiftboundTestEngine, applyAction } from "@tcg/riftbound-engine";
import { expect, it, vi } from "vitest";
import { auditResponsePaths } from "./response-audit";

function combat() {
  const game = new RiftboundTestEngine(
    {
      p1: { points: 7, board: [{ cardId: "ven-044-166" }, { cardId: "ogn-219-298" }] },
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
  return { game, attacker };
}

it("records and natively replays a multi-command response across both seats", () => {
  const { game, attacker } = combat();
  const state = game.state;
  const before = structuredClone(state);
  const selected = { type: "assignDamage" as const, order: [attacker] };
  const report = auditResponsePaths(state, selected);
  expect(report.stop).toBe("witness-found");
  if (report.stop !== "witness-found") throw new Error("Expected a native winning witness");
  expect(report.interpretation).toBe("possible-line-not-forced-loss");
  expect(report.coverage).toBe("suggested-actions-only");
  expect(report.searchComplete).toBe(false);
  expect(report.witness).toEqual([
    { player: "p2", action: { type: "pass" } },
    { player: "p1", action: { type: "pass" } },
  ]);
  expect(report.defenderChoices).toBe(1);
  let position = state;
  for (const entry of [{ player: report.defender, action: selected }, ...report.witness]) {
    const result = applyAction(position, entry.player, entry.action);
    if (!result.ok) throw new Error(result.error);
    position = result.state;
  }
  expect(position.winner).toBe("p1");
  expect(state).toEqual(before);
  expect(auditResponsePaths(state, selected)).toEqual(report);
});

it("keeps a command horizon incomplete instead of reporting a safe position", () => {
  const { game, attacker } = combat();
  const report = auditResponsePaths(
    game.state,
    { type: "assignDamage", order: [attacker] },
    { maxCommands: 1 },
  );
  expect(report.stop).toBe("command-horizon");
  expect(report.horizonLeaves).toBeGreaterThan(0);
  expect(report.searchComplete).toBe(false);
  expect(report).not.toHaveProperty("witness");
});

it("counts the selected action and every continuation against one hard budget", () => {
  const { game, attacker } = combat();
  const selected = { type: "assignDamage" as const, order: [attacker] };
  const full = auditResponsePaths(game.state, selected);
  for (let maxProbes = 1; maxProbes < full.checked; maxProbes++) {
    const report = auditResponsePaths(game.state, selected, { maxProbes });
    expect(report.stop).toBe("probe-budget");
    expect(report.checked).toBe(maxProbes);
    expect(report.searchComplete).toBe(false);
    expect(report).not.toHaveProperty("witness");
  }
});

it("follows retained priority but labels the defender's losing continuation", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-126-298" }] },
    p2: {
      points: 7,
      board: [{ cardId: "ogn-219-298", location: "battlefield:0" }],
      deck: ["ogn-219-298"],
    },
  });
  const report = auditResponsePaths(game.state, {
    type: "rune",
    card: game.id("p1", "ogn-126-298"),
    mode: "energy",
  });
  expect(report.stop).toBe("witness-found");
  if (report.stop !== "witness-found") throw new Error("Expected a native winning witness");
  expect(report.witness).toEqual([{ player: "p1", action: { type: "endTurn" } }]);
  expect(report.defenderChoices).toBe(1);
  expect(report.requiresReview).toBe(true);
});

it("rejects invalid limits and selected commands", () => {
  const game = new RiftboundTestEngine({});
  expect(auditResponsePaths(game.state, { type: "pass" })).toMatchObject({
    stop: "invalid-selected",
    searchComplete: false,
    checked: 1,
  });
  for (const value of [0, -1, 1.5, Infinity, NaN]) {
    expect(() =>
      auditResponsePaths(game.state, { type: "endTurn" }, { maxProbes: value }),
    ).toThrow();
    expect(() =>
      auditResponsePaths(game.state, { type: "endTurn" }, { maxCommands: value }),
    ).toThrow();
  }
});

it("distinguishes a loss in the selected action from a continuation witness", () => {
  const game = new RiftboundTestEngine({});
  const report = auditResponsePaths(game.state, { type: "concede" }, { maxProbes: 1 });
  expect(report).toMatchObject({
    stop: "witness-found",
    checked: 1,
    witness: [],
    defenderChoices: 0,
    searchComplete: false,
  });
});

it("preserves the recorded actor for a concession outside priority", () => {
  const game = new RiftboundTestEngine({ p2: { deck: ["ogn-219-298"] } });
  game.playerOne.endTurn();
  expect(game.state.priority).toBe("p2");
  expect(
    auditResponsePaths(game.state, { type: "concede" }, { selectedPlayer: "p1" }),
  ).toMatchObject({ defender: "p1", opponent: "p2", stop: "witness-found", witness: [] });
});

it("stops at a native terminal win by the acting seat", () => {
  const { game, attacker } = combat();
  game.playerTwo.assignDamage([attacker]);
  game.playerTwo.pass();
  const report = auditResponsePaths(game.state, { type: "pass" }, { maxProbes: 1 });
  expect(report).toMatchObject({
    stop: "tree-exhausted",
    checked: 1,
    terminalLeaves: 1,
    searchComplete: true,
  });
  expect(report).not.toHaveProperty("witness");
});

it("performs no hidden native validations beyond the one-probe budget", async () => {
  const native = await import("../../../../../../riftbound/packages/engine/src/reducer");
  const apply = vi.spyOn(native, "applyAction");
  try {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-126-298" }] } });
    const action = {
      type: "rune" as const,
      card: game.id("p1", "ogn-126-298"),
      mode: "energy" as const,
    };
    const report = auditResponsePaths(game.state, action, { maxProbes: 1 });
    expect(report.stop).toBe("probe-budget");
    expect(apply).toHaveBeenCalledTimes(1);
  } finally {
    apply.mockRestore();
  }
});

import { describe, expect, it } from "vitest";

import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";

import {
  protect,
  hit,
  flurry,
  spirit,
  big,
  small,
  unit,
  runes,
  resources,
  setup,
  settle,
  start,
  cast,
  choose,
  closeCombat,
} from "../testing/swap-prevention.ts";

describe("Counter Strike", () => {
  it("draws one and prevents only the first damage event, including its bonus", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [protect, hit, hit],
          board: [...resources(), { cardId: big, location: "battlefield:0" }],
        },
      },
      ["ogn-296-298", "ogn-280-298"],
    );
    const target = game.id("p1", big),
      deck = game.state.players.p1.deck.length;
    cast(game, protect, [[target]]);
    expect(game.state.players.p1.deck).toHaveLength(deck - 1);
    cast(game, hit, [[target]]);
    expect(game.state.cards[target].damage).toBe(0);
    expect(game.state.cards[target].nextDamagePreventions).toEqual([]);
    expect(
      game.state.events.some(
        (e) => e.type === "damagePrevented" && e.card === target && e.amount === 4,
      ),
    ).toBe(true);
    cast(game, hit, [[target]]);
    expect(game.state.cards[target].damage).toBe(4);
  });
  it("does not prevent a later instruction in the same spell", () => {
    const game = setup({
      hand: [protect, "ogn-029-298"],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big);
    cast(game, protect, [[target]]);
    cast(game, "ogn-029-298", [[target], [target]]);
    expect(game.state.cards[target].damage).toBe(3);
  });
  it("lets the affected unit's controller choose between two shields and preserves the other", () => {
    const game = setup(
      { hand: [protect, protect, hit, hit, hit] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big);
    cast(game, protect, [[target]]);
    cast(game, protect, [[target]]);
    cast(game, hit, [[target]]);
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("damageReplacement");
    if (prompt?.type !== "damageReplacement") return;
    expect(prompt.player).toBe("p2");
    expect(prompt.options).toHaveLength(2);
    const action = { type: "chooseDamageReplacement" as const, replacement: prompt.options[1].id };
    game.playerOne.expectFailure(action);
    game.playerTwo.expectFailure({ ...action, replacement: "unknown" });
    expect(suggestedActions(game.state, "p2")).toContainEqual(action);
    const saved = JSON.parse(JSON.stringify(game.state));
    const result = applyAction(saved, "p2", action);
    expect(result.ok).toBe(true);
    game.act("p2", action);
    settle(game);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(game.state.cards[target].nextDamagePreventions?.map((p) => p.id)).toEqual([
      prompt.options[0].id,
    ]);
    expect(
      projectGame(game.state, "p1").cards.find((c) => c.id === target)?.nextDamagePreventions,
    ).toHaveLength(1);
    cast(game, hit, [[target]]);
    expect(game.state.cards[target].damage).toBe(0);
    cast(game, hit, [[target]]);
    expect(game.state.cards[target].damage).toBe(3);
  });
  it.each(["effectDamage", "nextDamage"] as const)(
    "orders %s first when Unyielding Spirit also applies",
    (kind) => {
      const game = setup({
        hand: [protect, spirit, hit],
        board: [{ cardId: big, location: "battlefield:0" }],
      });
      const target = game.id("p1", big);
      cast(game, protect, [[target]]);
      cast(game, spirit);
      cast(game, hit, [[target]]);
      const prompt = game.state.prompt;
      if (prompt?.type !== "damageReplacement") throw new Error("Expected competing replacements");
      choose(
        game,
        prompt.options.findIndex((option) => option.kind === kind),
      );
      expect(game.state.cards[target].damage).toBe(0);
      expect(game.state.cards[target].nextDamagePreventions).toHaveLength(
        kind === "nextDamage" ? 0 : 1,
      );
    },
  );
  it("does not fire a damage trigger when the entire event is prevented", () => {
    const game = setup({
      hand: ["ogn-254-298", protect, flurry],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big);
    cast(game, "ogn-254-298", [[target]]);
    cast(game, protect, [[target]]);
    cast(game, flurry);
    expect(game.state.cards[target]).toMatchObject({ zone: "board", damage: 0 });
    expect(game.state.delayedTriggers).toHaveLength(1);
  });
  it("still draws if the chosen unit leaves in response", () => {
    const game = setup({ hand: [protect, "ogn-104-298"], board: [{ cardId: unit }] });
    const target = game.id("p1", unit),
      deck = game.state.players.p1.deck.length;
    start(game, protect, [[target]]);
    cast(game, "ogn-104-298", [[target]]);
    expect(game.state.cards[target]).toMatchObject({ zone: "hand", nextDamagePreventions: [] });
    expect(game.state.players.p1.deck).toHaveLength(deck - 1);
  });
  it("expires at turn end and clears when the unit leaves and is replayed", () => {
    const game = setup({ hand: [protect, protect, "ogn-104-298"], board: [{ cardId: unit }] });
    const target = game.id("p1", unit);
    cast(game, protect, [[target]]);
    game.playerOne.endTurn();
    settle(game);
    expect(game.state.cards[target].nextDamagePreventions).toEqual([]);
    game.playerTwo.endTurn();
    settle(game);
    cast(game, protect, [[target]]);
    cast(game, "ogn-104-298", [[target]]);
    cast(game, unit);
    expect(game.state.cards[target].nextDamagePreventions).toEqual([]);
  });
  it("prevents unit-dealt fight damage and does not prevent the other side of the fight", () => {
    const game = setup(
      { hand: [protect, "ogn-128-298"], board: [{ cardId: small }] },
      { board: [{ cardId: big }] },
    );
    const a = game.id("p1", small),
      b = game.id("p2", big);
    cast(game, protect, [[a]]);
    cast(game, "ogn-128-298", [[a], [b]]);
    expect(game.state.cards[a]).toMatchObject({ zone: "board", damage: 0 });
    expect(game.state.cards[b].damage).toBe(2);
  });
  it("does not consume protection when a zero-Might unit deals no fight damage", () => {
    const game = setup(
      { hand: ["sfd-196-221", protect, "ogn-128-298"], board: [{ cardId: "ogn-096-298" }] },
      { board: [{ cardId: big }] },
    );
    const a = game.id("p1", "ogn-096-298"),
      b = game.id("p2", big);
    cast(game, "sfd-196-221", [[b], [a]]);
    cast(game, protect, [[b]]);
    cast(game, "ogn-128-298", [[a], [b]]);
    expect(game.state.cards[a].zone).toBe("trash");
    expect(game.state.cards[b].damage).toBe(0);
    expect(game.state.cards[b].nextDamagePreventions).toHaveLength(1);
  });
  it("keeps protection after the unit moves to base", () => {
    const game = setup({
      hand: [protect, "ogs-011-024", "ogn-029-298"],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big);
    cast(game, protect, [[target]]);
    cast(game, "ogs-011-024", [[target]]);
    expect(game.state.cards[target].location).toBe("p1:base");
    cast(game, "ogn-029-298", [[target], [target]]);
    expect(game.state.cards[target].damage).toBe(3);
  });
  it("Repeat protects separate targets and draws for each execution", () => {
    const game = setup({
      hand: [protect, flurry],
      board: [
        { cardId: big, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
        { cardId: "sfd-078-221" },
      ],
    });
    const a = game.id("p1", big),
      b = game.id("p1", unit),
      deck = game.state.players.p1.deck.length;
    game.power("p1", runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    settle(game);
    game.energy("p1", 4);
    game.power("p1", runes.calm, 2);
    game.playerOne.play(game.id("p1", protect), { repeat: [0], targets: [[a], [b]] });
    settle(game);
    expect(game.state.players.p1.deck).toHaveLength(deck - 2);
    cast(game, flurry);
    expect(game.state.cards[a].damage).toBe(0);
    expect(game.state.cards[b].damage).toBe(0);
  });
  it("requires assignment to a protected Tank and prevents damage from overflowing to other defenders", () => {
    const game = setup(
      { hand: [protect], board: [{ cardId: big }] },
      {
        board: [
          { cardId: "ogn-054-298", location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    const attacker = game.id("p1", big),
      tank = game.id("p2", "ogn-054-298"),
      other = game.id("p2", small);
    cast(game, protect, [[tank]]);
    game.playerOne.move([attacker], "battlefield:0");
    closeCombat(game);
    game.playerOne.expectFailure({ type: "assignDamage", order: [other] });
    game.playerOne.expectFailure({ type: "assignDamage", order: [other, tank] });
    game.playerOne.assignDamage([tank, other]);
    expect(game.state.showdown?.assignments.p1).toEqual({ [tank]: 0, [other]: 0 });
    expect(game.state.cards[tank].nextDamagePreventions).toEqual([]);
    game.playerTwo.assignDamage([attacker]);
    settle(game);
    expect(game.state.cards[tank].zone).toBe("board");
    expect(game.state.cards[other].zone).toBe("board");
  });
  it("can suspend combat assignment to choose one of two shields and resume without double consumption", () => {
    const game = setup(
      { hand: [protect, protect], board: [{ cardId: big }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const a = game.id("p1", big),
      b = game.id("p2", small);
    cast(game, protect, [[b]]);
    cast(game, protect, [[b]]);
    game.playerOne.move([a], "battlefield:0");
    closeCombat(game);
    game.playerOne.assignDamage([b]);
    expect(game.state.prompt?.type).toBe("damageReplacement");
    choose(game);
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p2" });
    expect(game.state.cards[b].nextDamagePreventions).toHaveLength(1);
    game.playerTwo.assignDamage([a]);
    settle(game);
    expect(game.state.cards[b].zone).toBe("board");
    expect(game.state.cards[b].nextDamagePreventions).toHaveLength(1);
  });
});

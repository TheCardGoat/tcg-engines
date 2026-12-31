import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle, play, equip, decline } from "../testing/attachment-actions.ts";

describe("Jax", () => {
  it("Jax's Weaponmaster attachment offers a separate paid draw trigger", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-119a-221"], board: [...resources(), { cardId: "sfd-095-221" }] } },
      fields,
    );
    play(game, "sfd-119a-221");
    const jax = game.id("p1", "sfd-119a-221"),
      gear = game.id("p1", "sfd-095-221");
    game.playerOne.chooseTargets([[gear]]);
    settle(game);
    game.act("p1", { type: "payEquip", pay: true, ability: 0 });
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: jax }, ability: { cost: { energy: 1 } } },
    });
    expect(game.attempt("p1", { type: "chooseTargets", targets: [], payCost: true })).toMatchObject(
      { ok: false, state: game.state },
    );
    game.energy("p1", 1);
    const hand = game.state.players.p1.hand.length;
    game.playerOne.chooseTargets([], { payCost: true });
    expect(game.state.players.p1.hand).toHaveLength(hand);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(hand + 1);
    expect(game.state.cards[gear].attachedTo?.id).toBe(jax);
  });
  it("Jax may decline an Equip draw and later accept one from Quick-Draw", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-022-221"],
          board: [...resources(), { cardId: "sfd-119-221" }, { cardId: "sfd-095-221" }],
        },
      },
      fields,
    );
    const jax = game.id("p1", "sfd-119-221"),
      hand = game.state.players.p1.hand.length;
    equip(game, "sfd-095-221", jax);
    decline(game);
    expect(game.state.players.p1.hand).toHaveLength(hand);
    play(game, "sfd-022-221");
    game.playerOne.chooseTargets([[jax]]);
    settle(game);
    game.energy("p1", 1);
    game.playerOne.chooseTargets([]);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(hand);
  });
  it("Jax's paid draw remains independent of Jax after finalization", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...resources(), { cardId: "sfd-119-221" }, { cardId: "sfd-095-221" }],
        },
      },
      fields,
    );
    const jax = game.id("p1", "sfd-119-221");
    equip(game, "sfd-095-221", jax);
    game.energy("p1", 1);
    game.playerOne.chooseTargets([]);
    play(game, "ogn-104-298", [[jax]]);
    expect(game.state.cards[jax].zone).toBe("hand");
    expect(game.state.players.p1.hand).toHaveLength(2); // Returned Jax plus the independent draw.
  });
});

import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  wolf,
  bird,
  poro,
  cat,
  dog,
  small,
  unit,
  hourglass,
  runes,
  setup,
  fund,
  priority,
  settle,
  fight,
  attack,
  cast,
} from "../testing/ambush-costs-combat.ts";

describe("Stalking Wolf's additional cost", () => {
  it.each([bird, poro, cat, dog])("accepts the friendly animal %s", (cardId) => {
    const game = setup({ hand: [wolf], board: [{ cardId }] });
    fund(game, wolf);
    const victim = game.id("p1", cardId, "board"),
      id = game.id("p1", wolf);
    game.playerOne.play(id, { costs: [[victim]] });
    expect(game.state.cards[id]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.cards[victim].zone).toBe(cardId === bird ? "removed" : "trash");
  });
  it("kills the last attacker and retains permission to enter its contested battlefield", () => {
    const game = setup(
      { hand: [wolf], board: [{ cardId: bird }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, wolf);
    const victim = game.id("p1", bird),
      id = game.id("p1", wolf);
    attack(game, [victim]);
    priority(game, "p1");
    expect(game.state.battlefields[0].controller).toBe("p2");
    const action = {
      type: "play" as const,
      card: id,
      location: "battlefield:0" as const,
      costs: [[victim]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const replayed = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(replayed.ok).toBe(true);
    game.act("p1", action);
    expect(game.state.cards[victim].zone).toBe("removed");
    expect(game.state.cards[id]).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
    fight(game);
    expect(game.state.cards[id].zone).toBe("board");
  });
  it("preserves the payment location when Hourglass replaces the sacrifice with recall", () => {
    const game = setup(
      { hand: [wolf], board: [{ cardId: poro }, { cardId: hourglass }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, wolf);
    const victim = game.id("p1", poro),
      id = game.id("p1", wolf);
    attack(game, [victim]);
    priority(game, "p1");
    game.playerOne.play(id, { location: "battlefield:0", costs: [[victim]] });
    expect(game.state.cards[victim]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.cards[game.id("p1", hourglass)].zone).toBe("trash");
    expect(game.state.cards[id]).toMatchObject({ zone: "board", location: "battlefield:0" });
  });
  for (const invalid of ["missing", "wrongTag", "enemy", "hand", "two"] as const)
    it(`rejects ${invalid} payment atomically`, () => {
      const game = setup(
        { hand: [wolf, poro], board: [{ cardId: poro }, { cardId: small }, { cardId: cat }] },
        { board: [{ cardId: bird }] },
      );
      fund(game, wolf);
      const costs =
        invalid === "missing"
          ? []
          : invalid === "wrongTag"
            ? [[game.id("p1", small)]]
            : invalid === "enemy"
              ? [[game.id("p2", bird)]]
              : invalid === "hand"
                ? [[game.id("p1", poro, "hand")]]
                : [[game.id("p1", poro, "board"), game.id("p1", cat)]];
      const before = game.state;
      game.playerOne.expectFailure({ type: "play", card: game.id("p1", wolf), costs });
      expect(game.state).toEqual(before);
    });
  it("can sacrifice at base while Ambushing to a different occupied battlefield", () => {
    const game = setup({
      hand: [wolf],
      board: [{ cardId: poro }, { cardId: small, location: "battlefield:0" }],
    });
    fund(game, wolf);
    game.playerOne.play(game.id("p1", wolf), {
      costs: [[game.id("p1", poro)]],
      location: "battlefield:0",
    });
    expect(game.state.cards[game.id("p1", wolf)].location).toBe("battlefield:0");
  });
  it("does not extend permission to an empty field different from the sacrifice", () => {
    const game = setup({ hand: [wolf], board: [{ cardId: poro, location: "battlefield:0" }] });
    fund(game, wolf);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", wolf),
      costs: [[game.id("p1", poro)]],
      location: "battlefield:1",
    });
  });
  it("does not override Rockfall Path", () => {
    const game = setup(
      { hand: [wolf], board: [{ cardId: poro, location: "battlefield:0" }] },
      {},
      "sfd-216-221",
    );
    fund(game, wolf);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", wolf),
      costs: [[game.id("p1", poro)]],
      location: "battlefield:0",
    });
  });
  it("retains its sacrifice requirement during an effect-driven play", () => {
    const rush = "sfd-188-221";
    const game = setup({
      hand: [rush],
      deck: [wolf, unit],
      board: [{ cardId: poro, location: "battlefield:0" }],
    });
    const id = game.state.players.p1.deck[0];
    cast(game, rush, []);
    settle(game);
    game.playerOne.chooseCards([id]);
    game.energy("p1", 2);
    game.power("p1", runes.order);
    game.playerOne.expectFailure({ type: "play", card: id, location: "battlefield:0" });
    game.playerOne.play(id, { location: "battlefield:0", costs: [[game.id("p1", poro)]] });
    expect(game.state.cards[id]).toMatchObject({ zone: "board", location: "battlefield:0" });
  });
});

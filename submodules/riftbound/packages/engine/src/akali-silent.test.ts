import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const akali = "ven-038-166",
  crossed = "unl-128-219",
  flash = "ogs-011-024",
  guard = "ogn-219-298",
  stupefy = "ogn-095-298",
  retreat = "ogn-104-298",
  flurry = "ogn-133-298",
  mirror = "unl-200-219";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { hand: [crossed], ...p1, board: [...resources(), ...(p1.board ?? [{ cardId: guard }])] },
      p2: {
        hand: [flash],
        ...p2,
        board: [...resources(), ...(p2.board ?? [{ cardId: akali, location: "battlefield:0" }])],
      },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets });
}
function attack(game: RiftboundTestEngine, id = game.id("p1", guard, "board")) {
  game.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
}
// Vendetta FAQ #17; Core 757–758. Target legality is checked again when the
// instruction resolves, independently for each of Star-Crossed's chosen units.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Akali, Silent and Star-Crossed", () => {
  it.each([akali, "ven-038a-166"])(
    "the FAQ's Flash response protects %s while Star-Crossed still returns its friendly choice",
    (cardId) => {
      const game = setup({}, { board: [{ cardId, location: "battlefield:0" }] }),
        own = game.id("p1", guard, "board"),
        enemy = game.id("p2", cardId, "board");
      attack(game);
      expect(game.state.showdown?.combat).toBe(true);
      start(game, crossed, [[own], [enemy]]);
      start(game, flash, [[enemy]], "p2");
      game.pass();
      game.pass();
      expect(game.state.cards[enemy]).toMatchObject({ zone: "board", location: "p2:base" });
      expect(game.state.chain).toHaveLength(1);
      game.resolveChain();
      expect(game.state.cards[own].zone).toBe("hand");
      expect(game.state.cards[enemy]).toMatchObject({ zone: "board", location: "p2:base" });
      expect(might(game.state, game.state.cards[enemy])).toBe(4);
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.players.p1.power.chaos).toBe(0);
    },
  );
  it("without Flash both the friendly unit and Akali are returned from combat", () => {
    const game = setup(),
      own = game.id("p1", guard, "board"),
      enemy = game.id("p2", akali, "board");
    attack(game);
    start(game, crossed, [[own], [enemy]]);
    game.resolveChain();
    expect(game.state.cards[own].zone).toBe("hand");
    expect(game.state.cards[enemy].zone).toBe("hand");
  });
  it.each(["p2:base", "battlefield:0"] as const)(
    "enemy spells cannot choose Akali at %s outside combat",
    (location) => {
      const game = setup({ hand: [stupefy] }, { board: [{ cardId: akali, location }] }),
        id = game.id("p2", akali, "board");
      fund(game, stupefy);
      const action = { type: "play" as const, card: game.id("p1", stupefy), targets: [[id]] },
        before = game.state;
      expect(game.attempt("p1", action).ok).toBe(false);
      expect(game.state).toEqual(before);
      expect([...suggestedActions(game.state, "p1")]).not.toContainEqual(
        expect.objectContaining(action),
      );
    },
  );
  it("a showdown without combat does not make Akali targetable", () => {
    const game = setup({ board: [{ cardId: akali }] }, { hand: [stupefy], board: [] }),
      id = game.id("p1", akali, "board");
    attack(game, id);
    game.resolveChain();
    expect(game.state.showdown).toMatchObject({ combat: false, location: "battlefield:0" });
    expect(might(game.state, game.state.cards[id])).toBe(6);
    game.pass();
    fund(game, stupefy, "p2");
    const before = game.state;
    expect(
      game.attempt("p2", { type: "play", card: game.id("p2", stupefy), targets: [[id]] }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("the move trigger resolves before combat begins, so protection applies during its response window", () => {
    const game = setup(
        { board: [{ cardId: akali }] },
        { hand: [stupefy], board: [{ cardId: guard, location: "battlefield:0" }] },
      ),
      id = game.id("p1", akali, "board");
    attack(game, id);
    expect(game.state.showdown).toBeUndefined();
    expect(game.state.chain).toHaveLength(1);
    game.pass();
    fund(game, stupefy, "p2");
    expect(
      game.attempt("p2", { type: "play", card: game.id("p2", stupefy), targets: [[id]] }).ok,
    ).toBe(false);
    game.resolveChain();
    expect(game.state.showdown?.combat).toBe(true);
    expect(might(game.state, game.state.cards[id])).toBe(6);
    game.pass();
    start(game, stupefy, [[id]], "p2");
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(5);
  });
  it("Flash before the movement trigger resolves retains its +2 in base and restores protection", () => {
    const game = setup(
        { hand: [flash], board: [{ cardId: akali }] },
        { board: [{ cardId: guard, location: "battlefield:0" }] },
      ),
      id = game.id("p1", akali, "board");
    attack(game, id);
    start(game, flash, [[id]]);
    game.resolveChain();
    expect(game.state.cards[id]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(might(game.state, game.state.cards[id])).toBe(6);
    expect(game.state.showdown).toBeUndefined();
  });
  it("moving to base does not grant +2, and playing directly to base is not a move", () => {
    const game = setup(
        { hand: [akali], board: [{ cardId: akali, location: "battlefield:0" }] },
        { board: [] },
      ),
      first = game.id("p1", akali, "board");
    game.act("p1", { type: "move", cards: [first], destination: "p1:base" });
    expect(game.state.chain).toEqual([]);
    expect(might(game.state, game.state.cards[first])).toBe(4);
    start(game, akali);
    game.resolveChain();
    expect(
      game.ids("p1", akali, "board").map((id) => might(game.state, game.state.cards[id])),
    ).toEqual([4, 4]);
  });
  it("its movement increase lasts only this turn", () => {
    const game = setup({ board: [{ cardId: akali }] }, { board: [] }),
      id = game.id("p1", akali, "board");
    attack(game, id);
    game.resolveChain();
    game.pass();
    game.pass();
    expect(might(game.state, game.state.cards[id])).toBe(6);
    game.act("p1", { type: "endTurn" });
    expect(might(game.state, game.state.cards[id])).toBe(4);
  });
  it("friendly targeting follows control even for an enemy-owned Akali", () => {
    const game = setup({ hand: [stupefy], board: [{ cardId: akali, owner: "p2" }] }, { board: [] }),
      id = game.id("p1", akali, "board");
    start(game, stupefy, [[id]]);
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(3);
    expect(game.state.cards[id].owner).toBe("p2");
  });
  it("area damage can affect a protected Akali without choosing her", () => {
    const game = setup({ hand: [flurry] }),
      id = game.id("p2", akali, "board");
    start(game, flurry);
    game.resolveChain();
    expect(game.state.cards[id]).toMatchObject({ zone: "board", damage: 1 });
  });
  it("a Reflection copying Akali acquires the same conditional protection", () => {
    const game = setup(
      { hand: [mirror], board: [{ cardId: akali }] },
      { hand: [stupefy], board: [] },
    );
    start(game, mirror, [[game.id("p1", akali, "board")]]);
    game.resolveChain();
    const copy = Object.values(game.state.cards).find(
      (c) => c.zone === "board" && c.cardId === "unl-t06",
    )!;
    game.act("p1", { type: "endTurn" });
    fund(game, stupefy, "p2");
    expect(
      game.attempt("p2", { type: "play", card: game.id("p2", stupefy), targets: [[copy.id]] }).ok,
    ).toBe(false);
  });
  it("Star-Crossed requires one friendly and one enemy choice, rejecting incomplete or swapped targets atomically", () => {
    const game = setup({}, { board: [{ cardId: guard }] }),
      own = game.id("p1", guard, "board"),
      enemy = game.id("p2", guard, "board");
    fund(game, crossed);
    const before = game.state;
    for (const targets of [[[own]], [[enemy], [own]], [[own], [own]]]) {
      expect(game.attempt("p1", { type: "play", card: game.id("p1", crossed), targets }).ok).toBe(
        false,
      );
      expect(game.state).toEqual(before);
    }
    game.act("p1", { type: "play", card: game.id("p1", crossed), targets: [[own], [enemy]] });
    game.resolveChain();
    expect(game.state.cards[own].zone).toBe("hand");
    expect(game.state.cards[enemy].zone).toBe("hand");
  });
  it("Star-Crossed still returns its enemy choice after its friendly choice leaves in response", () => {
    const game = setup({ hand: [crossed, retreat] }, { board: [{ cardId: guard }] }),
      own = game.id("p1", guard, "board"),
      enemy = game.id("p2", guard, "board");
    start(game, crossed, [[own], [enemy]]);
    start(game, retreat, [[own]]);
    game.resolveChain();
    expect(game.state.cards[own].zone).toBe("hand");
    expect(game.state.cards[enemy].zone).toBe("hand");
  });
  it("resumes the FAQ's already-mistargeted spell identically across JSON", () => {
    const game = setup(),
      own = game.id("p1", guard, "board"),
      enemy = game.id("p2", akali, "board");
    attack(game);
    start(game, crossed, [[own], [enemy]]);
    start(game, flash, [[enemy]], "p2");
    game.pass();
    game.pass();
    for (let i = 0; i < 2; i++) {
      const state = game.state,
        restored = applyAction(JSON.parse(JSON.stringify(state)), state.priority, { type: "pass" });
      game.pass();
      expect(restored.ok).toBe(true);
      if (restored.ok)
        expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
          JSON.parse(JSON.stringify(game.state)),
        );
    }
    expect(game.state.cards[own].zone).toBe("hand");
    expect(game.state.cards[enemy]).toMatchObject({ zone: "board", location: "p2:base" });
  });
  it("Repeat returns a separate friendly/enemy pair during each execution", () => {
    const portal = "sfd-078-221",
      game = setup(
        { board: [{ cardId: guard }, { cardId: guard }, { cardId: portal }] },
        { board: [{ cardId: guard }, { cardId: guard }] },
      ),
      own = game.ids("p1", guard, "board"),
      enemy = game.ids("p2", guard, "board");
    game.power("p1", runes.order);
    game.act("p1", { type: "activate", card: game.id("p1", portal, "board"), ability: 0 });
    game.resolveChain();
    game.energy("p1", 6);
    game.power("p1", runes.chaos, 2);
    game.act("p1", {
      type: "play",
      card: game.id("p1", crossed),
      repeat: [0],
      targets: [[own[0]], [enemy[0]], [own[1]], [enemy[1]]],
    });
    game.resolveChain();
    expect([...own, ...enemy].map((id) => game.state.cards[id].zone)).toEqual([
      "hand",
      "hand",
      "hand",
      "hand",
    ]);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.chaos).toBe(0);
  });
  it("Star-Crossed returns borrowed units to their owners rather than their controllers", () => {
    const game = setup(
        { board: [{ cardId: guard, owner: "p2" }] },
        { board: [{ cardId: guard, owner: "p1" }] },
      ),
      own = game.id("p1", guard, "board"),
      enemy = game.id("p2", guard, "board");
    start(game, crossed, [[own], [enemy]]);
    game.resolveChain();
    expect(game.state.players.p2.hand).toContain(own);
    expect(game.state.players.p1.hand).toContain(enemy);
  });
  it.each(["noEnergy", "wrongDomain"])(
    "Star-Crossed rejects %s payment without moving either choice",
    (invalid) => {
      const game = setup({}, { board: [{ cardId: guard }] }),
        own = game.id("p1", guard, "board"),
        enemy = game.id("p2", guard, "board");
      if (invalid === "wrongDomain") {
        game.energy("p1", 3);
        game.power("p1", runes.mind);
      } else game.power("p1", runes.chaos);
      const before = game.state;
      expect(
        game.attempt("p1", {
          type: "play",
          card: game.id("p1", crossed),
          targets: [[own], [enemy]],
        }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    },
  );
});

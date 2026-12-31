import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { cardKinds, hasCardKind } from "@tcg/riftbound-types";
import { RiftboundTestEngine, applyAction, candidates, definition, might } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const porobot = "ven-058-166",
  hwei = "unl-080-219",
  swain = "ven-065-166",
  guard = "ogn-219-298",
  gear = "sfd-095-221",
  stupefy = "ogn-095-298",
  ray = "ogn-009-298",
  help = "sfd-111-221";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 14 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    if (game.state.prompt || !game.state.chain.length) return;
    game.pass();
  }
  throw new Error("Unsettled chain");
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets });
  settle(game);
}
function moveHwei(game: RiftboundTestEngine, player: PlayerId = "p1") {
  game.act(player, {
    type: "move",
    cards: [game.id(player, hwei, "board")],
    destination: "battlefield:0",
  });
  settle(game);
  expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard", player });
}
function conquer(game: RiftboundTestEngine, card: string, player: PlayerId = "p1") {
  game.act(player, { type: "move", cards: [card], destination: "battlefield:0" });
  game.pass();
  game.pass();
  settle(game);
}
// Core 178; Vendetta FAQ #12/#19 and the multi-type patch notes.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Patched Porobot's simultaneous unit and gear types", () => {
  it("is one object selectable by either type and never duplicated by a union filter", () => {
    const game = setup({ board: [{ cardId: porobot, location: "battlefield:0" }] }),
      card = game.id("p1", porobot, "board"),
      source = { id: "test", cardId: ray, version: 0 };
    expect(cardKinds(definition(game.state.cards[card]))).toEqual(["unit", "gear"]);
    for (const filter of [
      { kind: "unit" as const },
      { kind: "gear" as const },
      { oneOf: [{ kind: "unit" as const }, { kind: "gear" as const }] },
    ])
      expect(candidates(game.state, filter, "p1", source).filter((id) => id === card)).toEqual([
        card,
      ]);
    expect(might(game.state, game.state.cards[card])).toBe(2);
  });
  it("enters exhausted, can standard move, and is not recalled as ordinary gear", () => {
    const game = setup({ hand: [porobot] });
    cast(game, porobot);
    const card = game.id("p1", porobot, "board");
    expect(game.state.cards[card]).toMatchObject({ ready: false, location: "p1:base" });
    expect(
      game.attempt("p1", { type: "move", cards: [card], destination: "battlefield:0" }).ok,
    ).toBe(false);
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    conquer(game, card);
    expect(game.state.cards[card]).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
    expect(
      game.state.events.filter((event) => event.type === "recalled" && event.card === card),
    ).toEqual([]);
    expect(game.state.battlefields[0].controller).toBe("p1");
  });
  it("Here to Help can play the unit-gear to its required battlefield without a conflicting base requirement", () => {
    const game = setup({
        hand: [help, porobot],
        board: [{ cardId: guard, location: "battlefield:0" }],
      }),
      card = game.id("p1", porobot, "hand");
    cast(game, help);
    game.act("p1", { type: "chooseCards", cards: [card] });
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.act("p1", { type: "play", card, location: "battlefield:0" });
    settle(game);
    expect(game.state.cards[card]).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
  });
  it.each(["ogn-229-298", "sfd-077-221", "ogn-022-298", "unl-180-219"])(
    "%s can affect Porobot through its appropriate type",
    (spell) => {
      const game = setup(
          { hand: [spell] },
          { board: [{ cardId: porobot, location: "battlefield:0" }] },
        ),
        card = game.id("p2", porobot, "board");
      fund(game, spell);
      game.act("p1", {
        type: "play",
        card: game.id("p1", spell, "hand"),
        ...(spell === "sfd-077-221" ? { modes: [1] } : {}),
        targets: spell === "ogn-229-298" || spell === "sfd-077-221" ? [[card]] : [],
      });
      settle(game);
      expect(game.state.cards[card].zone).toBe("trash");
      expect(
        game.state.events.filter((event) => event.type === "killed" && event.card === card),
      ).toHaveLength(1);
    },
  );
  it.each([2, 3])("its draw requires three other gear, with %s other gear", (count) => {
    const game = setup({
      hand: [porobot],
      board: Array.from({ length: count }, () => ({ cardId: gear })),
    });
    const deck = game.state.players.p1.deck.length;
    cast(game, porobot);
    expect(game.state.players.p1.deck).toHaveLength(deck - Number(count === 3));
    expect(game.state.players.p1.nonTokenGearPlayedThisTurn).toBe(1);
  });
  it("another Porobot counts as gear for its play trigger", () => {
    const game = setup({
      hand: [porobot],
      board: [{ cardId: porobot }, { cardId: gear }, { cardId: gear }],
    });
    cast(game, porobot);
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
  it("enemy gear does not satisfy the three-other-friendly-gear condition", () => {
    const game = setup(
      { hand: [porobot], board: [{ cardId: gear }, { cardId: gear }] },
      { board: [{ cardId: gear }] },
    );
    cast(game, porobot);
    expect(game.state.players.p1.hand).toHaveLength(0);
  });
  it("copying Porobot gains both types, and detaching the copy effect removes gear", () => {
    const glasses = "ven-137-166",
      angle = "sfd-011-221",
      game = setup({
        hand: [angle],
        board: [{ cardId: guard }, { cardId: porobot }, { cardId: glasses }],
      }),
      host = game.id("p1", guard, "board"),
      donor = game.id("p1", porobot, "board"),
      equipment = game.id("p1", glasses, "board");
    game.energy("p1", 1);
    game.power("p1", runes.order);
    game.act("p1", { type: "activate", card: equipment, ability: 0, targets: [[host]] });
    settle(game);
    game.act("p1", { type: "chooseCards", cards: [donor] });
    settle(game);
    expect(cardKinds(definition(game.state.cards[host]))).toEqual(["unit", "gear"]);
    expect(might(game.state, game.state.cards[host])).toBe(2);
    cast(game, angle, [[host], [equipment]]);
    game.act("p1", { type: "chooseOption", option: 1 });
    settle(game);
    expect(cardKinds(definition(game.state.cards[host]))).toEqual(["unit"]);
    expect(hasCardKind(definition(game.state.cards[host]), "gear")).toBe(false);
    expect(might(game.state, game.state.cards[host])).toBe(4);
  });
});

describe("Hwei's type-based reflexive triggers", () => {
  it("can discard the card just drawn and creates only that card's unit branch", () => {
    const game = setup({ board: [{ cardId: hwei }] }),
      card = game.id("p1", hwei, "board");
    moveHwei(game);
    expect(game.state.players.p1.hand).toHaveLength(1);
    game.act("p1", { type: "chooseCards", cards: [...game.state.players.p1.hand] });
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(might(game.state, game.state.cards[card])).toBe(8);
    expect(game.state.players.p1.hand).toEqual([]);
  });
  it.each([false, true])(
    "discarding Porobot queues two independently ordered reflexives (reverse=%s)",
    (reverse) => {
      const game = setup({ hand: [porobot], board: [{ cardId: hwei }] }),
        card = game.id("p1", hwei, "board");
      game.energy("p1", 2);
      const exhausted = Object.values(game.state.cards)
        .filter(
          (card) =>
            card.controller === "p1" &&
            card.zone === "board" &&
            hasCardKind(definition(card), "rune") &&
            !card.ready,
        )
        .map((card) => card.id);
      moveHwei(game);
      expect(game.state.players.p1.hand).toHaveLength(2);
      game.act("p1", { type: "chooseCards", cards: [game.id("p1", porobot, "hand")] });
      const prompt = game.state.prompt;
      expect(prompt?.type).toBe("orderTriggers");
      if (prompt?.type !== "orderTriggers") throw new Error("Missing reflexive ordering");
      expect(prompt.ids).toHaveLength(2);
      expect(might(game.state, game.state.cards[card])).toBe(5);
      const action = {
        type: "orderTriggers" as const,
        ids: reverse ? [...prompt.ids].reverse() : prompt.ids,
      };
      const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
      game.act("p1", action);
      expect(restored).toEqual({ ok: true, state: game.state });
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      game.act("p1", { type: "chooseTargets", targets: [exhausted] });
      expect(game.state.chain).toHaveLength(2);
      settle(game);
      expect(might(game.state, game.state.cards[card])).toBe(8);
      for (const rune of exhausted) expect(game.state.cards[rune].ready).toBe(true);
      expect(game.state.players.p1.hand).toHaveLength(1);
    },
  );
  it.each([guard, gear, stupefy])(
    "discarding the single-type card %s creates only its own branch",
    (discarded) => {
      const game = setup({ hand: [discarded], board: [{ cardId: hwei }] }),
        card = game.id("p1", hwei, "board");
      moveHwei(game);
      game.act("p1", { type: "chooseCards", cards: [game.id("p1", discarded, "hand")] });
      expect(game.state.prompt?.type).not.toBe("orderTriggers");
      if (discarded === gear) {
        expect(game.state.prompt?.type).toBe("targets");
        game.act("p1", { type: "chooseTargets", targets: [[]] });
      }
      expect(game.state.chain).toHaveLength(1);
      settle(game);
      expect(might(game.state, game.state.cards[card])).toBe(discarded === guard ? 8 : 5);
      expect(game.state.players.p1.hand).toHaveLength(discarded === stupefy ? 2 : 1);
    },
  );
  it("gear's reflexive targets up to two runes of either player and rejects three atomically", () => {
    const game = setup({ hand: [gear], board: [{ cardId: hwei }] });
    game.energy("p1", 1);
    moveHwei(game);
    game.act("p1", { type: "chooseCards", cards: [game.id("p1", gear, "hand")] });
    const before = game.state,
      enemy = game.id("p2", runes.fury, "board");
    expect(
      game.attempt("p1", {
        type: "chooseTargets",
        targets: [game.ids("p2", runes.fury, "board").slice(0, 3)],
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    const exhausted = Object.values(game.state.cards).find(
      (card) => card.controller === "p1" && hasCardKind(definition(card), "rune") && !card.ready,
    )!;
    game.act("p1", { type: "chooseTargets", targets: [[exhausted.id, enemy]] });
    settle(game);
    expect(game.state.cards[exhausted.id].ready).toBe(true);
    expect(game.state.cards[enemy].ready).toBe(true);
  });
  it("removing Hwei in reaction prevents its Might gain but does not erase the rune reflexive", () => {
    const retreat = "ogn-104-298",
      game = setup({ hand: [porobot, retreat], board: [{ cardId: hwei }] }),
      card = game.id("p1", hwei, "board");
    game.energy("p1", 1);
    const exhausted = Object.values(game.state.cards).find(
      (card) => card.controller === "p1" && hasCardKind(definition(card), "rune") && !card.ready,
    )!;
    moveHwei(game);
    game.act("p1", { type: "chooseCards", cards: [game.id("p1", porobot, "hand")] });
    const order = game.state.prompt;
    if (order?.type !== "orderTriggers") throw new Error("Missing reflexives");
    game.act("p1", { type: "orderTriggers", ids: order.ids });
    game.act("p1", { type: "chooseTargets", targets: [[exhausted.id]] });
    cast(game, retreat, [[card]]);
    expect(game.state.cards[card].zone).toBe("hand");
    expect(might(game.state, game.state.cards[card])).toBe(5);
    expect(game.state.cards[exhausted.id].ready).toBe(true);
  });
});

describe("Swain's overlapping played-type requirements", () => {
  it("playing Swain retains its Vision trigger and records its own non-token unit play", () => {
    const game = setup({ hand: [swain] });
    cast(game, swain);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p1" });
    game.act("p1", { type: "chooseCards", cards: [] });
    expect(game.state.players.p1.finalizedKinds).toEqual(["unit"]);
    expect(game.state.cards[game.id("p1", swain, "board")].ready).toBe(false);
  });
  it("the second player receives the same Porobot/Stupefy conquer bonus", () => {
    const game = setup({}, { hand: [porobot, stupefy], board: [{ cardId: swain }] }),
      card = game.id("p2", swain, "board");
    game.act("p1", { type: "endTurn" });
    cast(game, porobot, [], "p2");
    cast(game, stupefy, [[card]], "p2");
    conquer(game, card, "p2");
    expect(game.state.players.p2.points).toBe(2);
  });
  it("three separately played card types also qualify", () => {
    const game = setup({ hand: [guard, gear, stupefy], board: [{ cardId: swain }] }),
      card = game.id("p1", swain, "board");
    cast(game, guard);
    cast(game, gear);
    cast(game, stupefy, [[card]]);
    conquer(game, card);
    expect(game.state.players.p1.points).toBe(2);
  });
  it.each([swain, "ven-173-166"])(
    "%s scores the FAQ's two points after only Porobot and Stupefy",
    (cardId) => {
      const game = setup({ hand: [porobot, stupefy], board: [{ cardId }] }),
        card = game.id("p1", cardId, "board");
      cast(game, porobot);
      cast(game, stupefy, [[card]]);
      expect(game.state.players.p1.finalizedKinds).toEqual(["unit", "gear", "spell"]);
      conquer(game, card);
      expect(game.state.players.p1.points).toBe(2);
    },
  );
  it.each(["unit", "gear", "spell"])(
    "does not score its extra point when the %s play is missing",
    (missing) => {
      const hand =
          missing === "unit" ? [gear, stupefy] : missing === "gear" ? [guard, stupefy] : [porobot],
        game = setup({ hand, board: [{ cardId: swain }] }),
        card = game.id("p1", swain, "board");
      for (const id of hand) cast(game, id, id === stupefy ? [[card]] : []);
      conquer(game, card);
      expect(game.state.players.p1.points).toBe(1);
    },
  );
  it("the played-type history resets for the next turn", () => {
    const game = setup({ hand: [porobot, stupefy], board: [{ cardId: swain }] }),
      card = game.id("p1", swain, "board");
    cast(game, porobot);
    cast(game, stupefy, [[card]]);
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    expect(game.state.players.p1.finalizedKinds).toEqual([]);
    conquer(game, card);
    expect(game.state.players.p1.points).toBe(1);
  });
  it("a played unit token does not satisfy the non-token unit requirement", () => {
    const sprite = "ogn-094-298",
      game = setup({ hand: [gear, sprite], board: [{ cardId: swain }] }),
      card = game.id("p1", swain, "board");
    cast(game, gear);
    cast(game, sprite);
    expect(game.state.prompt?.type).toBe("token");
    game.act("p1", { type: "chooseLocation", location: "p1:base" });
    settle(game);
    expect(
      Object.values(game.state.cards).some(
        (card) =>
          card.zone === "board" && definition(card).token && hasCardKind(definition(card), "unit"),
      ),
    ).toBe(true);
    conquer(game, card);
    expect(game.state.players.p1.points).toBe(1);
  });
  it("a countered spell still satisfies the finalized spell requirement", () => {
    const wall = "ogn-064-298",
      game = setup({ hand: [porobot, stupefy], board: [{ cardId: swain }] }, { hand: [wall] }),
      card = game.id("p1", swain, "board");
    cast(game, porobot);
    fund(game, stupefy);
    const spell = game.id("p1", stupefy, "hand");
    game.act("p1", { type: "play", card: spell, targets: [[card]] });
    cast(game, wall, [[spell]], "p2");
    expect(might(game.state, game.state.cards[card])).toBe(6);
    conquer(game, card);
    expect(game.state.players.p1.points).toBe(2);
  });
  it("a returned Porobot's recorded types survive departure and JSON continuation", () => {
    const retreat = "ogn-104-298",
      game = setup({ hand: [porobot, retreat], board: [{ cardId: swain }] }),
      card = game.id("p1", swain, "board");
    cast(game, porobot);
    const robot = game.id("p1", porobot, "board");
    cast(game, retreat, [[robot]]);
    expect(game.state.cards[robot].zone).toBe("hand");
    let saved = game.state;
    const actions = [
      { type: "move" as const, cards: [card], destination: "battlefield:0" as const },
      { type: "pass" as const },
      { type: "pass" as const },
    ];
    for (const action of actions) {
      const result = applyAction(JSON.parse(JSON.stringify(saved)), saved.priority, action);
      if (!result.ok) throw new Error(result.error);
      game.act(game.state.priority, action);
      saved = result.state;
      expect(JSON.parse(JSON.stringify(saved))).toEqual(JSON.parse(JSON.stringify(game.state)));
    }
    settle(game);
    expect(game.state.players.p1.points).toBe(2);
  });
});

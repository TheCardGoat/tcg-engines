import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, suggestedActions } from "./index.ts";
import type { Location, PlayerFixture, PlayerId } from "./index.ts";

const diana = "unl-079-219",
  guard = "ogn-219-298",
  spell = "ogn-058-298",
  retreat = "ogn-104-298",
  mask = "ogn-060-298";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 5 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        deck: [spell, guard],
        ...p1,
        board: [...resources(), ...(p1.board ?? [{ cardId: diana }])],
      },
      p2: { deck: [spell, guard], ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function move(
  game: RiftboundTestEngine,
  card = game.id("p1", diana, "board"),
  destination: Location = "battlefield:0",
) {
  game.act("p1", { type: "move", cards: [card], destination });
}
function pay(game: RiftboundTestEngine, player: PlayerId = "p1") {
  game.energy(player, 1);
  game.act(player, { type: "chooseTargets", targets: [], payCost: true });
}
function predict(game: RiftboundTestEngine, player: PlayerId = "p1") {
  game.resolveChain();
  expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", player });
}
function cast(game: RiftboundTestEngine, cardId: string, player: PlayerId, target?: string) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, {
    type: "play",
    card: game.id(player, cardId, "hand"),
    targets: target ? [[target]] : [],
  });
}

// Vendetta erratum: pay during finalization, then Predict/reveal/draw on resolution.
// https://playriftbound.com/en-us/news/announcements/vendetta-errata-updates/
// Core 466.2.b–c: start-of-showdown precedes attacker/defender designation.
describe("Diana, Lunari's paid showdown Predict", () => {
  it.each([diana, "unl-079a-219"])(
    "triggers in an uncontested showdown for printing %s",
    (cardId) => {
      const game = setup({ board: [{ cardId }] });
      const top = game.state.players.p1.deck[0];
      move(game, game.id("p1", cardId, "board"));
      expect(game.state.showdown).toMatchObject({ combat: false });
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      pay(game);
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.players.p1.hand).toEqual([]);
      expect(game.state.events.filter((e) => e.type === "revealed")).toEqual([]);
      predict(game);
      game.act("p1", { type: "chooseCards", cards: [] });
      expect(game.state.players.p1.hand).toEqual([top]);
      expect(game.state.events.filter((e) => e.type === "draw")).toEqual([
        expect.objectContaining({ player: "p1", amount: 1 }),
      ]);
    },
  );
  it.each(["p1", "p2"] as const)(
    "triggers for %s when combat begins at her battlefield",
    (player) => {
      const game = setup(
        { board: [{ cardId: player === "p1" ? diana : guard }] },
        { board: [{ cardId: player === "p2" ? diana : guard, location: "battlefield:0" }] },
      );
      const top = game.state.players[player].deck[0];
      move(game, game.id("p1", player === "p1" ? diana : guard, "board"));
      expect(game.state.showdown?.combat).toBe(true);
      expect(game.state.prompt).toMatchObject({ type: "targets", player });
      pay(game, player);
      predict(game, player);
      game.act(player, { type: "chooseCards", cards: [] });
      expect(game.state.players[player].hand).toEqual([top]);
      expect(game.state.players[player === "p1" ? "p2" : "p1"].hand).toEqual([]);
    },
  );
  it("declines without spending, inspecting, revealing, or drawing", () => {
    const game = setup();
    game.energy("p1", 1);
    const deck = game.state.players.p1.deck;
    move(game);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    expect(game.state.players.p1.energy).toBe(1);
    expect(game.state.players.p1.deck).toEqual(deck);
    expect(game.state.chain).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    expect(
      game.state.events.filter((e) => ["revealed", "draw", "lookedAtDeck"].includes(e.type)),
    ).toEqual([]);
  });
  it("rejects unpaid acceptance atomically and allows Add during finalization", () => {
    const game = setup();
    move(game);
    const before = game.state;
    expect(game.attempt("p1", { type: "chooseTargets", targets: [], payCost: true }).ok).toBe(
      false,
    );
    expect(game.state).toEqual(before);
    pay(game);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.chain).toHaveLength(1);
  });
  it("keeps a non-spell revealed on top without drawing or recycling it", () => {
    const game = setup({ deck: [guard, spell] });
    const deck = game.state.players.p1.deck;
    move(game);
    pay(game);
    predict(game);
    game.act("p1", { type: "chooseCards", cards: [] });
    expect(game.state.players.p1.deck).toEqual(deck);
    expect(game.state.players.p1.hand).toEqual([]);
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual([
      deck[0],
    ]);
    expect(game.state.events.filter((e) => e.type === "draw")).toEqual([]);
  });
  it("Predicts privately, recycles the original top, then reveals and draws the new top", () => {
    const game = setup({ deck: [guard, spell, guard] });
    const deck = game.state.players.p1.deck;
    move(game);
    pay(game);
    predict(game);
    expect(projectGame(game.state, "p1").choiceCards?.map((c) => c.id)).toEqual([deck[0]]);
    for (const viewer of ["p2", undefined] as const) {
      expect(projectGame(game.state, viewer).choiceCards).toBeUndefined();
      expect(JSON.stringify(projectGame(game.state, viewer))).not.toContain(`"${deck[0]}"`);
    }
    expect(game.state.events.filter((e) => e.type === "revealed")).toEqual([]);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual({
      type: "chooseCards",
      cards: [deck[0]],
    });
    game.act("p1", { type: "chooseCards", cards: [deck[0]] });
    expect(game.state.players.p1.deck).toEqual([deck[2], deck[0]]);
    expect(game.state.players.p1.hand).toEqual([deck[1]]);
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual([
      deck[1],
    ]);
  });
  it("does nothing after payment with an empty deck and does not burn out", () => {
    const game = setup({ deck: [] });
    move(game);
    pay(game);
    game.resolveChain();
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.hand).toEqual([]);
    expect(game.state.players.p2.points).toBe(0);
    expect(game.state.events.filter((e) => e.type === "draw")).toEqual([]);
  });
  it.each(["p1:base", "battlefield:1"] as const)(
    "does not trigger from another location %s",
    (location) => {
      const game = setup({ board: [{ cardId: diana, location }, { cardId: guard }] });
      move(game, game.id("p1", guard, "board"));
      expect(game.state.showdown?.location).toBe("battlefield:0");
      expect(game.state.chain).toEqual([]);
      expect(game.state.prompt).toBeUndefined();
    },
  );
  it("keeps the paid trigger when Diana returns to hand in response", () => {
    const game = setup({ hand: [retreat] });
    const id = game.id("p1", diana, "board"),
      top = game.state.players.p1.deck[0];
    move(game);
    pay(game);
    cast(game, retreat, "p1", id);
    predict(game);
    expect(game.state.cards[id].zone).toBe("hand");
    game.act("p1", { type: "chooseCards", cards: [] });
    expect(game.state.players.p1.hand).toContain(top);
  });
  it("allows a response before Predict, but no response between Predict and revealing", () => {
    const game = setup(
      {},
      { hand: [spell], board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    move(game);
    pay(game);
    cast(game, spell, "p2", game.id("p2", guard, "board"));
    expect(game.state.chain).toHaveLength(2);
    predict(game);
    expect(game.attempt("p2", { type: "pass" }).ok).toBe(false);
    game.act("p1", { type: "chooseCards", cards: [] });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
  it("finalizes the showdown trigger before later attack triggers", () => {
    const game = setup(
      { board: [{ cardId: diana }, { cardId: mask }] },
      { board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    move(game);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { cardId: diana } },
    });
    pay(game);
    expect(game.state.chain.map((item) => item.source.cardId)).toEqual([diana, mask]);
  });
  it("gives both players independent payments and deck inspections", () => {
    const game = setup({}, { board: [{ cardId: diana, location: "battlefield:0" }] });
    const first = game.state.players.p1.deck[0],
      second = game.state.players.p2.deck[0];
    move(game);
    pay(game);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    pay(game, "p2");
    expect(game.state.chain.map((item) => item.controller)).toEqual(["p1", "p2"]);
    predict(game, "p2");
    game.act("p2", { type: "chooseCards", cards: [] });
    predict(game);
    game.act("p1", { type: "chooseCards", cards: [] });
    expect(game.state.players.p1.hand).toEqual([first]);
    expect(game.state.players.p2.hand).toEqual([second]);
  });
  it("resumes the private Predict decision identically after JSON serialization", () => {
    const game = setup({ deck: [guard, spell] });
    move(game);
    pay(game);
    predict(game);
    const state = JSON.parse(JSON.stringify(game.state));
    const action = { type: "chooseCards" as const, cards: [state.players.p1.deck[0]] };
    const resumed = applyAction(state, "p1", action);
    expect(resumed.ok).toBe(true);
    game.act("p1", action);
    if (resumed.ok)
      expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
  it("does not trigger again when surprise defense upgrades the existing showdown to combat", () => {
    const rengar = "unl-120-219";
    const game = setup({}, { hand: [rengar] });
    move(game);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    expect(game.state.showdown?.combat).toBe(false);
    game.pass();
    const cost = getGameplayCard(rengar).cost;
    game.energy("p2", cost.energy);
    game.power("p2", runes.body, cost.power);
    game.act("p2", {
      type: "play",
      card: game.id("p2", rengar, "hand"),
      location: "battlefield:0",
    });
    expect(game.state.showdown).toMatchObject({ combat: true, attacker: "p1" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(game.state.events.filter((e) => e.type === "showdown")).toHaveLength(1);
  });
  it("does not trigger retroactively when played into an ongoing showdown", () => {
    const help = "sfd-111-221";
    const game = setup(
      { board: [{ cardId: guard }] },
      {
        hand: [help, diana],
        board: [{ cardId: guard, location: "battlefield:0" }],
      },
    );
    move(game, game.id("p1", guard, "board"));
    cast(game, help, "p2");
    game.resolveChain();
    const id = game.id("p2", diana, "hand");
    game.act("p2", { type: "chooseCards", cards: [id] });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.act("p2", { type: "play", card: id, location: "battlefield:0" });
    expect(game.state.cards[id]).toMatchObject({ zone: "board", location: "battlefield:0" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(game.state.events.filter((e) => e.type === "showdown")).toHaveLength(1);
  });
  it("triggers again in a later showdown after returning and replaying", () => {
    const game = setup({ hand: [retreat] });
    const id = game.id("p1", diana, "board");
    move(game);
    pay(game);
    cast(game, retreat, "p1", id);
    predict(game);
    game.act("p1", { type: "chooseCards", cards: [] });
    while (game.state.showdown) game.pass();
    game.energy("p1", 3);
    game.act("p1", { type: "play", card: id });
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    move(game, id);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p1",
      trigger: { source: { id } },
    });
    expect(game.state.events.filter((e) => e.type === "showdown")).toHaveLength(2);
  });
  it("uses the current top card after a response draws the original top", () => {
    const game = setup({ hand: [spell], deck: [guard, spell, guard] });
    const deck = game.state.players.p1.deck;
    move(game);
    pay(game);
    cast(game, spell, "p1", game.id("p1", diana, "board"));
    predict(game);
    expect(game.state.players.p1.hand).toEqual([deck[0]]);
    expect(game.state.prompt).toMatchObject({ options: [deck[1]] });
    game.act("p1", { type: "chooseCards", cards: [] });
    expect(game.state.players.p1.hand).toEqual([deck[0], deck[1]]);
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual([
      deck[1],
    ]);
  });
  it("reveals the new top after Nocturne replaces the Predict inspection by banishing itself", () => {
    const nocturne = "ogn-194-298";
    const game = setup({ deck: [nocturne, spell, guard] });
    const deck = game.state.players.p1.deck;
    move(game);
    pay(game);
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "inspectReplacement", cards: [deck[0]] });
    game.act("p1", { type: "inspectReplacement", card: deck[0], decision: "banish" });
    expect(game.state.cards[deck[0]].zone).toBe("banished");
    expect(game.state.players.p1.hand).toEqual([deck[1]]);
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual([
      deck[1],
    ]);
  });
});

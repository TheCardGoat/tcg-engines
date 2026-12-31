import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const altar = "sfd-169-221",
  recruit = "ogn-271-298",
  flurry = "ogn-133-298",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(card).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}

function fixture(extra: PlayerFixture = {}, enemy: PlayerFixture = {}) {
  return setup(
    {
      hand: [flurry, small],
      deck: [big, unit, small],
      board: [{ cardId: altar }, { cardId: recruit, location: "battlefield:0" }],
      ...extra,
    },
    enemy,
  );
}
function accept(game: RiftboundTestEngine, paid = true) {
  expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
  game.playerOne.chooseTargets([], { payCost: paid });
}
function place(game: RiftboundTestEngine, id: string, option: number) {
  expect(game.state.prompt).toMatchObject({ type: "selectCards", min: 1, max: 1, public: false });
  game.playerOne.chooseCards([id]);
  expect(game.state.prompt?.type).toBe("choice");
  game.playerOne.chooseOption(option);
  game.settle({ triggerOrder: "listed" });
}
describe("Altar of Memories", () => {
  for (const option of [0, 1])
    it(`draws then puts a privately selected card on the ${option ? "bottom" : "top"}`, () => {
      const game = fixture(),
        source = game.id("p1", altar),
        chosen = game.id("p1", small, "hand"),
        drawn = game.id("p1", big, "deck");
      const oldDeck = game.playerOne.state.deck.slice(1),
        version = game.card(chosen).version;
      play(game, flurry);
      expect(game.card(source).ready).toBe(true);
      expect(game.card(drawn).zone).toBe("deck");
      accept(game);
      expect(game.card(source).ready).toBe(false);
      expect(game.card(drawn).zone).toBe("deck");
      game.settle({ triggerOrder: "listed" });
      expect(game.card(drawn).zone).toBe("hand");
      place(game, chosen, option);
      expect(game.playerOne.state.deck).toEqual(
        option ? [...oldDeck, chosen] : [chosen, ...oldDeck],
      );
      expect(game.card(chosen)).toMatchObject({ zone: "deck", version: version + 1 });
      expect(game.playerOne.state.hand).toEqual([drawn]);
      expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
      expect(
        game.state.events.some((e) => ["recycled", "discarded", "revealed"].includes(e.type)),
      ).toBe(false);
    });
  it("can return the card just drawn, even starting with no other cards in hand", () => {
    const game = fixture({ hand: [flurry] });
    const drawn = game.playerOne.state.deck[0];
    play(game, flurry);
    accept(game);
    game.settle({ triggerOrder: "listed" });
    place(game, drawn, 0);
    expect(game.playerOne.state.hand).toEqual([]);
    expect(game.playerOne.state.deck[0]).toBe(drawn);
  });
  it("can decline without drawing, placing a card, or exhausting", () => {
    const game = fixture(),
      before = game.playerOne.state.deck;
    play(game, flurry);
    accept(game, false);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck).toEqual(before);
    expect(game.card(game.id("p1", altar)).ready).toBe(true);
    expect(game.state.prompt).toBeUndefined();
  });
  it("cannot pay with an already exhausted Altar", () => {
    const game = fixture({
      board: [
        { cardId: altar, ready: false },
        { cardId: recruit, location: "battlefield:0" },
      ],
    });
    play(game, flurry);
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    expect(game.state).toEqual(before);
    accept(game, false);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("creates a trigger for each simultaneous death but cannot exhaust twice", () => {
    const game = fixture({
      board: [
        { cardId: altar },
        { cardId: recruit, location: "battlefield:0" },
        { cardId: recruit, location: "battlefield:0" },
      ],
    });
    play(game, flurry);
    accept(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    accept(game, false);
    game.settle({ triggerOrder: "listed" });
    place(game, game.id("p1", small, "hand"), 1);
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
  });
  it("can decline the first simultaneous trigger and accept the second", () => {
    const game = fixture({
      board: [
        { cardId: altar },
        { cardId: recruit, location: "battlefield:0" },
        { cardId: recruit, location: "battlefield:0" },
      ],
    });
    play(game, flurry);
    accept(game, false);
    game.settle({ triggerOrder: "listed" });
    accept(game);
    game.settle({ triggerOrder: "listed" });
    place(game, game.id("p1", small, "hand"), 0);
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(1);
  });
  it("uses control at death rather than ownership", () => {
    const game = fixture({
      board: [{ cardId: altar }, { cardId: recruit, owner: "p2", location: "battlefield:0" }],
    });
    play(game, flurry);
    accept(game);
    game.settle({ triggerOrder: "listed" });
    place(game, game.id("p1", small, "hand"), 0);
    expect(game.state.events.filter((e) => e.type === "draw" && e.player === "p1")).toHaveLength(1);
  });
  it("does not trigger for an owned unit that dies under enemy control", () => {
    const game = fixture(
      { board: [{ cardId: altar }] },
      { board: [{ cardId: recruit, owner: "p1", location: "battlefield:0" }] },
    );
    play(game, flurry);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("triggers for a unit sacrificed at base while paying another card's cost", () => {
    const patron = "ogn-208-298";
    const game = fixture({ hand: [patron, small], board: [{ cardId: altar }, { cardId: unit }] });
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", patron, "hand"), { costs: [[game.id("p1", unit)]] });
    game.settle({ triggerOrder: "listed" });
    accept(game);
    game.settle({ triggerOrder: "listed" });
    place(game, game.id("p1", small, "hand"), 0);
    expect(game.card(game.id("p1", unit, "trash")).zone).toBe("trash");
  });
  it("resolves multiple Altars independently from the same death", () => {
    const game = fixture({
      board: [{ cardId: altar }, { cardId: altar }, { cardId: recruit, location: "battlefield:0" }],
    });
    play(game, flurry);
    accept(game);
    game.settle({ triggerOrder: "listed" });
    accept(game);
    game.settle({ triggerOrder: "listed" });
    const chosen = game.id("p1", small, "hand");
    place(game, chosen, 0);
    expect(game.state.prompt?.type).toBe("selectCards");
    expect(game.card(chosen).zone).toBe("hand");
    place(game, chosen, 1);
    expect(game.state.events.filter((e) => e.type === "draw")).toHaveLength(2);
    expect(game.ids("p1", altar, "board").every((id) => !game.card(id).ready)).toBe(true);
  });
  it("does not trigger for an enemy death", () => {
    const game = fixture(
      { board: [{ cardId: altar }] },
      { board: [{ cardId: recruit, location: "battlefield:0" }] },
    );
    play(game, flurry);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(game.id("p1", altar)).ready).toBe(true);
  });
  it("does not trigger for killing friendly gear", () => {
    const salvage = "ogn-224-298";
    const game = fixture({
      hand: [salvage],
      board: [{ cardId: altar }, { cardId: "sfd-095-221" }],
    });
    play(game, salvage, [[game.id("p1", "sfd-095-221")]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(game.id("p1", altar)).ready).toBe(true);
  });
  it("does not trigger when a death is replaced by Soraka's recall", () => {
    const game = fixture({
      board: [
        { cardId: altar },
        { cardId: "sfd-173-221", location: "battlefield:0" },
        { cardId: recruit, location: "battlefield:0" },
      ],
    });
    play(game, flurry);
    expect(game.card(game.id("p1", recruit)).location).toBe("p1:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("rejects illegal private choices and blocks unrelated actions during resolution", () => {
    const game = fixture();
    play(game, flurry);
    accept(game);
    game.settle({ triggerOrder: "listed" });
    const chosen = game.id("p1", small, "hand"),
      before = game.state;
    for (const cards of [
      [],
      [chosen, chosen],
      [game.id("p1", altar)],
      [game.playerOne.state.deck[0]],
    ])
      game.playerOne.expectFailure({ type: "chooseCards", cards });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [chosen] });
    game.playerOne.expectFailure({ type: "pass" });
    expect(game.state).toEqual(before);
    game.playerOne.chooseCards([chosen]);
    game.playerOne.expectFailure({ type: "chooseOption", option: 2 });
    game.playerOne.chooseOption(1);
    game.settle({ triggerOrder: "listed" });
  });
  it("does not expose the selected or drawn card to opponents or spectators", () => {
    const game = fixture(),
      chosen = game.id("p1", small, "hand"),
      drawn = game.id("p1", big, "deck");
    play(game, flurry);
    accept(game);
    game.settle({ triggerOrder: "listed" });
    for (const viewer of ["p2", undefined] as const) {
      const view = JSON.stringify(projectGame(game.state, viewer));
      expect(view).not.toContain(JSON.stringify(chosen));
      expect(view).not.toContain(JSON.stringify(drawn));
    }
    game.playerOne.chooseCards([chosen]);
    for (const viewer of ["p2", undefined] as const)
      expect(JSON.stringify(projectGame(game.state, viewer))).not.toContain(JSON.stringify(chosen));
    game.playerOne.chooseOption(0);
    game.settle({ triggerOrder: "listed" });
    expect(JSON.stringify(projectGame(game.state, "p2"))).not.toContain(JSON.stringify(chosen));
    expect(game.state.events.filter((e) => e.type === "placedOnDeckTop")).toEqual([
      expect.objectContaining({ player: "p1", amount: 1 }),
    ]);
  });
  it("continues deterministically through selection and placement after JSON serialization", () => {
    const game = fixture();
    play(game, flurry);
    accept(game);
    game.settle({ triggerOrder: "listed" });
    const action = { type: "chooseCards" as const, cards: [game.id("p1", small, "hand")] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(action);
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
    game.act("p1", action);
    const option = { type: "chooseOption" as const, option: 1 };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(option);
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", option)).toEqual(
      applyAction(game.state, "p1", option),
    );
    game.act("p1", option);
    game.settle({ triggerOrder: "listed" });
  });
});

import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const ivern = "unl-051-219",
  guard = "ogn-219-298",
  poro = "ogn-171-298",
  spell = "ogn-095-298",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(player: PlayerId = "p1", cardId = ivern, own: PlayerFixture = {}) {
  const resources = Object.values(runes).flatMap((id) =>
    Array.from({ length: 7 }, () => ({ cardId: id })),
  );
  const fixture: PlayerFixture = {
      hand: [cardId],
      deck: [guard, poro, spell, guard, poro],
      ...own,
      board: [...resources, ...(own.board ?? [{ cardId: guard }])],
    },
    opponent: PlayerFixture = { board: [{ cardId: guard }] },
    game = new RiftboundTestEngine(
      player === "p1" ? { p1: fixture, p2: opponent } : { p1: opponent, p2: fixture },
      ["ogn-297-298", "ogn-297-298"],
    );
  if (player === "p2") game.act("p1", { type: "endTurn" });
  return game;
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    if (game.state.prompt || !game.state.chain.length) return;
    game.pass();
  }
  throw new Error("Unsettled chain");
}
function cast(game: RiftboundTestEngine, id = ivern, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, id, "hand") });
}
function inspect(game: RiftboundTestEngine, id = ivern, player: PlayerId = "p1") {
  cast(game, id, player);
  settle(game);
}

// Printed Ivern behavior, also used to verify Brush's Ivern-tag bonus.
// https://playriftbound.com/en-us/card-gallery/
describe("Ivern, Nurturer's inspection and revealed-animal reflexive", () => {
  for (const player of ["p1", "p2"] as const)
    it.each([ivern, "unl-051a-219"])(
      `${player}'s %s privately inspects three, reveals and draws a unit, recycles the rest, then buffs separately`,
      (id) => {
        const game = setup(player, id),
          original = game.state.players[player].deck,
          selected = game.id(player, poro, "deck"),
          target = game.id(player, guard, "board"),
          opponent = player === "p1" ? "p2" : "p1";
        inspect(game, id, player);
        expect(game.state.prompt).toMatchObject({
          type: "inspectDeck",
          player,
          cards: original.slice(0, 3),
          optional: true,
        });
        expect(projectGame(game.state, opponent).choiceCards).toBeUndefined();
        expect(
          game.attempt(player, { type: "chooseCards", cards: [game.id(player, spell, "deck")] }).ok,
        ).toBe(false);
        const action = { type: "chooseCards" as const, cards: [selected] },
          resumed = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
        game.act(player, action);
        expect(resumed.state).toEqual(game.state);
        settle(game);
        expect(game.state.cards[selected].zone).toBe("hand");
        expect(game.state.players[player].deck).toHaveLength(original.length - 1);
        expect(new Set(game.state.players[player].deck)).toEqual(
          new Set(original.filter((card) => card !== selected)),
        );
        expect(
          projectGame(game.state, opponent).events.filter((event) => event.type === "revealed"),
        ).toEqual([expect.objectContaining({ card: selected, cardId: poro })]);
        expect(game.state.prompt).toMatchObject({ type: "targets", player });
        expect(game.state.cards[target].buff).toBe(0);
        const before = game.state;
        expect(
          game.attempt(player, {
            type: "chooseTargets",
            targets: [[game.id(opponent, guard, "board")]],
          }).ok,
        ).toBe(false);
        expect(game.state).toEqual(before);
        game.act(player, { type: "chooseTargets", targets: [[target]] });
        expect(game.state.cards[target].buff).toBe(0);
        settle(game);
        expect(game.state.cards[target].buff).toBe(1);
        expect(game.state.cards[game.id(opponent, guard, "board")].buff).toBe(0);
      },
    );
  it.each(["ogn-216-298", "ogn-135-298", "ogn-165-298", poro])(
    "revealing the Bird, Cat, Dog, or Poro unit %s creates the buff reflexive",
    (animal) => {
      const game = setup("p1", ivern, { deck: [animal, spell, guard] });
      inspect(game);
      game.act("p1", { type: "chooseCards", cards: [game.id("p1", animal, "deck")] });
      settle(game);
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      const target = game.id("p1", ivern, "board");
      game.act("p1", { type: "chooseTargets", targets: [[target]] });
      settle(game);
      expect(game.state.cards[target].buff).toBe(1);
    },
  );
  it.each([guard, ivern])("revealing %s draws the unit without the animal-only buff", (cardId) => {
    const game = setup("p1", ivern, { deck: [cardId, spell, guard] });
    inspect(game);
    game.act("p1", { type: "chooseCards", cards: [game.id("p1", cardId, "deck")] });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", ivern, "board")].buff).toBe(0);
    expect(
      game.state.players.p1.hand.some((card) => game.state.cards[card].cardId === cardId),
    ).toBe(true);
  });
  it("may decline revealing an available animal, recycling everything without drawing or buffing", () => {
    const game = setup();
    inspect(game);
    game.act("p1", { type: "chooseCards", cards: [] });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(
      game.state.events.filter((event) => event.type === "revealed" || event.type === "draw"),
    ).toEqual([]);
    expect(game.state.players.p1.deck).toHaveLength(5);
  });
  it("inspects an empty deck without burning out or creating a buff reflexive", () => {
    const game = setup("p1", ivern, { deck: [] });
    inspect(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.filter((event) => event.type === "burnout")).toEqual([]);
    expect(game.state.players.p2.points).toBe(0);
  });
  it("retains its inspection and child buff after the source is returned in response", () => {
    const game = setup("p1", ivern, { hand: [ivern, retreat] });
    cast(game);
    const source = game.id("p1", ivern, "board"),
      target = game.id("p1", guard, "board");
    game.energy("p1", 1);
    game.act("p1", { type: "play", card: game.id("p1", retreat, "hand"), targets: [[source]] });
    settle(game);
    expect(game.state.cards[source].zone).toBe("hand");
    expect(game.state.prompt?.type).toBe("inspectDeck");
    game.act("p1", { type: "chooseCards", cards: [game.id("p1", poro, "deck")] });
    settle(game);
    game.act("p1", { type: "chooseTargets", targets: [[target]] });
    settle(game);
    expect(game.state.cards[target].buff).toBe(1);
  });
  it("uses the same inspection and reflexive after holding a battlefield", () => {
    const game = setup("p1", ivern, {
      hand: [],
      board: [{ cardId: ivern, location: "battlefield:0" }],
    });
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    settle(game);
    expect(game.state.players.p1.points).toBe(1);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    const selected = game.id("p1", poro, "deck"),
      target = game.id("p1", ivern, "board");
    game.act("p1", { type: "chooseCards", cards: [selected] });
    settle(game);
    game.act("p1", { type: "chooseTargets", targets: [[target]] });
    settle(game);
    expect(game.state.cards[target].buff).toBe(1);
    expect(game.state.phase).toBe("main");
  });
});

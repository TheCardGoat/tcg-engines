import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  projectGame,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const diana = "unl-079-219",
  unit = "ogn-219-298",
  spell = "ogn-058-298",
  retreat = "ogn-104-298",
  ride = "ogn-173-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(8);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function enter(game: RiftboundTestEngine, cardId = diana) {
  game.playerOne.move([game.id("p1", cardId, "board")], "battlefield:0");
}

function pay(game: RiftboundTestEngine, player: PlayerId = "p1") {
  expect(game.state.prompt).toMatchObject({ type: "targets", player });
  game.asPlayer(player).energy(1);
  game.asPlayer(player).chooseTargets([], { payCost: true });
}
function predict(game: RiftboundTestEngine, cards: string[] = [], player: PlayerId = "p1") {
  game.settle({ triggerOrder: "listed" });
  expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", player });
  game.asPlayer(player).chooseCards(cards);
  game.settle({ triggerOrder: "listed" });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][],
  player: PlayerId = "p1",
  destinations?: ("battlefield:0" | "battlefield:1")[],
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets, destinations });
  game.settle({ triggerOrder: "listed" });
}
describe("Diana, Lunari", () => {
  it("pays one Energy in a noncombat showdown, privately predicts, then publicly reveals and draws a spell", () => {
    const game = setup({ board: [{ cardId: diana }], deck: [spell, unit] }),
      top = game.playerOne.state.deck[0];
    enter(game);
    pay(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.showdown).toMatchObject({ combat: false, focus: "p1" });
    expect(JSON.stringify(projectGame(game.state, "p2"))).not.toContain(`"${top}"`);
    predict(game);
    expect(game.playerOne.state.hand).toContain(top);
    expect(game.state.events.some((e) => e.type === "revealed" && e.card === top)).toBe(true);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
    expect(game.state.showdown?.focus).toBe("p1");
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("can decline without looking at or revealing the top card", () => {
    const game = setup({ board: [{ cardId: diana }], deck: [spell] });
    enter(game);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.playerOne.state.deck).toHaveLength(1);
    expect(game.state.events.some((e) => ["revealed", "lookedAtDeck"].includes(e.type))).toBe(
      false,
    );
  });
  it("does not substitute Power for the Energy payment", () => {
    const game = setup({ board: [{ cardId: diana }] });
    enter(game);
    game.playerOne.power(runes.mind, 1);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    expect(game.state.prompt?.type).toBe("targets");
  });
  it("reveals a unit but leaves it on top without drawing", () => {
    const game = setup({ board: [{ cardId: diana }], deck: [unit, spell] }),
      top = game.playerOne.state.deck[0];
    enter(game);
    pay(game);
    predict(game);
    expect(game.playerOne.state.deck[0]).toBe(top);
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.state.events.some((e) => e.type === "revealed" && e.card === top)).toBe(true);
  });
  it("reveals the new top card after recycling the predicted card", () => {
    const game = setup({ board: [{ cardId: diana }], deck: [unit, spell] }),
      [first, next] = game.playerOne.state.deck;
    enter(game);
    pay(game);
    predict(game, [first]);
    expect(game.playerOne.state.hand).toEqual([next]);
    expect(game.playerOne.state.deck).toEqual([first]);
    expect(game.state.events.some((e) => e.type === "revealed" && e.card === first)).toBe(false);
  });
  it("does not burn out an empty deck", () => {
    const game = setup({ board: [{ cardId: diana }], deck: [] });
    enter(game);
    pay(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerTwo.state.points).toBe(0);
    expect(game.playerOne.state.hand).toHaveLength(0);
  });
  it("triggers for an attacking Diana when combat opens", () => {
    const game = setup(
      { board: [{ cardId: diana }], deck: [spell] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    enter(game);
    pay(game);
    predict(game);
    expect(game.state.showdown?.combat).toBe(true);
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("triggers for the defender on the opponent's turn", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: diana, location: "battlefield:0" }], deck: [spell] },
    );
    enter(game, unit);
    pay(game, "p2");
    predict(game, [], "p2");
    expect(game.playerTwo.state.hand).toHaveLength(1);
    expect(game.state.showdown?.focus).toBe("p1");
  });
  it("gives both controllers their own trigger and deck inspection", () => {
    const game = setup(
      { board: [{ cardId: diana }], deck: [spell] },
      { board: [{ cardId: diana, location: "battlefield:0" }], deck: [spell] },
    );
    enter(game);
    pay(game);
    pay(game, "p2");
    predict(game, [], "p2");
    predict(game);
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.playerTwo.state.hand).toHaveLength(1);
  });
  it.each(["p1:base", "battlefield:1"] as const)(
    "does not trigger a Diana at %s for another location",
    (location) => {
      const game = setup({ board: [{ cardId: diana, location }, { cardId: unit }] });
      enter(game, unit);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.chain).toHaveLength(0);
    },
  );
  it("continues the paid ability after Diana returns to hand in response", () => {
    const game = setup({ board: [{ cardId: diana }], hand: [retreat], deck: [spell] }),
      self = game.id("p1", diana, "board");
    enter(game);
    pay(game);
    cast(game, retreat, [[self]]);
    expect(game.card(self).zone).toBe("hand");
    predict(game);
    expect(game.playerOne.state.hand.map((id) => game.card(id).cardId)).toEqual([diana, spell]);
  });
  it("does not trigger again when an existing showdown becomes combat", () => {
    const game = setup(
      { board: [{ cardId: diana }], deck: [spell, spell] },
      { board: [{ cardId: unit }], hand: [ride] },
    );
    enter(game);
    pay(game);
    predict(game);
    game.pass();
    cast(game, ride, [[game.id("p2", unit, "board")]], "p2", ["battlefield:0"]);
    expect(game.state.showdown?.combat).toBe(true);
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.state.events.filter((e) => e.type === "showdown")).toHaveLength(1);
  });
  it("does not trigger when Diana arrives after the showdown has opened", () => {
    const game = setup({ board: [{ cardId: unit }, { cardId: diana }], hand: [ride] });
    enter(game, unit);
    cast(game, ride, [[game.id("p1", diana, "board")]], "p1", ["battlefield:0"]);
    expect(game.card(game.id("p1", diana, "board")).location).toBe("battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.hand).toHaveLength(0);
  });
  it("can trigger for a second showdown in the same turn", () => {
    const game = setup({ board: [{ cardId: diana }], hand: [ride], deck: [spell, spell] });
    enter(game);
    pay(game);
    predict(game);
    game.pass();
    game.pass();
    cast(game, ride, [[game.id("p1", diana, "board")]], "p1", ["battlefield:1"]);
    pay(game);
    predict(game);
    expect(game.playerOne.state.hand).toHaveLength(2);
  });
  it("offers each Diana an independent payment and draws sequential top cards", () => {
    const game = setup({
      board: [{ cardId: diana }, { cardId: diana }],
      deck: [spell, spell, unit],
    });
    game.playerOne.move(game.ids("p1", diana, "board"), "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    pay(game);
    pay(game);
    predict(game);
    predict(game);
    expect(game.playerOne.state.hand).toHaveLength(2);
    expect(game.playerOne.state.deck).toHaveLength(1);
  });
  it("lets Nocturne replace the Predict look without predicting the replacement top card", () => {
    const nocturne = "ogn-194-298";
    const game = setup({ board: [{ cardId: diana }], deck: [nocturne, spell] });
    const [first, next] = game.playerOne.state.deck;
    enter(game);
    pay(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "inspectReplacement", cards: [first] });
    game.playerOne.inspectReplacement(first, "banish");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("banished");
    expect(game.playerOne.state.hand).toEqual([next]);
    expect(game.state.prompt).toBeUndefined();
  });
  it("applies Hatchling's extra Predict before choosing the card to reveal", () => {
    const game = setup({
      board: [{ cardId: diana }, { cardId: "sfd-018-221" }],
      deck: [unit, spell],
    });
    const [first, next] = game.playerOne.state.deck;
    enter(game);
    pay(game);
    predict(game);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [first] });
    game.playerOne.chooseCards([first]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toEqual([next]);
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual([
      next,
    ]);
  });
  it("uses a stolen Diana's controller rather than its owner", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      {
        board: [{ cardId: diana, owner: "p1", location: "battlefield:0" }],
        deck: [spell],
      },
    );
    enter(game, unit);
    pay(game, "p2");
    predict(game, [], "p2");
    expect(game.playerTwo.state.hand).toHaveLength(1);
    expect(game.playerOne.state.hand).toHaveLength(0);
  });
  it("supports suggested payment and serialized continuation through Predict", () => {
    const game = setup({ board: [{ cardId: diana }], deck: [spell] });
    enter(game);
    game.playerOne.energy(1);
    const action = game.playerOne.findSuggestedAction(
      (a) => a.type === "chooseTargets" && a.payCost !== false,
    );
    expect(action).toBeDefined();
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action!).ok).toBe(true);
    game.act("p1", action!);
    game.settle({ triggerOrder: "listed" });
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
      type: "chooseCards",
      cards: [],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state.players.p1.hand).toHaveLength(1);
  });
});

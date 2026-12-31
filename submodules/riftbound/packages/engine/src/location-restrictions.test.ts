import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const rockfall = "sfd-216-221",
  grim = "sfd-015-221",
  rengar = "sfd-025-221",
  reckoner = "sfd-014-221";
const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  help = "sfd-111-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-280-298"],
) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1", discount = 0) {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(Math.max(0, cost.energy - discount));
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, id, targets, player);
  game.settle({ triggerOrder: "listed" });
}
function close(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed" });
  for (let i = 0; i < 20 && game.state.showdown; i++) {
    expect(game.state.prompt).toBeUndefined();
    game.pass();
    game.settle({ triggerOrder: "listed" });
  }
  expect(game.state.showdown).toBeUndefined();
}
function conquer(game: RiftboundTestEngine, id: string) {
  game.playerOne.move([id], "battlefield:0");
  close(game);
}
function selected(game: RiftboundTestEngine, id: string) {
  expect(game.state.prompt?.type).toBe("selectCards");
  game.playerOne.chooseCards([id]);
  game.settle({ triggerOrder: "listed" });
  expect(game.state.prompt?.type).toBe("finalizePlay");
}
describe("Rockfall Path", () => {
  it("forbids units even at a controlled battlefield, without spending resources on rejected plays", () => {
    const game = setup(
      { hand: [unit], board: [{ cardId: small, location: "battlefield:0" }] },
      {},
      [rockfall, "ogn-280-298"],
    );
    const card = game.id("p1", unit, "hand");
    fund(game, unit);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
    expect(game.state).toEqual(before);
    expect(
      [...suggestedActions(game.state, "p1")].filter(
        (action) => action.type === "play" && action.card === card,
      ),
    ).not.toContainEqual(expect.objectContaining({ location: "battlefield:0" }));
    game.playerOne.play(card);
    expect(game.card(card).location).toBe("p1:base");
  });
  it("allows moving units there and conquering it", () => {
    const game = setup({ board: [{ cardId: unit }] }, {}, [rockfall, "ogn-280-298"]);
    const card = game.id("p1", unit);
    conquer(game, card);
    expect(game.card(card).location).toBe("battlefield:0");
    expect(game.playerOne.state.points).toBe(1);
  });
  it("allows hiding a unit but prevents its later play", () => {
    const game = setup(
      { hand: ["ogn-135-298"], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      [rockfall, "ogn-280-298"],
    );
    const card = game.id("p1", "ogn-135-298");
    game.playerOne.power(runes.body);
    game.playerOne.hide(card, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.playerOne.expectFailure({ type: "play", card });
    expect(game.card(card).zone).toBe("hidden");
  });
  it("applies to Here to Help's mandatory location without a base fallback", () => {
    const game = setup(
      { hand: [help, unit], board: [{ cardId: small, location: "battlefield:0" }] },
      {},
      [rockfall, "ogn-280-298"],
    );
    cast(game, help);
    const card = game.id("p1", unit, "hand");
    selected(game, card);
    fund(game, unit, "p1", 3);
    for (const location of ["p1:base", "battlefield:0"] as const)
      game.playerOne.expectFailure({ type: "play", card, location });
    game.playerOne.cancelPlay();
    expect(game.card(card).zone).toBe("hand");
  });
  it("omits the battlefield from token placement choices", () => {
    const game = setup(
      { hand: ["ogn-094-298"], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      [rockfall, "ogn-280-298"],
    );
    cast(game, "ogn-094-298");
    expect(game.state.prompt).toMatchObject({ type: "token", locations: ["p1:base"] });
    game.playerOne.expectFailure({ type: "chooseLocation", location: "battlefield:0" });
    game.playerOne.chooseLocation("p1:base");
    expect(game.card(game.id("p1", "ogn-274-298")).location).toBe("p1:base");
  });
  it("negates a hidden spell's required token play instead of moving it to base", () => {
    const game = setup(
      { hand: ["ogn-094-298"], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      [rockfall, "ogn-280-298"],
    );
    const spell = game.id("p1", "ogn-094-298");
    game.playerOne.power(runes.body);
    game.playerOne.hide(spell, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.playerOne.play(spell);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p1", "ogn-274-298")).toEqual([]);
    expect(game.card(spell).zone).toBe("trash");
  });
  it("negates a move trigger's token play while preserving the completed move", () => {
    const game = setup({ board: [{ cardId: "ogn-222-298" }] }, {}, [rockfall, "ogn-280-298"]);
    const card = game.id("p1", "ogn-222-298");
    conquer(game, card);
    expect(game.card(card).location).toBe("battlefield:0");
    expect(game.ids("p1", "ogn-271-298")).toEqual([]);
    expect(game.playerOne.state.points).toBe(1);
  });
  it("overrides Rengar's permission to enter the battlefield being attacked", () => {
    const game = setup(
      { hand: [rengar], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
      [rockfall, "ogn-280-298"],
    );
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    fund(game, rengar);
    const card = game.id("p1", rengar);
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
    game.playerOne.play(card);
    expect(game.card(card).location).toBe("p1:base");
  });
});
describe("Perched Grimwyrm", () => {
  it("cannot be played to base or to a battlefield merely controlled from an earlier turn", () => {
    const game = setup({ hand: [grim], board: [{ cardId: unit, location: "battlefield:0" }] });
    fund(game, grim);
    const card = game.id("p1", grim);
    for (const location of ["p1:base", "battlefield:0", "battlefield:1"] as const)
      game.playerOne.expectFailure({ type: "play", card, location });
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.playerOne.state.scored).toContain("battlefield:0");
    expect(game.playerOne.state.conqueredThisTurn).toEqual([]);
    fund(game, grim);
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
  });
  it("plays only to the battlefield conquered this turn and serializes the public history", () => {
    const game = setup({
      hand: [grim],
      board: [{ cardId: unit }, { cardId: small, location: "battlefield:1" }],
    });
    conquer(game, game.id("p1", unit));
    fund(game, grim);
    const card = game.id("p1", grim);
    expect(projectGame(game.state, "p2").players.p1.conqueredThisTurn).toEqual(["battlefield:0"]);
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:1" });
    const action = { type: "play" as const, card, location: "battlefield:0" as const };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const replay = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(replay.ok).toBe(true);
    game.act("p1", action);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
  it("counts a conquest whose final point is replaced with a draw", () => {
    const game = setup({ points: 7, hand: [grim], board: [{ cardId: unit }] });
    conquer(game, game.id("p1", unit));
    expect(game.playerOne.state.points).toBe(7);
    expect(game.playerOne.state.hand).toHaveLength(2);
    fund(game, grim);
    game.playerOne.play(game.id("p1", grim), { location: "battlefield:0" });
    expect(game.state.winner).toBeUndefined();
  });
  it("expires conquest history at the next turn, independently of retained control", () => {
    const game = setup({ hand: [grim], board: [{ cardId: unit }] });
    conquer(game, game.id("p1", unit));
    game.playerOne.endTurn();
    expect(game.playerOne.state.conqueredThisTurn).toEqual([]);
    game.playerTwo.endTurn();
    fund(game, grim);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", grim),
      location: "battlefield:0",
    });
  });
  it.each([false, true])(
    "still enforces its restriction through Here to Help (conquered: %s)",
    (conquered) => {
      const game = setup({
        hand: [grim, help],
        board: [{ cardId: unit, location: conquered ? "p1:base" : "battlefield:0" }],
      });
      if (conquered) conquer(game, game.id("p1", unit));
      cast(game, help);
      const card = game.id("p1", grim);
      selected(game, card);
      fund(game, grim, "p1", 3);
      game.playerOne.expectFailure({ type: "play", card, location: "p1:base" });
      if (conquered) {
        game.playerOne.play(card, { location: "battlefield:0" });
        expect(game.card(card).zone).toBe("board");
      } else {
        game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
        game.playerOne.cancelPlay();
        expect(game.card(card).zone).toBe("hand");
      }
    },
  );
  it("cannot satisfy Warden and its own restriction, even through a pending play", () => {
    const game = setup(
      { hand: [grim, help], board: [{ cardId: unit }] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
    );
    conquer(game, game.id("p1", unit));
    cast(game, help);
    const card = game.id("p1", grim);
    selected(game, card);
    fund(game, grim, "p1", 3);
    for (const location of ["p1:base", "battlefield:0"] as const)
      game.playerOne.expectFailure({ type: "play", card, location });
    game.playerOne.cancelPlay();
  });
});
describe("Rengar, Pouncing", () => {
  it("joins an attack with Reaction timing, enters exhausted, and contributes Assault 2", () => {
    const game = setup(
      { hand: [rengar, "ogn-058-298"], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", unit);
    game.playerOne.move([attacker], "battlefield:0");
    start(game, "ogn-058-298", [[attacker]]);
    fund(game, rengar);
    const card = game.id("p1", rengar);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card, location: "battlefield:0" }),
    );
    game.playerOne.play(card, { location: "battlefield:0" });
    expect(game.card(card)).toMatchObject({ ready: false, location: "battlefield:0" });
    expect(game.might(card)).toBe(5);
    game.settle({ triggerOrder: "listed" });
  });
  it("does not treat a noncombat showdown as an attack", () => {
    const game = setup({ hand: [rengar], board: [{ cardId: unit }] });
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    expect(game.state.showdown?.combat).toBe(false);
    fund(game, rengar);
    const card = game.id("p1", rengar);
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
    game.playerOne.play(card);
    expect(game.might(card)).toBe(3);
  });
  it("can react as the defender to its controlled battlefield without gaining Assault", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { hand: [rengar], board: [{ cardId: big, location: "battlefield:0" }] },
    );
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    game.pass();
    fund(game, rengar, "p2");
    const card = game.id("p2", rengar);
    game.playerTwo.play(card, { location: "battlefield:0" });
    expect(game.might(card)).toBe(3);
  });
  it("cannot bypass Warden during an attack", () => {
    const game = setup(
      { hand: [rengar], board: [{ cardId: unit }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: "ogn-070-298", location: "battlefield:1" },
        ],
      },
    );
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    fund(game, rengar);
    const card = game.id("p1", rengar);
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
    game.playerOne.play(card);
  });
});
describe("Minotaur Reckoner", () => {
  it("prevents standard movement to base for both players without exhausting the unit", () => {
    const game = setup(
      { board: [{ cardId: reckoner }, { cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    const a = game.id("p1", unit),
      b = game.id("p2", big);
    game.playerOne.expectFailure({ type: "move", cards: [a], destination: "p1:base" });
    expect(game.card(a).ready).toBe(true);
    expect([...suggestedActions(game.state, "p1")]).not.toContainEqual({
      type: "move",
      cards: [a],
      destination: "p1:base",
    });
    game.playerOne.endTurn();
    game.playerTwo.expectFailure({ type: "move", cards: [b], destination: "p2:base" });
    expect(game.card(b).ready).toBe(true);
  });
  it("allows choosing a prohibited spell move but negates only movement on resolution", () => {
    const game = setup({
      hand: ["ogn-173-298"],
      board: [{ cardId: reckoner }, { cardId: unit, location: "battlefield:0", ready: false }],
    });
    const target = game.id("p1", unit);
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[target]],
      destinations: ["p1:base"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({ location: "battlefield:0", ready: true });
    expect(game.state.events.filter((event) => event.type === "moved")).toEqual([]);
  });
  it("rechecks its live presence after a response returns it to hand", () => {
    const game = setup({
      hand: ["ogs-011-024", "ogn-104-298"],
      board: [{ cardId: reckoner }, { cardId: unit, location: "battlefield:0" }],
    });
    const target = game.id("p1", unit),
      source = game.id("p1", reckoner);
    start(game, "ogs-011-024", [[target]]);
    cast(game, "ogn-104-298", [[source]]);
    expect(game.card(target).location).toBe("p1:base");
    expect(
      game.state.events.filter((event) => event.type === "moved" && event.card === target),
    ).toHaveLength(1);
  });
  it("does not prohibit a control effect's recall", () => {
    const game = setup(
      { hand: ["ogn-203-298"], board: [{ cardId: reckoner }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit);
    cast(game, "ogn-203-298", [[target]]);
    expect(game.card(target)).toMatchObject({ controller: "p1", location: "p1:base" });
    expect(
      game.state.events.filter((event) => event.type === "recalled" && event.card === target),
    ).toHaveLength(1);
    expect(game.state.events.filter((event) => event.type === "moved")).toEqual([]);
  });
  it("does not prohibit combat's recall of surviving attackers", () => {
    const game = setup(
      { hand: ["ogn-050-298", "ogn-050-298"], board: [{ cardId: reckoner }, { cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const a = game.id("p1", unit),
      b = game.id("p2", big);
    cast(game, "ogn-050-298", [[a]]);
    cast(game, "ogn-050-298", [[b]]);
    game.playerOne.move([a], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([b]);
    game.playerTwo.assignDamage([a]);
    expect(game.card(a)).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.card(b).zone).toBe("board");
    expect(game.card(a).movesThisTurn).toBe(1);
  });
});

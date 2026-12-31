import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const hall = "unl-205-219",
  lab = "unl-209-219",
  valley = "unl-218-219",
  unit = "ogn-219-298",
  recruit = "ogn-271-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(field: string, p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function choose(
  game: RiftboundTestEngine,
  targets: string[][] = [],
  payCost = true,
  costs?: string[][],
) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost, costs });
  game.settle({ triggerOrder: "listed" });
}
function strength(game: RiftboundTestEngine, id: string) {
  return game.might(id);
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}

describe("Abandoned Hall", () => {
  it("grants temporary Might to a friendly unit here after its controller's spell resolves", () => {
    const game = setup(hall, {
      hand: [discipline],
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: "ogn-044-298" }],
    });
    const target = game.id("p1", unit, "board"),
      elsewhere = game.id("p1", "ogn-044-298", "board");
    cast(game, discipline, [[elsewhere]]);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[elsewhere]] });
    choose(game, [[target]]);
    expect(strength(game, target)).toBe(5);
    expect(game.card(target).buff).toBe(0);
    end(game);
    expect(strength(game, target)).toBe(4);
  });
  it("the casting player controls its choices while an opponent controls the battlefield", () => {
    const game = setup(
      hall,
      { hand: [discipline], board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const own = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    game.playerOne.move([own], "battlefield:0");
    cast(game, discipline, [[own]]);
    expect(game.state.battlefields[0].controller).toBe("p2");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.playerTwo.expectFailure({ type: "chooseTargets", targets: [[enemy]] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[enemy]] });
    const action = { type: "chooseTargets" as const, targets: [[own]] };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    expect(
      game.playerOne.hasSuggestedAction(
        (a) => a.type === "chooseTargets" && a.targets[0]?.includes(own),
      ),
    ).toBe(true);
    choose(game, [[own]]);
    expect(strength(game, own)).toBe(7);
    expect(strength(game, enemy)).toBe(4);
  });
  it("does not trigger for a countered spell", () => {
    const game = setup(
      hall,
      { hand: [discipline], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: ["ogn-064-298"] },
    );
    fund(game, discipline);
    game.playerOne.play(game.id("p1", discipline, "hand"), {
      targets: [[game.id("p1", unit, "board")]],
    });
    cast(game, "ogn-064-298", [[game.id("p1", discipline, "chain")]], "p2");
    expect(game.state.prompt).toBeUndefined();
    expect(strength(game, game.id("p1", unit, "board"))).toBe(4);
  });
  it("allows declining the trigger", () => {
    const game = setup(hall, {
      hand: [discipline],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const target = game.id("p1", unit, "board");
    cast(game, discipline, [[target]]);
    choose(game, [], false);
    expect(strength(game, target)).toBe(6);
  });
  it("revalidates the chosen unit if it leaves before resolution", () => {
    const game = setup(hall, {
      hand: [discipline, retreat],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const target = game.id("p1", unit, "board");
    cast(game, discipline, [[target]]);
    game.playerOne.chooseTargets([[target]]);
    cast(game, retreat, [[target]]);
    expect(game.card(target)).toMatchObject({ zone: "hand", modifiers: [] });
    expect(game.state.prompt).toBeUndefined();
  });
});

describe("Valley of Idols", () => {
  it("pays Energy during finalization and buffs the newly played unit", () => {
    const game = setup(valley, {
      hand: [unit],
      board: [{ cardId: "ogn-044-298", location: "battlefield:0" }],
    });
    const target = game.id("p1", unit, "hand");
    fund(game, unit);
    game.playerOne.play(target, { location: "battlefield:0" });
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    game.playerOne.energy(1);
    game.playerOne.chooseTargets([], { payCost: true });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(target).buff).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).buff).toBe(1);
  });
  for (const location of ["p1:base", "battlefield:1"] as const)
    it(`ignores a unit played to ${location}`, () => {
      const game = setup(valley, {
        hand: [unit],
        board: [
          { cardId: "ogn-044-298", location: "battlefield:0" },
          { cardId: "ogn-044-298", location: "battlefield:1" },
        ],
      });
      fund(game, unit);
      game.playerOne.play(game.id("p1", unit, "hand"), { location });
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt).toBeUndefined();
    });
  it("lets the opponent pay for a Bird played by Walking Roost without targeting or Deflect costs", () => {
    const game = setup(
      valley,
      { hand: ["unl-130-219"] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    cast(game, "unl-130-219");
    game.playerTwo.chooseLocation("battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    game.playerTwo.energy(1);
    choose(game);
    expect(game.card(game.id("p2", "unl-t02", "board")).buff).toBe(1);
    expect(game.state.events.filter((e) => e.type === "targeted")).toEqual([]);
  });
  it("can decline a payment and does not refund it when the subject leaves", () => {
    const game = setup(valley, {
      hand: [unit, unit, retreat],
      board: [{ cardId: "ogn-044-298", location: "battlefield:0" }],
    });
    const [first, second] = game.ids("p1", unit, "hand");
    fund(game, unit);
    game.playerOne.play(first, { location: "battlefield:0" });
    choose(game, [], false);
    expect(game.card(first).buff).toBe(0);
    fund(game, unit);
    game.playerOne.play(second, { location: "battlefield:0" });
    game.playerOne.energy(1);
    game.playerOne.chooseTargets([], { payCost: true });
    cast(game, retreat, [[second]]);
    expect(game.card(second)).toMatchObject({ zone: "hand", buff: 0 });
    expect(game.playerOne.state.energy).toBe(0);
  });
});

describe("Dusk Rose Lab", () => {
  it("kills its controller's unit before holding and draws one in addition to the normal draw", () => {
    const game = setup(lab, {}, { board: [{ cardId: unit, location: "battlefield:0" }] });
    const target = game.id("p2", unit, "board");
    end(game);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    game.playerTwo.chooseTargets([], { costs: [[target]], payCost: true });
    expect(game.card(target).zone).toBe("trash");
    expect(game.playerTwo.state.cardsDrawnThisTurn ?? 0).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.cardsDrawnThisTurn).toBe(2);
    expect(game.playerTwo.state.points).toBe(0);
    expect(game.state.phase).toBe("main");
  });
  it("restricts the kill cost to friendly units at this battlefield", () => {
    const game = setup(
      lab,
      { board: [{ cardId: unit }] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: "ogn-044-298" },
          { cardId: "ogn-032-298" },
        ],
      },
    );
    const target = game.id("p2", unit, "board");
    end(game);
    for (const id of [
      game.id("p1", unit, "board"),
      game.id("p2", "ogn-044-298", "board"),
      game.id("p2", "ogn-032-298", "board"),
    ])
      game.playerTwo.expectFailure({
        type: "chooseTargets",
        targets: [],
        costs: [[id]],
        payCost: true,
      });
    expect(
      game.playerTwo.hasSuggestedAction(
        (a) => a.type === "chooseTargets" && a.costs?.[0]?.includes(target),
      ),
    ).toBe(true);
    choose(game, [], true, [[target]]);
    expect(game.playerTwo.state.cardsDrawnThisTurn).toBe(2);
  });
  it("can decline without killing a unit and then score normally", () => {
    const game = setup(lab, {}, { board: [{ cardId: unit, location: "battlefield:0" }] });
    end(game);
    choose(game, [], false);
    expect(game.playerTwo.state.points).toBe(1);
    expect(game.playerTwo.state.cardsDrawnThisTurn).toBe(1);
  });
  it("does not trigger during the opposing turn or while uncontrolled", () => {
    for (const occupied of [false, true]) {
      const game = setup(lab, {
        board: occupied ? [{ cardId: unit, location: "battlefield:0" }] : [],
      });
      end(game);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.phase).toBe("main");
      expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
    }
  });
  it("a replacement of its kill still pays the cost, recalls the unit, and permits the draw", () => {
    const game = setup(
      lab,
      {},
      { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: "ogn-077-298" }] },
    );
    const target = game.id("p2", unit, "board"),
      hourglass = game.id("p2", "ogn-077-298", "board");
    end(game);
    choose(game, [], true, [[target]]);
    expect(game.card(target)).toMatchObject({ zone: "board", location: "p2:base" });
    expect(game.card(hourglass).zone).toBe("trash");
    expect(game.playerTwo.state.cardsDrawnThisTurn).toBe(2);
    expect(game.playerTwo.state.points).toBe(0);
  });
  it("can sacrifice a token and still hold if another friendly unit remains", () => {
    const game = setup(
      lab,
      {},
      {
        board: [
          { cardId: recruit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const target = game.id("p2", recruit, "board");
    end(game);
    choose(game, [], true, [[target]]);
    expect(game.card(target).zone).toBe("removed");
    expect(game.playerTwo.state.points).toBe(1);
    expect(game.playerTwo.state.cardsDrawnThisTurn).toBe(2);
  });
});

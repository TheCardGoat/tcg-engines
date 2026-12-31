import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const back = "unl-042-219",
  archer = "unl-065-219",
  crossed = "unl-128-219",
  dread = "unl-134-219",
  shadow = "unl-194-219",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298",
  portal = "sfd-078-221";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, cardId, targets, player);
  game.settle({ triggerOrder: "listed" });
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  game.settle({ triggerOrder: "listed" });
}
function repeat(game: RiftboundTestEngine) {
  game.playerOne.power(runes.mind, 1);
  game.playerOne.activate(game.id("p1", portal, "board"), 0);
  game.settle({ triggerOrder: "listed" });
}
function strength(game: RiftboundTestEngine, id: string) {
  return game.might(id);
}

describe("Back Off's original hand play", () => {
  it("stuns any unit and draws one when played from hand", () => {
    const game = setup({ hand: [back] }, { board: [{ cardId: unit }] });
    const target = game.id("p2", unit, "board");
    cast(game, back, [[target]]);
    expect(game.card(target).stunned).toBe(true);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
  it("a hidden play is free, local, and does not draw", () => {
    const game = setup(
      { hand: [back], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: big }] },
    );
    const spell = game.id("p1", back, "hand");
    game.playerOne.power(runes.calm, 1);
    game.playerOne.hide(spell, "battlefield:0");
    end(game);
    end(game);
    const drawn = game.playerOne.state.cardsDrawnThisTurn;
    game.playerOne.expectFailure({
      type: "play",
      card: spell,
      targets: [[game.id("p2", big, "board")]],
    });
    const target = game.id("p1", unit, "board");
    game.playerOne.play(spell, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).stunned).toBe(true);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(drawn);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("still draws if the chosen unit leaves in response", () => {
    const game = setup({ hand: [back] }, { hand: [retreat], board: [{ cardId: unit }] });
    const target = game.id("p2", unit, "board");
    start(game, back, [[target]]);
    cast(game, retreat, [[target]], "p2");
    expect(game.card(target).zone).toBe("hand");
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
  it("a stolen spell retains its hand-play draw for the new controller", () => {
    const game = setup({ hand: [back] }, { hand: ["ogn-080-298"], board: [{ cardId: unit }] });
    const target = game.id("p2", unit, "board");
    start(game, back, [[target]]);
    const spell = game.id("p1", back, "chain");
    cast(game, "ogn-080-298", [[spell]], "p2");
    expect(game.state.prompt?.type).toBe("spellChoices");
    game.playerTwo.keepChoices();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
    expect(game.playerTwo.state.cardsDrawnThisTurn).toBe(1);
    expect(game.card(target).stunned).toBe(true);
  });
  it("Repeat draws once per execution and survives serialization", () => {
    const game = setup({ hand: [back], board: [{ cardId: portal }, { cardId: unit }] });
    repeat(game);
    game.playerOne.energy(6);
    const target = game.id("p1", unit, "board"),
      action = {
        type: "play" as const,
        card: game.id("p1", back, "hand"),
        repeat: [0],
        targets: [[target], [target]],
      };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(2);
  });
  it("a play from trash through Ahri does not become a hand play", () => {
    const game = setup({ points: 3, trash: [back], board: [{ cardId: "ogn-112-298" }] });
    const source = game.id("p1", "ogn-112-298", "board"),
      spell = game.id("p1", back, "trash");
    game.playerOne.move([source], "battlefield:0");
    game.pass();
    game.pass();
    choose(game, [[spell]]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.play(spell, { targets: [[source]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).stunned).toBe(true);
    expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
  });
  it("Ava's pending free play from hand retains the draw and unrestricted targets", () => {
    const game = setup(
      { hand: [back], board: [{ cardId: "ogn-107-298" }] },
      { board: [{ cardId: big, location: "battlefield:0" }, { cardId: unit }] },
    );
    game.playerOne.power(runes.mind, 1);
    game.playerOne.move([game.id("p1", "ogn-107-298", "board")], "battlefield:0");
    choose(game);
    expect(game.state.prompt?.type).toBe("selectCards");
    const spell = game.id("p1", back, "hand");
    game.playerOne.chooseCards([spell]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    const target = game.id("p2", unit, "board");
    const action = game.playerOne.findSuggestedAction(
      (a) => a.type === "play" && a.card === spell && a.targets?.[0]?.includes(target),
    );
    expect(action).toBeDefined();
    game.playerOne.play(spell, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).stunned).toBe(true);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
});

describe("Icevale Archer", () => {
  for (const own of [false, true])
    it(`may pay one Energy to reduce a ${own ? "friendly" : "enemy"} unit here`, () => {
      const game = setup(
        { board: [{ cardId: archer }] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      );
      game.playerOne.energy(1);
      const source = game.id("p1", archer, "board"),
        target = own ? source : game.id("p2", unit, "board");
      game.playerOne.move([source], "battlefield:0");
      choose(game, [[target]]);
      expect(strength(game, target)).toBe(own ? 1 : 3);
      expect(game.playerOne.state.energy).toBe(0);
    });
  it("may decline and cannot choose a unit elsewhere", () => {
    const game = setup(
      { board: [{ cardId: archer }] },
      { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: big }] },
    );
    game.playerOne.energy(1);
    game.playerOne.move([game.id("p1", archer, "board")], "battlefield:0");
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", big, "board")]],
    });
    choose(game, [], false);
    expect(game.playerOne.state.energy).toBe(1);
  });
  it("loses the here restriction when its source leaves in response", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: archer }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.energy(1);
    const source = game.id("p1", archer, "board"),
      target = game.id("p2", unit, "board");
    game.playerOne.move([source], "battlefield:0");
    game.playerOne.chooseTargets([[target]]);
    cast(game, retreat, [[source]]);
    expect(strength(game, target)).toBe(4);
  });
});

describe("Star-Crossed", () => {
  it("returns both units to their owners' hands, including a foreign-controlled unit", () => {
    const game = setup(
      { hand: [crossed], board: [{ cardId: unit }] },
      { board: [{ cardId: big, owner: "p1" }] },
    );
    const own = game.id("p1", unit, "board"),
      enemy = game.id("p2", big, "board");
    cast(game, crossed, [[own], [enemy]]);
    expect(game.playerOne.state.hand).toEqual(expect.arrayContaining([own, enemy]));
    expect(game.playerTwo.state.hand).not.toContain(enemy);
  });
  it("requires both a friendly and an enemy target", () => {
    const game = setup(
      { hand: [crossed], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    game.playerOne.energy(3);
    game.playerOne.power(runes.chaos, 1);
    const spell = game.id("p1", crossed, "hand"),
      own = game.id("p1", unit, "board");
    for (const targets of [[[own]], [[own], []], [[own], [own]]])
      game.playerOne.expectFailure({ type: "play", card: spell, targets });
  });
  it("still returns the remaining legal target when the friendly unit leaves first", () => {
    const game = setup(
      { hand: [crossed, retreat], board: [{ cardId: unit }] },
      { board: [{ cardId: big }] },
    );
    const own = game.id("p1", unit, "board"),
      enemy = game.id("p2", big, "board");
    start(game, crossed, [[own], [enemy]]);
    cast(game, retreat, [[own]]);
    expect(game.card(enemy).zone).toBe("hand");
  });
  it("Repeat offsets both target groups independently", () => {
    const game = setup(
      { hand: [crossed], board: [{ cardId: portal }, { cardId: unit }, { cardId: unit }] },
      { board: [{ cardId: big }, { cardId: big }] },
    );
    repeat(game);
    game.playerOne.energy(6);
    game.playerOne.power(runes.chaos, 2);
    const own = game.ids("p1", unit, "board"),
      enemy = game.ids("p2", big, "board");
    game.playerOne.play(game.id("p1", crossed, "hand"), {
      repeat: [0],
      targets: [[own[0]], [enemy[0]], [own[1]], [enemy[1]]],
    });
    game.settle({ triggerOrder: "listed" });
    expect([...own, ...enemy].every((id) => game.card(id).zone === "hand")).toBe(true);
  });
});

describe("Existential Dread", () => {
  function attacking(stunned = false, two = false) {
    const game = setup(
      { hand: [dread], board: [{ cardId: big, location: "battlefield:0" }] },
      {
        hand: ["ogn-050-298", retreat],
        board: [{ cardId: unit }, ...(two ? [{ cardId: unit }] : [])],
      },
    );
    end(game);
    const targets = game.ids("p2", unit, "board");
    if (stunned) cast(game, "ogn-050-298", [[targets[0]]], "p2");
    game.playerTwo.move(targets, "battlefield:0");
    game.pass();
    return { game, targets };
  }
  for (const stunned of [false, true])
    it(`${stunned ? "returns an already stunned" : "stuns an unstunned"} attacking enemy`, () => {
      const { game, targets } = attacking(stunned);
      cast(game, dread, [[targets[0]]]);
      expect(game.card(targets[0]).zone).toBe(stunned ? "hand" : "board");
      if (!stunned) expect(game.card(targets[0]).stunned).toBe(true);
    });
  it("Repeat can stun and then return the same attacker", () => {
    const { game, targets } = attacking();
    game.playerOne.energy(3);
    game.playerOne.power(runes.chaos, 1);
    game.playerOne.play(game.id("p1", dread, "hand"), {
      repeat: [0],
      targets: [[targets[0]], [targets[0]]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(targets[0]).zone).toBe("hand");
  });
  it("Repeat can choose independent attackers", () => {
    const { game, targets } = attacking(false, true);
    game.playerOne.energy(3);
    game.playerOne.power(runes.chaos, 1);
    game.playerOne.play(game.id("p1", dread, "hand"), {
      repeat: [0],
      targets: targets.map((id) => [id]),
    });
    game.settle({ triggerOrder: "listed" });
    expect(targets.every((id) => game.card(id).stunned && game.card(id).zone === "board")).toBe(
      true,
    );
  });
  it("cannot choose a defender or a unit outside combat", () => {
    const game = setup(
      { hand: [dread], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }, { cardId: unit }] },
    );
    game.playerOne.energy(1);
    game.playerOne.power(runes.chaos, 1);
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    for (const target of [game.id("p2", big, "board"), game.id("p2", unit, "board")])
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", dread, "hand"),
        targets: [[target]],
      });
  });
});

describe("Shadow", () => {
  for (const field of [false, true])
    it(`enters ${field ? "ready at a controlled battlefield" : "exhausted in base"}`, () => {
      const game = setup({ hand: [shadow], board: [{ cardId: unit, location: "battlefield:0" }] });
      game.playerOne.energy(3);
      const card = game.id("p1", shadow, "hand");
      game.playerOne.play(card, { location: field ? "battlefield:0" : "p1:base" });
      expect(game.card(card).ready).toBe(field);
    });
  it("exhausts and pays any-domain Power to stun an enemy attacking here", () => {
    const game = setup(
      { board: [{ cardId: shadow, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    end(game);
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:0");
    game.pass();
    game.playerOne.energy(1);
    game.playerOne.power(runes.fury, 1);
    const source = game.id("p1", shadow, "board"),
      target = game.id("p2", unit, "board");
    game.playerOne.activate(source, 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).ready).toBe(false);
    expect(game.card(target).stunned).toBe(true);
    game.playerOne.expectFailure({
      type: "activate",
      card: source,
      ability: 0,
      targets: [[target]],
    });
  });
  it("cannot choose an attacker at another battlefield", () => {
    const game = setup(
      {
        board: [
          { cardId: shadow, location: "battlefield:1" },
          { cardId: big, location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: unit }] },
    );
    end(game);
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:0");
    game.pass();
    game.playerOne.energy(1);
    game.playerOne.power(runes.fury, 1);
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", shadow, "board"),
      ability: 0,
      targets: [[game.id("p2", unit, "board")]],
    });
  });
});

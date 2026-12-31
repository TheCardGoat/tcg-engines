import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const kingpin = "unl-001-219",
  clash = "unl-110-219",
  angler = "unl-132-219",
  dignitary = "unl-152-219",
  dredger = "unl-153-219",
  ripper = "unl-185-219",
  bird = "unl-t02",
  gold = "unl-t05",
  chaos = "ogn-166-298",
  body = "ogn-126-298",
  order = "ogn-214-298",
  small = "ogn-044-298",
  big = "ogn-219-298",
  kill = "ogn-229-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...Array.from({ length: 6 }, () => ({ cardId: body })),
          ...Array.from({ length: 4 }, () => ({ cardId: order })),
          { cardId: chaos },
          ...(p1.board ?? []),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
  game.playerOne.energy(10);
  game.playerOne.power(body, 2);
  game.playerOne.power(order, 2);
  game.playerOne.power(chaos);
  return game;
}

function destroy(game: RiftboundTestEngine, card: string) {
  game.playerOne.play(game.id("p1", kill, "hand"), { targets: [[card]] });
  game.settle({ triggerOrder: "listed" });
}
describe("Unleashed foundational cards", () => {
  it("Arena Kingpin enters ready and can immediately use its exhaust ability", () => {
    const game = setup({ hand: [kingpin], board: [{ cardId: big }] });
    const id = game.id("p1", kingpin),
      target = game.id("p1", big);
    game.playerOne.play(id);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).ready).toBe(true);
    game.playerOne.activate(id, 0, { targets: [[target]] });
    expect(game.card(id).ready).toBe(false);
    expect(game.might(target)).toBe(4);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(7);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(4);
  });
  it("Kingpin may choose itself or an enemy, but cannot activate twice while exhausted", () => {
    for (const chooseEnemy of [false, true]) {
      const game = setup({ board: [{ cardId: kingpin }] }, { board: [{ cardId: big }] });
      const id = game.id("p1", kingpin),
        target = chooseEnemy ? game.id("p2", big) : id;
      game.playerOne.activate(id, 0, { targets: [[target]] });
      game.settle({ triggerOrder: "listed" });
      expect(game.might(target)).toBe(chooseEnemy ? 7 : 6);
      game.playerOne.expectFailure({ type: "activate", card: id, ability: 0, targets: [[target]] });
    }
  });
  it("a finalized Kingpin ability survives the source returning to hand", () => {
    const game = setup({ hand: [retreat], board: [{ cardId: kingpin }, { cardId: big }] });
    const id = game.id("p1", kingpin),
      target = game.id("p1", big);
    game.playerOne.activate(id, 0, { targets: [[target]] });
    game.playerOne.play(game.id("p1", retreat), { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    expect(game.might(target)).toBe(7);
  });
  it("Clash of Giants deals both units' current Might and can kill both", () => {
    const game = setup({ hand: [clash], board: [{ cardId: big }] }, { board: [{ cardId: big }] });
    const first = game.id("p1", big),
      second = game.id("p2", big);
    game.playerOne.play(game.id("p1", clash), { targets: [[first], [second]] });
    game.settle({ triggerOrder: "listed" });
    expect([game.card(first).zone, game.card(second).zone]).toEqual(["trash", "trash"]);
  });
  for (const player of ["p1", "p2"] as const)
    it(`Clash can choose two ${player === "p1" ? "friendly" : "enemy"} units across locations`, () => {
      const fixture = {
        board: [{ cardId: big }, { cardId: small, location: "battlefield:0" as const }],
      };
      const game = setup(
        { hand: [clash], ...(player === "p1" ? fixture : {}) },
        player === "p2" ? fixture : {},
      );
      const first = game.id(player, big),
        second = game.id(player, small);
      game.playerOne.play(game.id("p1", clash), { targets: [[first], [second]] });
      game.settle({ triggerOrder: "listed" });
      expect(game.card(first)).toMatchObject({ zone: "board", damage: 2 });
      expect(game.card(second).zone).toBe("trash");
    });
  it("Clash requires two distinct units and rejects invalid targets atomically", () => {
    const game = setup({ hand: [clash], board: [{ cardId: big }, { cardId: gold }] });
    const id = game.id("p1", big),
      before = game.state;
    for (const targets of [[[id], [id]], [[id]], [[id], [game.id("p1", gold)]]])
      game.playerOne.expectFailure({ type: "play", card: game.id("p1", clash), targets });
    expect(game.state).toEqual(before);
  });
  it("Clash reads Might after responses", () => {
    const game = setup(
      { hand: [clash, discipline], board: [{ cardId: big }] },
      { board: [{ cardId: big }] },
    );
    const first = game.id("p1", big),
      second = game.id("p2", big);
    game.playerOne.play(game.id("p1", clash), { targets: [[first], [second]] });
    game.playerOne.play(game.id("p1", discipline), { targets: [[first]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first)).toMatchObject({ zone: "board", damage: 4 });
    expect(game.card(second).zone).toBe("trash");
  });
  it("Clash does nothing when one unit leaves before it resolves", () => {
    const game = setup(
      { hand: [clash, retreat], board: [{ cardId: big }] },
      { board: [{ cardId: big }] },
    );
    const first = game.id("p1", big),
      second = game.id("p2", big);
    game.playerOne.play(game.id("p1", clash), { targets: [[first], [second]] });
    game.playerOne.play(game.id("p1", retreat), { targets: [[first]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(first).zone).toBe("hand");
    expect(game.card(second)).toMatchObject({ zone: "board", damage: 0 });
  });
  it("Angler returns all small units, irrespective of controller and location, to their owners", () => {
    const game = setup(
      {
        hand: [angler],
        board: [
          { cardId: small, owner: "p2" },
          { cardId: big },
          { cardId: bird, location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: small }] },
    );
    const stolen = game.id("p1", small),
      enemy = game.id("p2", small),
      token = game.id("p1", bird);
    game.playerOne.play(game.id("p1", angler));
    game.settle({ triggerOrder: "listed" });
    expect(game.card(stolen)).toMatchObject({ zone: "hand", owner: "p2", controller: "p2" });
    expect(game.playerTwo.state.hand).toEqual(expect.arrayContaining([stolen, enemy]));
    expect(game.card(token).zone).toBe("removed");
    expect(game.card(game.id("p1", big)).zone).toBe("board");
    expect(game.card(game.id("p1", angler)).zone).toBe("board");
  });
  it("Angler checks current Might on resolution without choosing targets", () => {
    const game = setup({ hand: [angler, discipline], board: [{ cardId: small }] });
    const target = game.id("p1", small);
    game.playerOne.play(game.id("p1", angler));
    expect(game.state.prompt).toBeUndefined();
    game.playerOne.play(game.id("p1", discipline), { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("board");
    expect(game.might(target)).toBe(4);
  });
  it("Black Rose Dignitary channels one exhausted rune on death", () => {
    const game = setup({ hand: [kill], runeDeck: [body, order], board: [{ cardId: dignitary }] });
    const id = game.id("p1", body, "runeDeck"),
      remaining = game.id("p1", order, "runeDeck");
    destroy(game, game.id("p1", dignitary));
    expect(game.card(id)).toMatchObject({ zone: "board", ready: false });
    expect(game.card(remaining).zone).toBe("runeDeck");
  });
  it("Dignitary does not substitute a draw when the rune deck is empty", () => {
    const game = setup({ hand: [kill], runeDeck: [], board: [{ cardId: dignitary }] });
    const deck = game.playerOne.state.deck;
    destroy(game, game.id("p1", dignitary));
    expect(game.playerOne.state.deck).toEqual(deck);
  });
  it("Dignitary gains Assault only while attacking", () => {
    const game = setup(
      { board: [{ cardId: dignitary }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", dignitary);
    expect(game.might(id)).toBe(2);
    game.playerOne.move([id], "battlefield:0");
    expect(game.might(id)).toBe(3);
  });
  it("Carrion Dredger plays a Bird at the controller's base on death", () => {
    const game = setup({
      hand: [kill],
      board: [{ cardId: dredger, owner: "p2", location: "battlefield:0" }],
    });
    destroy(game, game.id("p1", dredger));
    const id = game.id("p1", bird);
    expect(game.card(id)).toMatchObject({
      zone: "board",
      owner: "p1",
      controller: "p1",
      location: "p1:base",
      ready: false,
    });
    expect(game.might(id)).toBe(1);
  });
  it("Bird's Deflect charges enemy spells but not friendly spells", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: bird }] },
      { board: [{ cardId: bird }] },
    );
    const before = game.playerOne.state.power;
    game.playerOne.play(game.id("p1", discipline), { targets: [[game.id("p2", bird)]] });
    expect(Object.values(game.playerOne.state.power).reduce((a, b) => a + b, 0)).toBe(
      Object.values(before).reduce((a, b) => a + b, 0) - 1,
    );
    const friendly = setup({ hand: [discipline], board: [{ cardId: bird }] });
    const power = friendly.playerOne.state.power;
    friendly.playerOne.play(friendly.id("p1", discipline), {
      targets: [[friendly.id("p1", bird)]],
    });
    expect(friendly.playerOne.state.power).toEqual(power);
  });
  it("Bloodharbor Ripper returns a friendly battlefield unit and plays an exhausted Gold", () => {
    const game = setup({ legend: ripper, board: [{ cardId: big, location: "battlefield:0" }] });
    const legend = game.id("p1", ripper),
      target = game.id("p1", big),
      energy = game.playerOne.state.energy;
    game.playerOne.activate(legend, 0, { targets: [[target]] });
    expect(game.playerOne.state.energy).toBe(energy - 1);
    expect(game.card(legend).ready).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("hand");
    expect(game.card(game.id("p1", gold))).toMatchObject({
      zone: "board",
      ready: false,
      location: "p1:base",
    });
  });
  it("Ripper rejects friendly base units and enemy battlefield units without paying", () => {
    const game = setup(
      { legend: ripper, board: [{ cardId: big }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const before = game.state;
    for (const player of ["p1", "p2"] as const)
      game.playerOne.expectFailure({
        type: "activate",
        card: game.id("p1", ripper),
        ability: 0,
        targets: [[game.id(player, big)]],
      });
    expect(game.state).toEqual(before);
  });
  it("Ripper still creates Gold if its target leaves in response", () => {
    const game = setup({
      legend: ripper,
      hand: [retreat],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big);
    game.playerOne.activate(game.id("p1", ripper), 0, { targets: [[target]] });
    game.playerOne.play(game.id("p1", retreat), { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
  });
  it("suggests and serializes legal Ripper activations", () => {
    const game = setup({ legend: ripper, board: [{ cardId: big, location: "battlefield:0" }] });
    const action = {
      type: "activate" as const,
      card: game.id("p1", ripper),
      ability: 0,
      targets: [[game.id("p1", big)]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});

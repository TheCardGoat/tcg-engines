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
const elder = "unl-118-219",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  flurry = "ogn-133-298",
  retreat = "ogn-104-298",
  flash = "ogs-011-024",
  protect = "sfd-194-221",
  challenge = "ogn-128-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(20);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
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
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, cardId, targets, player);
  settle(game);
}
function choose(game: RiftboundTestEngine, targets: string[][] = [[], [], [], []]) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets);
  settle(game);
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  settle(game);
}

describe("Elder Dragon play effect", () => {
  it("chooses up to one enemy per location and kills the chosen units with exactly one damage each", () => {
    const game = setup(
      { hand: [elder] },
      {
        board: [
          { cardId: unit },
          { cardId: unit },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    const [base, unchosen, first, second] = game.ids("p2", unit, "board");
    start(game, elder);
    const action = { type: "chooseTargets" as const, targets: [[], [base], [first], [second]] };
    game.playerOne.expectFailure({ ...action, targets: [[], [base, unchosen], [first], [second]] });
    game.playerOne.expectFailure({ ...action, targets: [[], [first], [base], [second]] });
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    choose(game, action.targets);
    for (const target of [base, first, second]) {
      expect(game.state.cards[target].zone).toBe("trash");
      expect(
        game.state.events.filter((e) => e.type === "damage" && e.card === target).at(-1)?.amount,
      ).toBe(1);
    }
    expect(game.state.cards[unchosen]).toMatchObject({ zone: "board", damage: 0 });
  });
  it("can choose no units and does not choose friendly units", () => {
    const game = setup({ hand: [elder], board: [{ cardId: unit }] });
    start(game, elder);
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", unit, "board")], [], [], []],
    });
    choose(game);
    expect(game.state.chain).toEqual([]);
  });
  it("the documented Flash response invalidates both battlefield targets but not the base target", () => {
    const game = setup(
      { hand: [elder] },
      {
        hand: [flash],
        board: [
          { cardId: unit },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    const [base, first, second] = game.ids("p2", unit, "board");
    start(game, elder);
    game.playerOne.chooseTargets([[], [base], [first], [second]]);
    cast(game, flash, [[first, second]], "p2");
    expect(game.state.cards[base].zone).toBe("trash");
    for (const target of [first, second])
      expect(game.state.cards[target]).toMatchObject({
        zone: "board",
        location: "p2:base",
        damage: 0,
      });
  });
  it("Counter Strike prevents all damage and therefore prevents the lethal result", () => {
    const game = setup({ hand: [elder] }, { hand: [protect], board: [{ cardId: big }] });
    const target = game.id("p2", big, "board");
    start(game, elder);
    game.playerOne.chooseTargets([[], [target], [], []]);
    cast(game, protect, [[target]], "p2");
    expect(game.state.cards[target]).toMatchObject({ zone: "board", damage: 0 });
    expect(game.state.cards[target].damageBy ?? {}).toEqual({});
  });
  it("removing Elder Dragon before its trigger resolves leaves one nonlethal damage", () => {
    const game = setup({ hand: [elder, retreat] }, { board: [{ cardId: unit }] });
    const target = game.id("p2", unit, "board");
    start(game, elder);
    game.playerOne.chooseTargets([[], [target], [], []]);
    cast(game, retreat, [[game.id("p1", elder, "board")]]);
    expect(game.state.cards[target]).toMatchObject({
      zone: "board",
      damage: 1,
      damageBy: { p1: 1 },
    });
    expect(projectGame(game.state, "p2").cards.find((c) => c.id === target)?.damageBy).toEqual({
      p1: 1,
    });
  });
  it("charges Deflect for every chosen enemy", () => {
    const game = setup(
      { hand: [elder] },
      { board: [{ cardId: "unl-t02" }, { cardId: "unl-t02", location: "battlefield:0" }] },
    );
    const [first, second] = game.ids("p2", "unl-t02", "board");
    start(game, elder);
    const action = { type: "chooseTargets" as const, targets: [[], [first], [second], []] };
    game.playerOne.expectFailure(action);
    game.power("p1", runes.body, 1);
    game.playerOne.expectFailure(action);
    game.power("p1", runes.body, 1);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[first].zone).toBe("removed");
    expect(game.state.cards[second].zone).toBe("removed");
  });
});

describe("damage ownership and lethal damage", () => {
  it("kills an enemy with damage marked earlier by Elder Dragon's controller as soon as it enters", () => {
    const game = setup(
      { hand: [flurry, elder] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit, "board");
    cast(game, flurry);
    expect(game.state.cards[target]).toMatchObject({ damage: 1, damageBy: { p1: 1 } });
    start(game, elder);
    expect(game.state.cards[target].zone).toBe("trash");
    choose(game);
  });
  it("does not make the opponent's earlier self-inflicted damage lethal", () => {
    const game = setup(
      { hand: [elder, "ogn-058-298"], board: [{ cardId: unit }] },
      { hand: [flurry], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    start(game, "ogn-058-298", [[game.id("p1", unit, "board")]]);
    cast(game, flurry, [], "p2");
    const target = game.id("p2", unit, "board");
    expect(game.state.cards[target].damageBy).toEqual({ p2: 1 });
    start(game, elder);
    choose(game);
    expect(game.state.cards[target]).toMatchObject({
      zone: "board",
      damage: 1,
      damageBy: { p2: 1 },
    });
  });
  it("retains both players' damage marks even when the last damage came from the opponent", () => {
    const game = setup(
      { hand: [flurry, elder, "ogn-058-298"], board: [{ cardId: unit }] },
      { hand: [flurry], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    cast(game, flurry);
    start(game, "ogn-058-298", [[game.id("p1", unit, "board")]]);
    cast(game, flurry, [], "p2");
    const target = game.id("p2", unit, "board");
    expect(game.state.cards[target]).toMatchObject({ damage: 2, damageBy: { p1: 1, p2: 1 } });
    start(game, elder);
    expect(game.state.cards[target].zone).toBe("trash");
    choose(game);
  });
  it("copies Elder Dragon's passive onto a Reflection and checks existing damage", () => {
    const game = setup(
      { hand: [flurry, "unl-200-219"] },
      { board: [{ cardId: elder }, { cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit, "board");
    cast(game, flurry);
    cast(game, "unl-200-219", [[game.id("p2", elder, "board")]]);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.cards[game.id("p1", "unl-t06", "board")].copiedCard?.cardId).toBe(elder);
  });
  it("changing Elder Dragon's controller makes that player's old damage lethal", () => {
    const game = setup(
      { hand: [flurry, "sfd-202-221"] },
      {
        board: [
          { cardId: elder, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    const target = game.id("p2", unit, "board"),
      dragon = game.id("p2", elder, "board");
    cast(game, flurry);
    cast(game, "sfd-202-221", [[dragon]]);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.cards[dragon]).toMatchObject({
      controller: "p1",
      zone: "board",
      damage: 1,
      damageBy: { p1: 1 },
    });
  });
  it("area damage is lethal only to enemies, and records the same actor on friendly damage", () => {
    const game = setup(
      { hand: [flurry], board: [{ cardId: elder }, { cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    cast(game, flurry);
    expect(game.state.cards[enemy].zone).toBe("trash");
    expect(game.state.cards[friendly]).toMatchObject({
      zone: "board",
      damage: 1,
      damageBy: { p1: 1 },
    });
  });
  it("unit-sourced damage belongs to that unit's controller in a fight", () => {
    const game = setup(
      { hand: [challenge], board: [{ cardId: elder }, { cardId: "ogn-271-298" }] },
      { board: [{ cardId: big }] },
    );
    const friendly = game.id("p1", "ogn-271-298", "board"),
      enemy = game.id("p2", big, "board");
    cast(game, challenge, [[friendly], [enemy]]);
    expect(game.state.cards[friendly].zone).toBe("removed");
    expect(game.state.cards[enemy].zone).toBe("trash");
  });
  it("healing clears attribution before Elder Dragon enters", () => {
    const janna = "sfd-053-221";
    const game = setup(
      { hand: [flurry, elder, "ogn-058-298"], board: [{ cardId: unit }] },
      { hand: [janna], board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    cast(game, flurry);
    const target = game.id("p2", unit, "board");
    start(game, "ogn-058-298", [[game.id("p1", unit, "board")]]);
    game.pass();
    fund(game, janna, "p2");
    game.playerTwo.play(game.id("p2", janna, "hand"), { location: "battlefield:1" });
    game.playerTwo.chooseTargets([[]]);
    settle(game);
    expect(game.state.cards[target]).toMatchObject({ zone: "board", damage: 0, damageBy: {} });
    start(game, elder);
    choose(game);
    expect(game.state.cards[target].zone).toBe("board");
  });
  it("a death replacement heals and clears attribution so the recalled unit survives", () => {
    const game = setup(
      { hand: [flurry], board: [{ cardId: elder }] },
      { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: "ogn-077-298" }] },
    );
    const target = game.id("p2", unit, "board");
    cast(game, flurry);
    expect(game.state.cards[target]).toMatchObject({
      zone: "board",
      location: "p2:base",
      damage: 0,
      damageBy: {},
    });
  });
  it("zone changes and end-of-turn expiry clear attributed damage", () => {
    const game = setup(
      { hand: [flurry, retreat], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    cast(game, flurry);
    cast(game, retreat, [[friendly]]);
    expect(game.state.cards[friendly]).toMatchObject({ zone: "hand", damage: 0, damageBy: {} });
    end(game);
    expect(game.state.cards[enemy]).toMatchObject({ damage: 0, damageBy: {} });
  });
  it("global effect-damage prevention does not produce attributed damage", () => {
    const game = setup(
      { hand: ["ogn-145-298", flurry], board: [{ cardId: elder }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    cast(game, "ogn-145-298");
    cast(game, flurry);
    const target = game.id("p2", unit, "board");
    expect(game.state.cards[target].damage).toBe(0);
    expect(game.state.cards[target].damageBy ?? {}).toEqual({});
  });
});

describe("Elder Dragon combat", () => {
  function combat(extra: PlayerFixture = {}, hand: string[] = []) {
    return setup(
      { hand, board: [{ cardId: elder }, { cardId: unit }] },
      {
        ...extra,
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
          ...(extra.board ?? []),
        ],
      },
    );
  }
  function attack(game: RiftboundTestEngine) {
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    game.pass();
    game.pass();
  }
  function finish(game: RiftboundTestEngine) {
    const p = game.state.prompt;
    if (p?.type === "damage") game.asPlayer(p.player).assignDamage(p.targets);
    settle(game);
  }
  it("assigns one damage to the first enemy and the remainder to the last, killing both", () => {
    const game = combat();
    const [first, second] = game.ids("p2", big, "board");
    attack(game);
    const action = { type: "assignDamage" as const, order: [first, second] };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    expect(game.state.showdown?.assignments.p1).toEqual({ [first]: 1, [second]: 3 });
    expect(game.state.showdown?.excessDamage?.p1).toBe(2);
    finish(game);
    expect(game.state.cards[first].zone).toBe("trash");
    expect(game.state.cards[second].zone).toBe("trash");
  });
  it("applies to simultaneous combat damage even when Elder Dragon also dies", () => {
    const game = setup(
      { board: [{ cardId: elder }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
        ],
      },
    );
    const dragon = game.id("p1", elder, "board"),
      enemies = game.ids("p2", big, "board");
    game.playerOne.move([dragon], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage(enemies);
    finish(game);
    for (const target of [dragon, ...enemies]) expect(game.state.cards[target].zone).toBe("trash");
  });
  it("respects Counter Strike when computing required combat assignment", () => {
    const game = combat({}, [protect]);
    const [first, second] = game.ids("p2", big, "board");
    cast(game, protect, [[first]]);
    attack(game);
    game.playerOne.assignDamage([first, second]);
    expect(game.state.showdown?.assignments.p1).toEqual({ [first]: 0, [second]: 0 });
    finish(game);
    expect(game.state.cards[first].zone).toBe("board");
    expect(game.state.cards[second].zone).toBe("board");
  });
  it("damage doubling still requires one assigned damage to the first enemy", () => {
    const game = combat({}, ["unl-013-219"]);
    const [first, second] = game.ids("p2", big, "board");
    cast(game, "unl-013-219", [[first]]);
    attack(game);
    game.playerOne.assignDamage([first, second]);
    expect(game.state.showdown?.assignments.p1).toEqual({ [first]: 2, [second]: 3 });
    finish(game);
    expect(game.state.cards[first].zone).toBe("trash");
  });
  it("combat healing clears old damage attribution from units outside combat too", () => {
    const game = setup(
      { hand: [flurry], board: [{ cardId: unit }, { cardId: big, location: "battlefield:1" }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const elsewhere = game.id("p1", big, "board");
    cast(game, flurry);
    attack(game);
    finish(game);
    finish(game);
    expect(game.state.cards[elsewhere]).toMatchObject({ zone: "board", damage: 0, damageBy: {} });
  });
});

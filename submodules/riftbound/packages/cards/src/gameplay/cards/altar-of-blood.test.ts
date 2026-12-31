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
const altar = "unl-206-219",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  dragUnder = "sfd-164-221",
  flurry = "ogn-133-298",
  hourglass = "ogn-077-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [altar, "ogn-297-298"],
  );
}

function enter(
  game: RiftboundTestEngine,
  cardId = big,
  destination: "battlefield:0" | "battlefield:1" = "battlefield:0",
) {
  game.playerOne.move(game.ids("p1", cardId, "board"), destination);
  game.settle({ triggerOrder: "listed" });
}
function cast(game: RiftboundTestEngine, cardId: string, targets: string[][] = []) {
  const cost = getGameplayCard(cardId).cost;
  game.playerOne.energy(cost.energy);
  if (cost.power) game.playerOne.power(runes[cost.domains[0]], cost.power);
  game.playerOne.play(game.id("p1", cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function pay(game: RiftboundTestEngine, player: PlayerId = "p2", accept = true) {
  expect(game.state.prompt).toMatchObject({
    type: "replacementPayment",
    player,
    source: "battlefield:0",
  });
  if (accept) {
    game.asPlayer(player).power(runes.fury);
    game.asPlayer(player).power(runes.mind);
    game.asPlayer(player).power(runes.order);
  }
  game.asPlayer(player).payDeathReplacement(accept);
  game.settle({ triggerOrder: "listed" });
}
function basic(p2: PlayerFixture = {}) {
  return setup(
    { hand: [dragUnder, flurry, "ogn-128-298"], board: [{ cardId: big }] },
    {
      ...p2,
      board: [{ cardId: unit, location: "battlefield:0", damage: 1, buff: 1 }, ...(p2.board ?? [])],
    },
  );
}
function choose(game: RiftboundTestEngine, unit: string, source = "battlefield:0") {
  const p = game.state.prompt;
  if (p?.type !== "deathReplacement") throw new Error("Expected replacement order");
  const option = p.options.find((o) => o.unit === unit && o.source === source);
  if (!option) throw new Error("Missing replacement");
  game.asPlayer(p.player).chooseDeathReplacement(unit, option.id);
}
function combatDamage(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
  for (let i = 0; i < 2; i++) {
    const p = game.state.prompt;
    if (p?.type === "damage") game.asPlayer(p.player).assignDamage(p.targets);
  }
}
describe("Altar of Blood", () => {
  it("pays three mixed-domain Power to heal, exhaust and recall a unit killed by a spell during combat", () => {
    const game = basic(),
      target = game.id("p2", unit, "board"),
      version = game.card(target).version;
    enter(game);
    cast(game, dragUnder, [[target]]);
    pay(game);
    expect(game.card(target)).toMatchObject({
      zone: "board",
      location: "p2:base",
      damage: 0,
      ready: false,
      buff: 1,
      version,
    });
    expect(game.playerTwo.state.unitsDiedThisTurn ?? 0).toBe(0);
    expect(
      game.state.events.some(
        (e) => e.type === "deathReplaced" && e.card === target && e.source === "battlefield:0",
      ),
    ).toBe(true);
  });
  it("allows declining and performs the original death", () => {
    const game = basic(),
      target = game.id("p2", unit, "board");
    enter(game);
    cast(game, dragUnder, [[target]]);
    pay(game, "p2", false);
    expect(game.card(target).zone).toBe("trash");
    expect(game.playerTwo.state.unitsDiedThisTurn).toBe(1);
  });
  it("rejects Energy, insufficient Power and the wrong player without changing the suspended action", () => {
    const game = basic(),
      target = game.id("p2", unit, "board");
    enter(game);
    cast(game, dragUnder, [[target]]);
    game.playerTwo.energy(3);
    game.playerTwo.power(runes.calm, 2);
    expect(game.attempt("p2", { type: "payDeathReplacement", pay: true })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.playerOne.expectFailure({ type: "payDeathReplacement", pay: false });
    game.playerTwo.power(runes.calm);
    game.playerTwo.payDeathReplacement(true);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("p2:base");
    expect(game.playerTwo.state.energy).toBe(3);
  });
  it("works for attackers even though the defending player controls the battlefield", () => {
    const game = basic(),
      target = game.id("p1", big, "board");
    enter(game);
    expect(game.state.battlefields[0].controller).toBe("p2");
    cast(game, dragUnder, [[target]]);
    pay(game, "p1");
    expect(game.card(target).location).toBe("p1:base");
  });
  it("uses the stolen unit's controller for payment and recall", () => {
    const game = setup(
        { hand: [dragUnder], board: [{ cardId: big }] },
        { board: [{ cardId: unit, owner: "p1", location: "battlefield:0" }] },
      ),
      target = game.id("p2", unit, "board");
    enter(game);
    cast(game, dragUnder, [[target]]);
    pay(game);
    expect(game.card(target)).toMatchObject({
      owner: "p1",
      controller: "p2",
      location: "p2:base",
    });
  });
  it("does not replace a death outside combat", () => {
    const game = basic(),
      target = game.id("p2", unit, "board");
    cast(game, dragUnder, [[target]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(target).zone).toBe("trash");
  });
  it("does not replace death in a noncombat showdown", () => {
    const game = setup({ hand: [dragUnder], board: [{ cardId: big }] }),
      target = game.id("p1", big, "board");
    enter(game);
    expect(game.state.showdown?.combat).toBe(false);
    cast(game, dragUnder, [[target]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(target).zone).toBe("trash");
  });
  it.each(["p2:base", "battlefield:1"] as const)(
    "does not protect a unit at %s during combat at the Altar",
    (location) => {
      const game = basic({ board: [{ cardId: "ogn-044-298", location }] }),
        target = game.id("p2", "ogn-044-298", "board");
      enter(game);
      if (location === "p2:base")
        cast(game, "ogn-128-298", [[game.id("p1", big, "board")], [target]]);
      else cast(game, dragUnder, [[target]]);
      expect(game.state.prompt).toBeUndefined();
      expect(game.card(target).zone).toBe("trash");
    },
  );
  it("protects a unit at the Altar during combat at another battlefield", () => {
    const game = basic({ board: [{ cardId: "ogn-044-298", location: "battlefield:1" }] }),
      target = game.id("p2", unit, "board");
    enter(game, big, "battlefield:1");
    cast(game, dragUnder, [[target]]);
    pay(game);
    expect(game.card(target).location).toBe("p2:base");
  });
  it("replaces lethal combat damage after the showdown has closed", () => {
    const game = basic(),
      target = game.id("p2", unit, "board");
    enter(game);
    combatDamage(game);
    expect(game.state.showdown?.closed).toBe(true);
    pay(game);
    expect(game.card(target)).toMatchObject({
      zone: "board",
      location: "p2:base",
      damage: 0,
      ready: false,
    });
  });
  it("lets both players independently replace simultaneous combat deaths", () => {
    const game = setup(
        { board: [{ cardId: unit }] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      ),
      first = game.id("p1", unit, "board"),
      second = game.id("p2", unit, "board");
    enter(game, unit);
    combatDamage(game);
    pay(game, "p1");
    pay(game, "p2", false);
    expect(game.card(first).location).toBe("p1:base");
    expect(game.card(second).zone).toBe("trash");
  });
  it("can decline one simultaneous victim and save another without repeating the declined offer", () => {
    const game = setup(
        { hand: [flurry], board: [{ cardId: big, damage: 7 }] },
        {
          board: [
            { cardId: unit, location: "battlefield:0", damage: 3 },
            { cardId: "ogn-044-298", location: "battlefield:0", damage: 1 },
          ],
        },
      ),
      first = game.id("p2", unit, "board"),
      second = game.id("p2", "ogn-044-298", "board");
    enter(game);
    cast(game, flurry);
    pay(game, "p1", false);
    choose(game, first);
    pay(game, "p2", false);
    pay(game);
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(second).location).toBe("p2:base");
  });
  it("can save multiple units with separate payments for the same battlefield replacement", () => {
    const game = setup(
        { hand: [flurry], board: [{ cardId: big, damage: 7 }] },
        {
          board: [
            { cardId: unit, location: "battlefield:0", damage: 3 },
            { cardId: "ogn-044-298", location: "battlefield:0", damage: 1 },
          ],
        },
      ),
      first = game.id("p2", unit, "board"),
      second = game.id("p2", "ogn-044-298", "board");
    enter(game);
    cast(game, flurry);
    pay(game, "p1", false);
    choose(game, first);
    pay(game);
    pay(game);
    expect(game.card(first).location).toBe("p2:base");
    expect(game.card(second).location).toBe("p2:base");
    expect(game.playerTwo.state.unitsDiedThisTurn ?? 0).toBe(0);
  });
  it("lets the affected controller choose Hourglass after declining Altar", () => {
    const game = basic({ board: [{ cardId: hourglass }] }),
      target = game.id("p2", unit, "board"),
      gear = game.id("p2", hourglass, "board");
    enter(game);
    cast(game, dragUnder, [[target]]);
    choose(game, target);
    pay(game, "p2", false);
    expect(game.card(gear).zone).toBe("trash");
    expect(game.card(target).location).toBe("p2:base");
  });
  it("can save a token without changing its incarnation", () => {
    const token = "ogn-271-298",
      game = setup(
        { hand: [dragUnder], board: [{ cardId: big }] },
        { board: [{ cardId: token, location: "battlefield:0" }] },
      ),
      target = game.id("p2", token, "board"),
      version = game.card(target).version;
    enter(game);
    cast(game, dragUnder, [[target]]);
    pay(game);
    expect(game.card(target)).toMatchObject({ zone: "board", location: "p2:base", version });
  });
  it("can replace a death paid as a spell's additional cost", () => {
    const sacrifice = "unl-173-219";
    const game = setup(
      { hand: [sacrifice], board: [{ cardId: big }] },
      {
        board: [{ cardId: unit, location: "battlefield:0" }],
      },
    );
    const target = game.id("p1", big, "board");
    enter(game);
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", sacrifice, "hand"), { costs: [[target]] });
    pay(game, "p1");
    expect(game.card(target)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.playerOne.state.hand).toHaveLength(2);
    expect(game.playerOne.state.unitsDiedThisTurn ?? 0).toBe(0);
  });
  it("preserves Hourglass when the controller chooses Altar instead", () => {
    const game = basic({ board: [{ cardId: hourglass }] });
    const target = game.id("p2", unit, "board"),
      gear = game.id("p2", hourglass, "board");
    enter(game);
    cast(game, dragUnder, [[target]]);
    choose(game, target);
    pay(game);
    expect(game.card(target).location).toBe("p2:base");
    expect(game.card(gear).zone).toBe("board");
  });
  it("prevents Disintegrate's kill-dependent draw when it replaces lethal damage", () => {
    const disintegrate = "ogn-005-298";
    const game = setup(
      { hand: [disintegrate], board: [{ cardId: big }] },
      {
        board: [{ cardId: "ogn-044-298", location: "battlefield:0" }],
      },
    );
    const target = game.id("p2", "ogn-044-298", "board");
    enter(game);
    cast(game, disintegrate, [[target]]);
    pay(game);
    expect(game.card(target).location).toBe("p2:base");
    expect(game.playerOne.state.hand).toHaveLength(0);
  });
  it("projects a battlefield source and serializes the replacement payment", () => {
    const game = basic(),
      target = game.id("p2", unit, "board");
    enter(game);
    cast(game, dragUnder, [[target]]);
    game.playerTwo.power(runes.body, 3);
    expect(projectGame(game.state, "p2").prompt).toMatchObject({
      type: "replacementPayment",
      source: "battlefield:0",
    });
    const action = game.playerTwo.findSuggestedAction(
      (a) => a.type === "payDeathReplacement" && a.pay,
    );
    expect(action).toBeDefined();
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action!);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state.cards[target].location).toBe("p2:base");
  });
});

import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, keyword, projectGame, applyAction } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const vi = "unl-030-219",
  monch = "unl-035-219",
  alpha = "unl-057-219",
  weaver = "unl-064-219",
  machete = "unl-096-219",
  combatant = "unl-099-219",
  sentry = "unl-111-219",
  charge = "unl-155-219",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298",
  kill = "ogn-229-298",
  prison = "ogn-050-298",
  touch = "sfd-066-221",
  flash = "ogs-011-024";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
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
function one(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function choose(game: RiftboundTestEngine, targets: string[][] = [], payCost = true) {
  game.asPlayer(game.state.prompt!.player).chooseTargets(targets, { payCost });
  game.settle({ triggerOrder: "listed" });
}

function strength(game: RiftboundTestEngine, id: string) {
  return game.might(id);
}
function equip(game: RiftboundTestEngine, gear: string, host: string) {
  game.playerOne.power(runes.body, 1);
  game.playerOne.activate(gear, 0, { targets: [[host]] });
  game.settle({ triggerOrder: "listed" });
}
describe("Alpha Wildclaw's current-Might protection", () => {
  for (const atField of [false, true])
    it(`protects weaker friendly units ${atField ? "at a battlefield" : "in base"}, but not itself or equal/stronger units`, () => {
      const location = atField ? ("battlefield:0" as const) : ("p2:base" as const);
      const game = setup(
        { hand: [discipline] },
        {
          board: [
            { cardId: alpha, location },
            { cardId: unit, location },
            { cardId: "ogn-059-298", location },
            { cardId: big, location },
          ],
        },
      );
      game.playerOne.energy(2);
      const spell = game.id("p1", discipline, "hand");
      for (const [id, legal] of [
        [unit, false],
        [alpha, true],
        ["ogn-059-298", true],
        [big, true],
      ] as const)
        expect(
          game.attempt("p1", { type: "play", card: spell, targets: [[game.id("p2", id, "board")]] })
            .ok,
        ).toBe(legal);
      expect(
        game.playerOne.hasSuggestedAction(
          (a) =>
            a.type === "play" &&
            a.card === spell &&
            a.targets?.flat().includes(game.id("p2", unit, "board")),
        ),
      ).toBe(false);
    });
  it("does not protect units at another location or against friendly effects", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: alpha }, { cardId: unit }] },
      { board: [{ cardId: alpha, location: "battlefield:0" }, { cardId: unit }] },
    );
    const own = game.id("p1", unit, "board");
    cast(game, discipline, [[own]]);
    expect(strength(game, own)).toBe(6);
    expect(game.card(game.id("p2", unit, "board")).zone).toBe("board");
    // A new spell to the remote enemy is legal.
    const other = setup(
      { hand: [discipline] },
      { board: [{ cardId: alpha, location: "battlefield:0" }, { cardId: unit }] },
    );
    cast(other, discipline, [[other.id("p2", unit, "board")]]);
    expect(strength(other, other.id("p2", unit, "board"))).toBe(6);
  });
  it("does not prevent untargeted damage", () => {
    const game = setup(
      { hand: ["ogn-133-298"] },
      {
        board: [
          { cardId: alpha, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    cast(game, "ogn-133-298");
    expect(game.card(game.id("p2", unit, "board")).damage).toBe(1);
  });
  it("a unit that becomes weaker than Alpha in response becomes an illegal target", () => {
    const game = setup(
      { hand: [discipline] },
      { hand: [touch], board: [{ cardId: alpha }, { cardId: big }] },
    );
    const target = game.id("p2", big, "board");
    start(game, discipline, [[target]]);
    cast(game, touch, [[target]], "p2");
    expect(strength(game, target)).toBe(6);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
  it("Void Seeker still draws after Flash moves its target to base", () => {
    const seeker = "ogn-024-298";
    const game = setup(
      { hand: [seeker] },
      {
        hand: [flash],
        board: [{ cardId: big, location: "battlefield:0" }],
      },
    );
    const target = game.id("p2", big, "board");
    start(game, seeker, [[target]]);
    cast(game, flash, [[target]], "p2");
    expect(game.card(target)).toMatchObject({ zone: "board", location: "p2:base", damage: 0 });
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
    expect(game.state.chain).toHaveLength(0);
  });
  it("Iron Ballista spends its exhaust even when its target gains Alpha's protection in response", () => {
    const ballista = "ogn-017-298";
    const game = setup(
      { board: [{ cardId: ballista }] },
      {
        hand: [touch],
        board: [
          { cardId: alpha, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
        ],
      },
    );
    const source = game.id("p1", ballista);
    const target = game.id("p2", big);
    game.playerOne.activate(source, 0, { targets: [[target]] });
    cast(game, touch, [[target]], "p2");
    expect(game.card(source).ready).toBe(false);
    expect(game.card(target)).toMatchObject({ damage: 0, location: "battlefield:0" });
    expect(game.might(target)).toBe(6);
    expect(game.state.chain).toHaveLength(0);
  });
  it("a stronger Alpha protects a weaker Alpha", () => {
    const game = setup(
      { hand: [discipline] },
      { board: [{ cardId: alpha }, { cardId: alpha, buff: 1 }] },
    );
    const [weak, strong] = game.ids("p2", alpha, "board");
    game.playerOne.energy(2);
    const spell = game.id("p1", discipline, "hand");
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[weak]] });
    expect(game.attempt("p1", { type: "play", card: spell, targets: [[strong]] }).ok).toBe(true);
  });
  it("does not prevent paying a friendly protected unit as a cost", () => {
    const game = setup({
      hand: ["unl-173-219"],
      board: [{ cardId: alpha }, { cardId: unit, buff: 1 }],
    });
    const victim = game.id("p1", unit, "board");
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", "unl-173-219", "hand"), { costs: [[victim]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
  });
});
describe("Determined Sentry movement restriction", () => {
  it("can leave base but cannot standard-move back, and does not restrict other units", () => {
    const game = setup({
      hand: ["ogn-146-298"],
      board: [{ cardId: sentry }, { cardId: unit, location: "battlefield:0" }],
    });
    const source = game.id("p1", sentry, "board");
    game.playerOne.move([source], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    cast(game, "ogn-146-298", [[source]]);
    game.playerOne.expectFailure({ type: "move", cards: [source], destination: "p1:base" });
    expect(game.card(source).ready).toBe(true);
    game.playerOne.move([game.id("p1", unit, "board")], "p1:base");
  });
  it("negates only its own Flash movement while another chosen unit moves", () => {
    const game = setup({
      hand: [flash],
      board: [
        { cardId: sentry, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const source = game.id("p1", sentry, "board"),
      other = game.id("p1", unit, "board");
    cast(game, flash, [[source, other]]);
    expect(game.card(source).location).toBe("battlefield:0");
    expect(game.card(other).location).toBe("p1:base");
  });
  it("does not prevent recall from Hourglass or return to hand", () => {
    const game = setup({
      hand: [kill, retreat],
      board: [{ cardId: sentry, location: "battlefield:0" }, { cardId: "ogn-077-298" }],
    });
    const source = game.id("p1", sentry, "board");
    cast(game, kill, [[source]]);
    expect(game.card(source)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    cast(game, retreat, [[source]]);
    expect(game.card(source).zone).toBe("hand");
  });
  it("a Reflection copy retains the movement restriction", () => {
    const game = setup({
      hand: ["unl-200-219", flash],
      board: [{ cardId: sentry, location: "battlefield:0" }],
    });
    cast(game, "unl-200-219", [[game.id("p1", sentry, "board")]]);
    const copy = game.id("p1", "unl-t06", "board");
    game.playerOne.move([copy], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    cast(game, flash, [[copy]]);
    expect(game.card(copy).location).toBe("battlefield:0");
  });
});
describe("Monch's stunned-enemy condition", () => {
  for (const enemy of [false, true])
    it(`uses only a stunned enemy for discount and readiness (${enemy})`, () => {
      const game = setup(
        { hand: [prison, monch], board: [{ cardId: unit }] },
        { board: [{ cardId: unit }] },
      );
      cast(game, prison, [[game.id(enemy ? "p2" : "p1", unit, "board")]]);
      game.playerOne.energy(enemy ? 4 : 6);
      const card = game.id("p1", monch, "hand");
      game.playerOne.play(card);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.card(card).ready).toBe(enemy);
    });
  it("rejects the discounted price without a stunned enemy", () => {
    const game = setup({ hand: [monch] });
    game.playerOne.energy(4);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", monch, "hand") });
  });
  it("a stunned enemy anywhere qualifies and the discount ends when stun expires", () => {
    const game = setup(
      { hand: [prison, monch], board: [] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    cast(game, prison, [[game.id("p2", unit, "board")]]);
    end(game);
    end(game);
    game.playerOne.energy(4);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", monch, "hand") });
  });
});
describe("Fate Weaver inspection", () => {
  it("draws only an inspected spell costing at least four and recycles the rest", () => {
    const game = setup({
      hand: [weaver],
      deck: [kill, "ogn-064-298", big, "unl-125-219", discipline],
    });
    const original = game.playerOne.state.deck;
    cast(game, weaver);
    expect(game.state.prompt).toMatchObject({
      type: "inspectDeck",
      cards: original.slice(0, 4),
      options: [original[0]],
      optional: true,
    });
    for (const bad of [original[1], original[2], original[4]])
      game.playerOne.expectFailure({ type: "chooseCards", cards: [bad] });
    const hidden = JSON.stringify(projectGame(game.state, "p2"));
    expect(hidden).not.toContain(JSON.stringify(original[0]));
    game.playerOne.chooseCards([original[0]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(original[0]).zone).toBe("hand");
    expect(game.playerOne.state.deck[0]).toBe(original[4]);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual([
      original[0],
    ]);
  });
  it("may decline without revealing or drawing", () => {
    const game = setup({ hand: [weaver], deck: [kill, kill] });
    cast(game, weaver);
    game.playerOne.chooseCards([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.some((e) => e.type === "revealed" || e.type === "draw")).toBe(false);
    expect(game.playerOne.state.deck).toHaveLength(2);
  });
  it("an empty deck inspection does not burn out", () => {
    const game = setup({ hand: [weaver], deck: [] });
    cast(game, weaver);
    if (game.state.prompt?.type === "inspectDeck") game.playerOne.chooseCards([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.some((e) => e.type === "burnout")).toBe(false);
  });
});
describe("Vi, Hotheaded and Hunter's Machete", () => {
  it("Vi doubles current Might cumulatively, including buffs, and expires at turn end", () => {
    const game = setup({ board: [{ cardId: vi, buff: 1 }] });
    const source = game.id("p1", vi, "board");
    for (const expected of [8, 16]) {
      game.playerOne.energy(2);
      game.playerOne.power(runes.fury, 1);
      game.playerOne.activate(source, 0);
      game.settle({ triggerOrder: "listed" });
      expect(strength(game, source)).toBe(expected);
    }
    expect(keyword(game.state, game.card(source), "deflect")).toBe(1);
    end(game);
    expect(strength(game, source)).toBe(4);
  });
  it("Vi snapshots current Might on resolution after a response", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: vi }] });
    const source = game.id("p1", vi, "board");
    game.playerOne.energy(2);
    game.playerOne.power(runes.fury, 1);
    game.playerOne.activate(source, 0);
    cast(game, discipline, [[source]]);
    expect(strength(game, source)).toBe(10);
  });
  it("Machete grants its host Might and Hunt for conquer and hold", () => {
    const game = setup({ board: [{ cardId: machete }, { cardId: unit }] });
    const gear = game.id("p1", machete, "board"),
      host = game.id("p1", unit, "board");
    expect(keyword(game.state, game.card(gear), "hunt")).toBe(0);
    equip(game, gear, host);
    expect(strength(game, host)).toBe(6);
    expect(keyword(game.state, game.card(host), "hunt")).toBe(1);
    game.playerOne.move([host], "battlefield:0");
    one(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(1);
    end(game);
    end(game);
    expect(game.playerOne.state.xp).toBe(2);
  });
  it("multiple Machetes stack Hunt, and can equip another host after detaching", () => {
    const game = setup({
      hand: [retreat],
      board: [{ cardId: machete }, { cardId: machete }, { cardId: unit }, { cardId: sentry }],
    });
    const gears = game.ids("p1", machete, "board"),
      host = game.id("p1", unit, "board"),
      next = game.id("p1", sentry, "board");
    for (const gear of gears) equip(game, gear, host);
    expect(strength(game, host)).toBe(8);
    expect(keyword(game.state, game.card(host), "hunt")).toBe(2);
    cast(game, retreat, [[host]]);
    equip(game, gears[0], next);
    expect(strength(game, host)).toBe(4);
    expect(strength(game, next)).toBe(3);
    expect(keyword(game.state, game.card(next), "hunt")).toBe(1);
  });
});
describe("Towering Combatant and Heroic Charge", () => {
  it("Combatant gets Shield 2 while defending and must receive damage before ordinary units", () => {
    const game = setup(
      { board: [{ cardId: big }] },
      {
        board: [
          { cardId: combatant, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const tank = game.id("p2", combatant, "board"),
      other = game.id("p2", unit, "board");
    expect(strength(game, tank)).toBe(3);
    game.playerOne.move([game.id("p1", big, "board")], "battlefield:0");
    expect(strength(game, tank)).toBe(5);
    one(game);
    game.playerOne.expectFailure({ type: "assignDamage", order: [other, tank] });
    game.playerOne.assignDamage([tank, other]);
  });
  it("Heroic Charge boosts the friendly attacker and stuns the enemy at that location", () => {
    const game = setup(
      { hand: [charge], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const own = game.id("p1", unit, "board"),
      enemy = game.id("p2", big, "board");
    game.playerOne.move([own], "battlefield:0");
    cast(game, charge, [[own], [enemy]]);
    expect(strength(game, own)).toBe(5);
    expect(game.card(enemy).stunned).toBe(true);
  });
  for (const leave of [retreat, flash])
    it(`Heroic Charge loses the dependent stun if the friendly unit leaves via ${leave}`, () => {
      const game = setup(
        { hand: [charge, leave], board: [{ cardId: unit }] },
        { board: [{ cardId: big, location: "battlefield:0" }] },
      );
      const own = game.id("p1", unit, "board"),
        enemy = game.id("p2", big, "board");
      game.playerOne.move([own], "battlefield:0");
      start(game, charge, [[own], [enemy]]);
      cast(game, leave, [[own]]);
      expect(game.card(enemy).stunned).toBe(false);
      if (leave === flash) expect(strength(game, own)).toBe(5);
    });
  it("linked target choices survive serialization and appear in action suggestions", () => {
    const game = setup(
      { hand: [charge], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const own = game.id("p1", unit, "board"),
      enemy = game.id("p2", big, "board");
    game.playerOne.move([own], "battlefield:0");
    game.playerOne.energy(3);
    const spell = game.id("p1", charge, "hand");
    const action = game.playerOne.findSuggestedAction(
      (a) =>
        a.type === "play" &&
        a.card === spell &&
        a.targets?.[0]?.includes(own) &&
        a.targets?.[1]?.includes(enemy),
    );
    expect(action).toBeDefined();
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action!).ok).toBe(true);
  });
  it("Repeat keeps each enemy linked to its own friendly target", () => {
    const game = setup(
      {
        hand: [charge, retreat],
        board: [{ cardId: unit }, { cardId: unit }, { cardId: "sfd-078-221" }],
      },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
        ],
      },
    );
    game.playerOne.power(runes.mind, 1);
    game.playerOne.activate(game.id("p1", "sfd-078-221", "board"), 0);
    game.settle({ triggerOrder: "listed" });
    const [first, second] = game.ids("p1", unit, "board"),
      [enemyFirst, enemySecond] = game.ids("p2", big, "board");
    game.playerOne.move([first, second], "battlefield:0");
    game.playerOne.energy(6);
    game.playerOne.play(game.id("p1", charge, "hand"), {
      repeat: [0],
      targets: [[first], [enemyFirst], [second], [enemySecond]],
    });
    cast(game, retreat, [[first]]);
    expect(game.card(first).zone).toBe("hand");
    expect(strength(game, second)).toBe(5);
    expect(game.card(enemyFirst).stunned).toBe(false);
    expect(game.card(enemySecond).stunned).toBe(true);
  });
  it("Heroic Charge rejects units at different locations", () => {
    const game = setup(
      { hand: [charge], board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.energy(3);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", charge, "hand"),
      targets: [[game.id("p1", unit, "board")], [game.id("p2", unit, "board")]],
    });
  });
});

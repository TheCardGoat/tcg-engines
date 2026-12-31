import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  keyword,
  might,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
const mord = "rad-020-167",
  unit = "ogn-219-298",
  killSpell = "sfd-164-221",
  hourglass = "ogn-077-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(16);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function settle(g: RiftboundTestEngine) {
  g.settle({ triggerOrder: "listed", maxActions: 100 });
}
function cast(g: RiftboundTestEngine, id: string, target: string) {
  const cost = getGameplayCard(id).cost;
  g.energy("p1", cost.energy);
  if (cost.power) g.power("p1", runes[cost.domains[0] ?? "fury"], cost.power);
  g.playerOne.play(g.id("p1", id, "hand"), { targets: [[target]] });
  settle(g);
}
function sacrifice(g: RiftboundTestEngine, cards: string[]) {
  expect(g.state.prompt).toMatchObject({ type: "cards", reason: "deathSacrifice", min: 0, max: 1 });
  const prompt = g.state.prompt!;
  const action = { type: "chooseCards" as const, cards };
  expect([...suggestedActions(g.state, prompt.player)]).toContainEqual(action);
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), prompt.player, action).ok).toBe(true);
  g.act(prompt.player, action);
  settle(g);
}
function choose(g: RiftboundTestEngine, target: string, source: string) {
  const p = g.state.prompt;
  if (p?.type !== "deathReplacement") throw new Error("Expected death replacements");
  const option = p.options.find((o) => o.unit === target && o.source === source)!;
  g.asPlayer(p.player).chooseDeathReplacement(target, option.id);
  settle(g);
}
function basic(id = mord, extra: PlayerFixture = {}) {
  return setup(
    { hand: [killSpell, killSpell] },
    {
      ...extra,
      board: [
        { cardId: id, location: "battlefield:0", damage: 2, buff: 1 },
        { cardId: unit },
        ...(extra.board ?? []),
      ],
    },
  );
}
describe("Mordekaiser, Twice Slain", () => {
  it.each([mord, "rad-020a-167"])(
    "%s replaces its own death by killing a friendly unit and recalling exhausted and healed",
    (id) => {
      const g = basic(id),
        source = g.id("p2", id, "board"),
        fodder = g.id("p2", unit, "board"),
        version = g.state.cards[source].version;
      cast(g, killSpell, source);
      sacrifice(g, [fodder]);
      expect(g.state.cards[source]).toMatchObject({
        zone: "board",
        location: "p2:base",
        damage: 0,
        ready: false,
        buff: 1,
        version,
      });
      expect(g.state.cards[fodder].zone).toBe("trash");
      expect(g.state.players.p2.unitsDiedThisTurn).toBe(1);
      expect(g.state.events.filter((e) => e.type === "died" && e.card === source)).toHaveLength(0);
    },
  );
  it("offers only friendly units, including itself, and rejects enemy units, gear, and multiple payments", () => {
    const g = basic(mord, { board: [{ cardId: hourglass }] }),
      source = g.id("p2", mord, "board");
    cast(g, killSpell, source);
    choose(g, source, source);
    const p = g.state.prompt;
    if (p?.type !== "cards") throw new Error("Expected sacrifice");
    expect(p.options.sort()).toEqual([source, g.id("p2", unit, "board")].sort());
    const before = g.state;
    g.playerTwo.expectFailure({ type: "chooseCards", cards: [g.id("p2", hourglass, "board")] });
    g.playerTwo.expectFailure({ type: "chooseCards", cards: p.options });
    expect(g.state).toEqual(before);
    sacrifice(g, []);
    expect(g.state.cards[source].location).toBe("p2:base");
    expect(g.ids("p2", hourglass, "trash")).toHaveLength(1);
    expect(g.state.cards[source].usedAbilities ?? []).toEqual([]);
  });
  it("allows declining and dying without sacrificing another unit", () => {
    const g = basic(),
      source = g.id("p2", mord, "board"),
      fodder = g.id("p2", unit, "board");
    cast(g, killSpell, source);
    sacrifice(g, []);
    expect(g.state.cards[source].zone).toBe("trash");
    expect(g.state.cards[fodder].zone).toBe("board");
  });
  it("can sacrifice itself without recursively offering its own replacement", () => {
    const g = basic(),
      source = g.id("p2", mord, "board");
    cast(g, killSpell, source);
    sacrifice(g, [source]);
    expect(g.state.cards[source].zone).toBe("trash");
    expect(g.state.players.p2.unitsDiedThisTurn).toBe(1);
    expect(g.state.prompt).toBeUndefined();
  });
  it("does not replace another friendly unit's death", () => {
    const g = setup(
        { hand: [killSpell] },
        { board: [{ cardId: mord }, { cardId: unit, location: "battlefield:0" }] },
      ),
      fodder = g.id("p2", unit, "board");
    cast(g, killSpell, fodder);
    expect(g.state.cards[fodder].zone).toBe("trash");
    expect(g.state.prompt).toBeUndefined();
  });
  it("cannot save itself twice during the same turn", () => {
    const g = setup(
        { hand: ["ogn-128-298", "ogn-128-298"], board: [{ cardId: "ogn-088-298" }] },
        { board: [{ cardId: mord }, { cardId: unit }, { cardId: unit }] },
      ),
      source = g.id("p2", mord, "board"),
      big = g.id("p1", "ogn-088-298", "board");
    function fight() {
      g.energy("p1", 2);
      g.power("p1", runes.body, 1);
      g.playerOne.play(g.id("p1", "ogn-128-298", "hand"), { targets: [[big], [source]] });
      settle(g);
    }
    fight();
    sacrifice(g, [g.ids("p2", unit, "board")[0]]);
    fight();
    expect(g.state.cards[source].zone).toBe("trash");
    expect(g.ids("p2", unit, "board")).toHaveLength(1);
  });
  it("pays the sacrifice even if Hourglass replaces the sacrificed unit's death", () => {
    const g = basic(mord, { board: [{ cardId: hourglass }] }),
      source = g.id("p2", mord, "board"),
      fodder = g.id("p2", unit, "board");
    cast(g, killSpell, source);
    choose(g, source, source);
    sacrifice(g, [fodder]);
    expect(g.state.cards[source]).toMatchObject({
      zone: "board",
      ready: false,
      damage: 0,
      location: "p2:base",
    });
    expect(g.state.cards[fodder]).toMatchObject({
      zone: "board",
      ready: false,
      location: "p2:base",
    });
    expect(g.ids("p2", hourglass, "trash")).toHaveLength(1);
    expect(g.state.players.p2.unitsDiedThisTurn ?? 0).toBe(0);
    expect(g.state.cards[source].usedAbilities).toHaveLength(1);
  });
  it("restores the replacement on the next player's turn", () => {
    const g = setup(
        { hand: [killSpell] },
        {
          hand: [killSpell],
          board: [{ cardId: mord, location: "battlefield:0" }, { cardId: unit }, { cardId: unit }],
        },
      ),
      source = g.id("p2", mord, "board");
    cast(g, killSpell, source);
    sacrifice(g, [g.ids("p2", unit, "board")[0]]);
    expect(g.state.cards[source].usedAbilities).toHaveLength(1);
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.cards[source].usedAbilities).toEqual([]);
    g.playerTwo.move([source], "battlefield:0");
    g.pass();
    g.pass();
    settle(g);
    const cost = getGameplayCard(killSpell).cost;
    g.energy("p2", cost.energy);
    g.power("p2", runes[cost.domains[0] ?? "fury"], cost.power);
    g.playerTwo.play(g.id("p2", killSpell, "hand"), { targets: [[source]] });
    settle(g);
    sacrifice(g, [g.ids("p2", unit, "board")[0]]);
    expect(g.state.cards[source]).toMatchObject({
      zone: "board",
      ready: false,
      location: "p2:base",
    });
  });
  it("refreshes the limit when the card leaves and reenters play in the same turn", () => {
    const fight = "ogn-128-298",
      retreat = "ogn-104-298",
      g = setup(
        {
          hand: [fight, fight, retreat],
          board: [{ cardId: mord }, { cardId: unit }, { cardId: unit }],
        },
        { board: [{ cardId: "ogn-088-298" }] },
      ),
      source = g.id("p1", mord, "board"),
      enemy = g.id("p2", "ogn-088-298", "board"),
      version = g.state.cards[source].version;
    function fightIt() {
      const c = getGameplayCard(fight).cost;
      g.energy("p1", c.energy);
      g.power("p1", runes[c.domains[0]], c.power);
      g.playerOne.play(g.id("p1", fight, "hand"), { targets: [[source], [enemy]] });
      settle(g);
    }
    fightIt();
    sacrifice(g, [g.ids("p1", unit, "board")[0]]);
    expect(g.state.cards[source].usedAbilities).toHaveLength(1);
    cast(g, retreat, source);
    expect(g.state.cards[source].zone).toBe("hand");
    g.energy("p1", 7);
    g.power("p1", runes.fury, 1);
    g.playerOne.play(source);
    settle(g);
    expect(g.state.cards[source].version).toBeGreaterThan(version);
    expect(g.state.cards[source].usedAbilities).toEqual([]);
    fightIt();
    sacrifice(g, [g.ids("p1", unit, "board")[0]]);
    expect(g.state.cards[source]).toMatchObject({ zone: "board", ready: false, damage: 0 });
  });
  it("can sacrifice a unit already due to die simultaneously without counting its death twice", () => {
    const wipe = "unl-180-219",
      g = setup({ hand: [wipe] }, { board: [{ cardId: mord }, { cardId: unit }] }),
      source = g.id("p2", mord, "board"),
      fodder = g.id("p2", unit, "board");
    const cost = getGameplayCard(wipe).cost;
    g.energy("p1", cost.energy);
    g.power("p1", runes.order, cost.power);
    g.playerOne.play(g.id("p1", wipe, "hand"));
    settle(g);
    sacrifice(g, [fodder]);
    expect(g.state.cards[source]).toMatchObject({
      zone: "board",
      ready: false,
      location: "p2:base",
    });
    expect(g.state.cards[fodder].zone).toBe("trash");
    expect(g.state.players.p2.unitsDiedThisTurn).toBe(1);
  });
  it("recalls a borrowed Mordekaiser to its controller's base", () => {
    const g = setup(
        { hand: [killSpell] },
        { board: [{ cardId: mord, owner: "p1", location: "battlefield:0" }, { cardId: unit }] },
      ),
      source = g.id("p2", mord, "board");
    cast(g, killSpell, source);
    sacrifice(g, [g.id("p2", unit, "board")]);
    expect(g.state.cards[source]).toMatchObject({
      owner: "p1",
      controller: "p2",
      location: "p2:base",
      ready: false,
    });
  });
  it.each([false, true])(
    "supports printed Accelerate paid=%s and Assault 3 in combat",
    (accelerate) => {
      const g = setup({ hand: [mord] }, { board: [{ cardId: unit, location: "battlefield:0" }] }),
        source = g.id("p1", mord, "hand");
      g.energy("p1", accelerate ? 8 : 7);
      g.power("p1", runes.fury, accelerate ? 2 : 1);
      g.playerOne.play(source, { accelerate });
      settle(g);
      expect(g.state.cards[source].ready).toBe(accelerate);
      expect(keyword(g.state, g.state.cards[source], "assault")).toBe(3);
      expect(might(g.state, g.state.cards[source])).toBe(5);
      if (accelerate) {
        g.playerOne.move([source], "battlefield:0");
        expect(might(g.state, g.state.cards[source])).toBe(8);
      }
    },
  );
});

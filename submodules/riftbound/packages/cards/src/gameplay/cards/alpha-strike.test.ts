import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  projectGame,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";

const crab = "unl-053-219",
  alpha = "unl-192-219",
  small = "ogn-044-298",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  frigid = "sfd-066-221",
  recruit = "ogn-271-298",
  portal = "sfd-078-221";
const runes = testRunes;
const resources = () => runeBoard(12);
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  if (game.state.priority !== player) game.pass();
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
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}

function start(game: RiftboundTestEngine, source: string, targets: string[]) {
  fund(game, alpha);
  game.playerOne.play(game.id("p1", alpha), { targets: [[source], targets] });
}
function split(game: RiftboundTestEngine, allocations: Record<string, number>) {
  game.playerOne.assignSplitDamage(allocations);
  game.settle({ triggerOrder: "listed" });
}
describe("Alpha Strike", () => {
  it("splits current Might across battlefields and queues a separate XP trigger per actual kill", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: unit }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    );
    const source = game.id("p1", unit, "board"),
      victims = game.ids("p2", small, "board");
    start(game, source, victims);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "splitDamage",
      amount: 4,
      targets: victims,
      source: { id: source },
    });
    expect(game.playerOne.state.xp).toBe(0);
    game.playerOne.assignSplitDamage({ [victims[0]]: 2, [victims[1]]: 2 });
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.state.prompt).toMatchObject({ type: "orderTriggers", player: "p1" });
    if (game.state.prompt?.type !== "orderTriggers") throw new Error("Missing XP triggers");
    expect(game.state.prompt.ids).toHaveLength(2);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(2);
    for (const id of victims) {
      expect(game.card(id).zone).toBe("trash");
      expect(game.state.events.find((e) => e.type === "killed" && e.card === id)).toMatchObject({
        source,
        actor: "p1",
        spell: false,
      });
    }
  });
  it("charges Deflect for each chosen enemy before allocating damage", () => {
    const bird = "unl-t02";
    const game = setup(
      { hand: [alpha], board: [{ cardId: unit }] },
      {
        board: [
          { cardId: bird, location: "battlefield:0" },
          { cardId: bird, location: "battlefield:1" },
        ],
      },
    );
    const victims = game.ids("p2", bird, "board");
    fund(game, alpha);
    const action = {
      type: "play" as const,
      card: game.id("p1", alpha),
      targets: [[game.id("p1", unit, "board")], victims],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.body, 2);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    split(game, { [victims[0]]: 2, [victims[1]]: 2 });
    expect(game.playerOne.state.xp).toBe(2);
  });
  it("cannot damage an unchosen enemy, a friendly unit, or a unit at base", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: unit }] },
      {
        board: [
          { cardId: small },
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    );
    const source = game.id("p1", unit, "board"),
      [base, a, b] = game.ids("p2", small, "board");
    fund(game, alpha);
    for (const wrong of [base, source])
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", alpha),
        targets: [[source], [wrong]],
      });
    game.playerOne.play(game.id("p1", alpha), { targets: [[source], [a]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "assignSplitDamage", allocations: { [b]: 4 } });
    split(game, { [a]: 4 });
    expect(game.card(b)).toMatchObject({ zone: "board", damage: 0 });
  });
  it("gains no XP for damage that does not kill", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", big);
    start(game, game.id("p1", unit, "board"), [enemy]);
    game.settle({ triggerOrder: "listed" });
    split(game, { [enemy]: 4 });
    expect(game.card(enemy)).toMatchObject({ zone: "board", damage: 4 });
    expect(game.playerOne.state.xp).toBe(0);
  });
  it("limits initial enemy choices to the source unit's Might atomically", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: small }, { cardId: "ogs-001-024" }] },
      {
        board: Array.from({ length: 3 }, () => ({
          cardId: recruit,
          location: "battlefield:0" as const,
        })),
      },
    );
    fund(game, alpha);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", alpha),
      targets: [[game.id("p1", small, "board")], game.ids("p2", recruit, "board")],
    });
    expect(game.state).toEqual(before);
  });
  it("uses higher Might gained in response without adding new targets", () => {
    const game = setup(
      { hand: [alpha, discipline], board: [{ cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const source = game.id("p1", small, "board"),
      enemy = game.id("p2", unit, "board");
    start(game, source, [enemy]);
    cast(game, discipline, [[source]]);
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", amount: 4 });
    split(game, { [enemy]: 4 });
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("retains the maximum possible recipients when Might drops before resolution", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: unit }] },
      {
        hand: [frigid],
        board: Array.from({ length: 4 }, () => ({
          cardId: recruit,
          location: "battlefield:0" as const,
        })),
      },
    );
    const source = game.id("p1", unit, "board"),
      victims = game.ids("p2", recruit, "board");
    start(game, source, victims);
    cast(game, frigid, [[source]], "p2");
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", amount: 2 });
    const before = game.state;
    game.playerOne.expectFailure({ type: "assignSplitDamage", allocations: { [victims[0]]: 2 } });
    expect(game.state).toEqual(before);
    split(game, { [victims[0]]: 1, [victims[2]]: 1 });
    expect(game.playerOne.state.xp).toBe(2);
    expect(game.card(victims[1]).zone).toBe("board");
    expect(game.card(victims[3]).zone).toBe("board");
  });
  it("deals no damage when the chosen unit's Might falls to zero", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: small }] },
      { hand: [frigid], board: [{ cardId: recruit, location: "battlefield:0" }] },
    );
    const source = game.id("p1", small, "board"),
      enemy = game.id("p2", recruit);
    start(game, source, [enemy]);
    cast(game, frigid, [[source]], "p2");
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(enemy)).toMatchObject({ zone: "board", damage: 0 });
    expect(game.playerOne.state.xp).toBe(0);
  });
  it("can choose a zero-Might source with no damage recipients", () => {
    const game = setup({ hand: [alpha], board: [{ cardId: crab }] });
    start(game, game.id("p1", crab), []);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.card(game.id("p1", alpha)).zone).toBe("trash");
  });
  it("does not deal damage when its source becomes a mistarget", () => {
    const game = setup(
      { hand: [alpha, retreat], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const source = game.id("p1", unit, "board"),
      enemy = game.id("p2", small, "board");
    start(game, source, [enemy]);
    cast(game, retreat, [[source]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(enemy)).toMatchObject({ zone: "board", damage: 0 });
    expect(game.playerOne.state.xp).toBe(0);
  });
  it("reallocates damage among remaining legal enemies after a target leaves", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: unit }] },
      {
        hand: [retreat],
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    );
    const victims = game.ids("p2", small, "board");
    start(game, game.id("p1", unit, "board"), victims);
    cast(game, retreat, [[victims[0]]], "p2");
    expect(game.state.prompt).toMatchObject({
      type: "splitDamage",
      targets: [victims[1]],
      amount: 4,
    });
    split(game, { [victims[1]]: 4 });
    expect(game.playerOne.state.xp).toBe(1);
    expect(game.card(victims[0]).zone).toBe("hand");
  });
  it("does not apply spell bonus damage or trigger spell-kill recovery", () => {
    const game = setup(
      {
        hand: [alpha],
        trash: ["ogn-037-298"],
        board: [{ cardId: unit }, { cardId: "ogs-001-024" }],
      },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
      "ogn-296-298",
    );
    const enemy = game.id("p2", unit, "board");
    start(game, game.id("p1", unit, "board"), [enemy]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "splitDamage", amount: 4 });
    split(game, { [enemy]: 4 });
    expect(game.playerOne.state.xp).toBe(1);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", "ogn-037-298")).zone).toBe("trash");
  });
  it("unit damage bypasses Unyielding Spirit's spell/ability prevention", () => {
    const protect = "ogn-145-298";
    const game = setup(
      { hand: [alpha], board: [{ cardId: unit }] },
      { hand: [protect], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", small, "board");
    start(game, game.id("p1", unit, "board"), [enemy]);
    cast(game, protect, [], "p2");
    split(game, { [enemy]: 4 });
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("does not award XP for a death replaced by Hourglass", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }, { cardId: "ogn-077-298" }] },
    );
    const enemy = game.id("p2", small, "board");
    start(game, game.id("p1", unit, "board"), [enemy]);
    game.settle({ triggerOrder: "listed" });
    split(game, { [enemy]: 4 });
    expect(game.card(enemy)).toMatchObject({
      zone: "board",
      location: "p2:base",
      damage: 0,
      ready: false,
    });
    expect(game.playerOne.state.xp).toBe(0);
  });
  it("keeps each repeated execution's source, target cap and kill reward separate", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: small }, { cardId: unit }, { cardId: portal }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: recruit, location: "battlefield:1" },
          { cardId: recruit, location: "battlefield:1" },
          { cardId: recruit, location: "battlefield:1" },
        ],
      },
    );
    const source1 = game.id("p1", small, "board"),
      source2 = game.id("p1", unit, "board"),
      enemy1 = game.id("p2", small, "board"),
      enemies2 = game.ids("p2", recruit, "board");
    game.playerOne.power(runes.body);
    game.playerOne.activate(game.id("p1", portal), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(6);
    game.playerOne.power(runes.calm, 2);
    game.playerOne.play(game.id("p1", alpha), {
      repeat: [0],
      targets: [[source1], [enemy1], [source2], enemies2],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "splitDamage",
      amount: 2,
      source: { id: source1 },
    });
    split(game, { [enemy1]: 2 });
    expect(game.state.prompt).toMatchObject({
      type: "splitDamage",
      amount: 4,
      source: { id: source2 },
    });
    split(game, { [enemies2[0]]: 2, [enemies2[1]]: 1, [enemies2[2]]: 1 });
    expect(game.playerOne.state.xp).toBe(4);
  });
  it("restores the unit source and pending allocation from JSON", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const source = game.id("p1", unit, "board"),
      enemy = game.id("p2", small, "board");
    start(game, source, [enemy]);
    game.settle({ triggerOrder: "listed" });
    const action = { type: "assignSplitDamage" as const, allocations: { [enemy]: 4 } };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(restored.ok).toBe(true);
    expect(restored.state).toEqual(game.state);
    expect(
      restored.state.events.find((e) => e.type === "damage" && e.card === enemy),
    ).toMatchObject({ source, amount: 4 });
    expect(projectGame(restored.state, "p2").chain).toHaveLength(1);
  });
  it("suggests only affordable executable target groups with the correct dynamic cap", () => {
    const game = setup(
      { hand: [alpha], board: [{ cardId: small }] },
      {
        board: Array.from({ length: 3 }, () => ({
          cardId: recruit,
          location: "battlefield:0" as const,
        })),
      },
    );
    fund(game, alpha);
    const actions = [...suggestedActions(game.state, "p1")].filter(
      (a) => a.type === "play" && a.card === game.id("p1", alpha),
    );
    expect(actions.length).toBeGreaterThan(1);
    for (const action of actions) {
      if (action.type !== "play") throw new Error("Wrong action");
      expect(action.targets?.[1].length ?? 0).toBeLessThanOrEqual(2);
      expect(game.attempt("p1", action).ok).toBe(true);
    }
  });
});

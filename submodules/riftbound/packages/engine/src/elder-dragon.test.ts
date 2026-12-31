import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { applyAction, projectGame, RiftboundTestEngine } from "./index.ts";
import type { Action, PlayerFixture, PlayerId } from "./index.ts";
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
// Core 142.3–4 and 418.6.b.4 distinguish marked damage from its responsible player.
const elder = "unl-118-219",
  mech = "ogn-088-298",
  guard = "ogn-219-298";
const flurry = "ogn-133-298",
  prevention = "sfd-194-221",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture = {}, fields = ["ogn-278-298", "ogn-297-298"]) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  play(game, cardId, targets, player);
  game.resolveChain();
}
function resume(game: RiftboundTestEngine, player: PlayerId, action: Action) {
  const result = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
  game.act(player, action);
  expect(JSON.parse(JSON.stringify(result))).toEqual(
    JSON.parse(JSON.stringify({ ok: true, state: game.state })),
  );
}
function targets(game: RiftboundTestEngine, ids: string[]) {
  return ["p1:base", "p2:base", ...game.state.battlefields.map((f) => f.id)].map((location) =>
    ids.filter((id) => game.state.cards[id].location === location),
  );
}
function choose(game: RiftboundTestEngine, ids: string[] = []) {
  game.act("p1", { type: "chooseTargets", targets: targets(game, ids) });
}
function basic(hand: string[] = [], ownHand: string[] = []) {
  return setup(
    { hand: [elder, ...ownHand] },
    {
      hand,
      board: [
        { cardId: mech },
        { cardId: mech, location: "battlefield:0" },
        { cardId: mech, location: "battlefield:1" },
      ],
    },
  );
}
describe("Elder Dragon's independent location targets", () => {
  it("includes an additional Baron Pit as an independent location", () => {
    const game = setup(
      { hand: [elder] },
      { board: [{ cardId: mech, location: "battlefield:2" }] },
      ["ogn-278-298", "ogn-297-298", "unl-t01"],
    );
    const enemy = game.id("p2", mech);
    play(game, elder);
    const chosen = targets(game, [enemy]);
    expect(chosen).toEqual([[], [], [], [], [enemy]]);
    resume(game, "p1", { type: "chooseTargets", targets: chosen });
    game.resolveChain();
    expect(game.state.cards[enemy].zone).toBe("trash");
    expect(game.state.events.filter((e) => e.type === "damage").map((e) => e.card)).toEqual([
      enemy,
    ]);
  });
  it("Counter Strike prevents all marked damage and saves its target from Elder's play effect", () => {
    const game = basic([prevention]),
      ids = game.ids("p2", mech, "board"),
      protectedUnit = ids[1];
    play(game, elder);
    choose(game, ids);
    expect(ids.every((id) => game.state.cards[id].damage === 0)).toBe(true);
    game.pass();
    cast(game, prevention, [[protectedUnit]], "p2");
    expect(game.state.cards[protectedUnit]).toMatchObject({ zone: "board", damage: 0 });
    expect(game.state.cards[protectedUnit].damageBy ?? {}).toEqual({});
    expect([ids[0], ids[2]].every((id) => game.state.cards[id].zone === "trash")).toBe(true);
    expect(game.state.events.filter((e) => e.type === "damage").map((e) => e.amount)).toEqual([
      1, 1,
    ]);
  });
  it("Flash invalidates both moved battlefield targets but preserves the original base target", () => {
    const game = basic(["ogs-011-024"]),
      ids = game.ids("p2", mech, "board");
    play(game, elder);
    choose(game, ids);
    game.pass();
    fund(game, "ogs-011-024", "p2");
    resume(game, "p2", {
      type: "play",
      card: game.id("p2", "ogs-011-024"),
      targets: [[ids[1], ids[2]]],
    });
    game.resolveChain();
    expect(game.state.cards[ids[0]].zone).toBe("trash");
    for (const id of ids.slice(1))
      expect(game.state.cards[id]).toMatchObject({ zone: "board", location: "p2:base", damage: 0 });
    expect(game.state.events.filter((e) => e.type === "damage").map((e) => e.card)).toEqual([
      ids[0],
    ]);
  });
  it("rejects two units at one location, friendly units, and wrong slots while allowing zero targets", () => {
    const game = setup(
      { hand: [elder], board: [{ cardId: guard }] },
      { board: [{ cardId: mech }, { cardId: mech }] },
    );
    play(game, elder);
    const ids = game.ids("p2", mech, "board"),
      own = game.id("p1", guard, "board");
    for (const chosen of [
      [[], ids, [], []],
      [[own], [], [], []],
      [[], [], [ids[0]], []],
    ]) {
      const before = game.state;
      expect(game.attempt("p1", { type: "chooseTargets", targets: chosen }).ok).toBe(false);
      expect(game.state).toEqual(before);
    }
    choose(game);
    game.resolveChain();
    expect(game.state.events.some((e) => e.type === "damage")).toBe(false);
  });
  it("returning Elder leaves its finalized play ability intact but removes lethal one-damage", () => {
    const game = basic([], [retreat]),
      ids = game.ids("p2", mech, "board");
    play(game, elder);
    const source = game.id("p1", elder, "board");
    choose(game, ids);
    cast(game, retreat, [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
    for (const id of ids)
      expect(game.state.cards[id]).toMatchObject({ zone: "board", damage: 1, damageBy: { p1: 1 } });
  });
  it("requires Deflect payment before finalizing an optional enemy target", () => {
    const game = setup({ hand: [elder] }, { board: [{ cardId: "ogn-013-298" }] }),
      enemy = game.id("p2", "ogn-013-298");
    play(game, elder);
    const chosen = targets(game, [enemy]),
      before = game.state;
    expect(game.attempt("p1", { type: "chooseTargets", targets: chosen }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.order);
    resume(game, "p1", { type: "chooseTargets", targets: chosen });
    game.resolveChain();
    expect(game.state.cards[enemy].zone).toBe("trash");
  });
});
describe("Elder Dragon's lethal damage definition", () => {
  it("Hourglass heals lethal one-damage and clears its responsible player", () => {
    const hourglass = "ogn-077-298";
    const game = setup(
      { hand: [flurry], board: [{ cardId: elder }] },
      { board: [{ cardId: hourglass }, { cardId: mech, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", mech),
      gear = game.id("p2", hourglass);
    cast(game, flurry);
    expect(game.state.cards[enemy]).toMatchObject({
      zone: "board",
      location: "p2:base",
      ready: false,
      damage: 0,
    });
    expect(game.state.cards[enemy].damageBy ?? {}).toEqual({});
    expect(game.state.cards[gear].zone).toBe("trash");
    expect(game.state.events.some((e) => e.type === "killed" && e.card === enemy)).toBe(false);
  });
  it("Janna's healing removes previous damage attribution before Elder enters", () => {
    const janna = "sfd-053-221",
      discipline = "ogn-058-298";
    const game = setup(
      { hand: [flurry, discipline, elder], board: [{ cardId: guard }] },
      { hand: [janna], board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", mech);
    cast(game, flurry);
    expect(game.state.cards[enemy].damageBy).toEqual({ p1: 1 });
    play(game, discipline, [[game.id("p1", guard, "board")]]);
    game.pass();
    fund(game, janna, "p2");
    game.act("p2", { type: "play", card: game.id("p2", janna), location: "battlefield:0" });
    game.act("p2", { type: "chooseTargets", targets: [[]] });
    game.resolveChain();
    expect(game.state.cards[enemy].damageBy ?? {}).toEqual({});
    play(game, elder);
    choose(game);
    game.resolveChain();
    expect(game.state.cards[enemy]).toMatchObject({ zone: "board", damage: 0 });
  });
  it("returning a damaged unit to hand clears its damage and attribution", () => {
    const discipline = "ogn-058-298";
    const game = setup(
      { hand: [flurry, discipline], board: [{ cardId: guard }] },
      { hand: [retreat], board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", mech);
    cast(game, flurry);
    expect(game.state.cards[enemy].damageBy).toEqual({ p1: 1 });
    play(game, discipline, [[game.id("p1", guard, "board")]]);
    game.pass();
    cast(game, retreat, [[enemy]], "p2");
    expect(game.state.cards[enemy]).toMatchObject({ zone: "hand", damage: 0 });
    expect(game.state.cards[enemy].damageBy ?? {}).toEqual({});
  });
  it.each(["p1", "p2"] as const)(
    "earlier damage marked by %s remains attributed when Elder enters",
    (marker) => {
      const game = setup(
        {
          hand: [elder, flurry, "ogn-058-298"],
          board: [{ cardId: guard, location: "battlefield:1" }],
        },
        { hand: [flurry], board: [{ cardId: mech, location: "battlefield:0" }] },
      );
      const enemy = game.id("p2", mech),
        own = game.id("p1", guard, "board");
      if (marker === "p1") cast(game, flurry);
      else {
        play(game, "ogn-058-298", [[own]]);
        game.pass();
        cast(game, flurry, [], "p2");
      }
      expect(game.state.cards[enemy]).toMatchObject({ damage: 1, damageBy: { [marker]: 1 } });
      expect(projectGame(game.state, "p2").cards.find((c) => c.id === enemy)?.damageBy).toEqual({
        [marker]: 1,
      });
      play(game, elder);
      expect(game.state.cards[enemy].zone).toBe(marker === "p1" ? "trash" : "board");
      choose(game);
      game.resolveChain();
      expect(game.state.cards[own].zone).toBe("board");
      if (marker === "p2") expect(game.state.cards[enemy].damage).toBe(1);
    },
  );
  it("assigns one lethal combat damage before advancing to each next enemy", () => {
    const game = setup(
      { board: [{ cardId: elder }, { cardId: guard }] },
      {
        board: Array.from({ length: 3 }, () => ({
          cardId: mech,
          location: "battlefield:0" as const,
        })),
      },
    );
    const attacker = game.id("p1", guard, "board"),
      enemies = game.ids("p2", mech, "board");
    game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
    game.pass();
    game.pass();
    resume(game, "p1", { type: "assignDamage", order: enemies });
    expect(Object.values(game.state.showdown!.assignments.p1!)).toEqual([1, 1, 2]);
    game.act("p2", { type: "assignDamage", order: [attacker] });
    game.resolveChain();
    expect(enemies.every((id) => game.state.cards[id].zone === "trash")).toBe(true);
    expect(
      game.state.events
        .filter((e) => e.type === "combatDamage" && enemies.includes(e.card!))
        .map((e) => e.amount),
    ).toEqual([1, 1, 2]);
  });
  it("a full prevention shield receives the whole combat pool before later enemies", () => {
    const game = setup(
      { board: [{ cardId: elder }, { cardId: guard }] },
      {
        hand: [prevention],
        board: [
          { cardId: mech, location: "battlefield:0" },
          { cardId: mech, location: "battlefield:0" },
        ],
      },
    );
    const attacker = game.id("p1", guard, "board"),
      enemies = game.ids("p2", mech, "board");
    game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
    game.pass();
    cast(game, prevention, [[enemies[0]]], "p2");
    game.pass();
    game.pass();
    game.act("p1", { type: "assignDamage", order: enemies });
    expect(Object.values(game.state.showdown!.assignments.p1!)).toEqual([0, 0]);
    game.act("p2", { type: "assignDamage", order: [attacker] });
    game.resolveChain();
    for (const id of enemies)
      expect(game.state.cards[id]).toMatchObject({ zone: "board", damage: 0 });
  });
  it("Challenge attributes each unit's damage to its controller instead of the spell caster", () => {
    const game = setup(
      { hand: ["ogn-128-298"], board: [{ cardId: mech }] },
      { board: [{ cardId: elder }, { cardId: guard }] },
    );
    const own = game.id("p1", mech),
      enemy = game.id("p2", guard, "board");
    cast(game, "ogn-128-298", [[own], [enemy]]);
    expect(game.state.cards[own].zone).toBe("trash");
    expect(game.state.cards[enemy].zone).toBe("trash");
    expect(
      game.state.events
        .filter((e) => e.type === "damage")
        .map((e) => e.amount)
        .sort((a, b) => a! - b!),
    ).toEqual([4, 8]);
    const hits = game.state.events.filter((event) => event.type === "damage");
    expect(hits).toHaveLength(2);
    expect(hits[0]!.damageBatch).toBeGreaterThan(0);
    expect(hits[1]!.damageBatch).toBe(hits[0]!.damageBatch);
  });
  it("returning Elder in response removes its lethal modification before new damage", () => {
    const game = setup(
      { hand: [flurry, retreat], board: [{ cardId: elder }] },
      { board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", mech),
      source = game.id("p1", elder);
    play(game, flurry);
    cast(game, retreat, [[source]]);
    expect(game.state.cards[enemy]).toMatchObject({
      zone: "board",
      damage: 1,
      damageBy: { p1: 1 },
    });
  });
  it("turn-end healing clears old attribution before the next Elder enters", () => {
    const game = setup(
        { hand: [flurry, elder] },
        { board: [{ cardId: mech, location: "battlefield:0" }] },
      ),
      enemy = game.id("p2", mech);
    cast(game, flurry);
    game.act("p1", { type: "endTurn" });
    expect(game.state.cards[enemy].damage).toBe(0);
    expect(game.state.cards[enemy].damageBy ?? {}).toEqual({});
    game.act("p2", { type: "endTurn" });
    play(game, elder);
    choose(game);
    game.resolveChain();
    expect(game.state.cards[enemy]).toMatchObject({ zone: "board", damage: 0 });
  });
  it("combat healing clears attributed damage before a later Elder enters", () => {
    const game = setup(
      { hand: [elder], board: [{ cardId: guard }] },
      { board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", guard, "board"),
      enemy = game.id("p2", mech);
    game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
    game.pass();
    game.pass();
    game.act("p1", { type: "assignDamage", order: [enemy] });
    game.act("p2", { type: "assignDamage", order: [attacker] });
    game.resolveChain();
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "combatDamage", card: enemy, amount: 4 }),
    );
    expect(game.state.cards[enemy].damageBy ?? {}).toEqual({});
    play(game, elder);
    choose(game);
    game.resolveChain();
    expect(game.state.cards[enemy]).toMatchObject({ zone: "board", damage: 0 });
  });
});

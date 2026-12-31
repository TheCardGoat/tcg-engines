import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { PlayerId, PlayerFixture, Location } from "./index.ts";

const enforcer = "unl-187-219",
  guard = "ogn-219-298",
  recruit = "ogn-271-298",
  retreat = "ogn-104-298",
  wind = "ogn-173-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(
  player: PlayerId = "p1",
  legend = enforcer,
  options: { enemyBuff?: number; neutral?: boolean } = {},
) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 5 }, () => ({ cardId })));
  const own: PlayerFixture = {
      legend,
      hand: [retreat, wind],
      board: [...resources(), { cardId: guard }, { cardId: guard }],
    },
    enemy: PlayerFixture = {
      legend: enforcer,
      board: [
        ...resources(),
        { cardId: guard, ready: false },
        ...(options.neutral
          ? []
          : ([
              { cardId: recruit, location: "battlefield:0", buff: options.enemyBuff ?? 0 },
              { cardId: recruit, location: "battlefield:1", buff: options.enemyBuff ?? 0 },
            ] satisfies NonNullable<PlayerFixture["board"]>)),
      ],
    },
    game = new RiftboundTestEngine(
      player === "p1" ? { p1: own, p2: enemy } : { p1: enemy, p2: own },
      ["ogn-297-298", "ogn-297-298"],
    );
  if (player === "p2") game.act("p1", { type: "endTurn" });
  return game;
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const state = game.state;
    if (state.prompt || !state.chain.length) return;
    game.pass();
  }
  throw new Error("Unsettled chain");
}
function fight(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
  for (let i = 0; i < 2; i++) {
    const prompt = game.state.prompt;
    if (prompt?.type !== "damage") throw new Error("Missing damage assignment");
    game.act(prompt.player, { type: "assignDamage", order: prompt.targets });
  }
  settle(game);
}
function conquer(
  game: RiftboundTestEngine,
  player: PlayerId = "p1",
  index = 0,
  destination: Location = "battlefield:0",
) {
  const attacker = game.ids(player, guard, "board")[index];
  game.act(player, { type: "move", cards: [attacker], destination });
  fight(game);
  return attacker;
}
function fund(game: RiftboundTestEngine, player: PlayerId, cardId: string) {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}

// Unleashed FAQ: trigger condition, extra condition, optional decision, then cost.
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
describe("Piltover Enforcer's conditional conquer trigger", () => {
  for (const player of ["p1", "p2"] as const)
    it.each([enforcer, "unl-229-219", "unl-229-star-219"])(
      `${player}'s %s exhausts during finalization and readies its chosen unit on resolution`,
      (legend) => {
        const game = setup(player, legend),
          attacker = conquer(game, player),
          source = game.id(player, legend, "legend"),
          opponent = player === "p1" ? "p2" : "p1";
        expect(game.state.showdown?.excessDamage?.[player]).toBe(3);
        expect(game.state.prompt).toMatchObject({
          type: "targets",
          player,
          trigger: { source: { id: source } },
        });
        expect(game.state.cards[source].ready).toBe(true);
        const before = JSON.parse(JSON.stringify(game.state)),
          action = { type: "chooseTargets" as const, targets: [[attacker]] },
          resumed = applyAction(before, player, action);
        game.act(player, action);
        expect(resumed.state).toEqual(game.state);
        expect(game.state.cards[source].ready).toBe(false);
        expect(game.state.cards[attacker].ready).toBe(false);
        expect(game.state.chain).toHaveLength(1);
        expect(game.state.triggers.some((trigger) => trigger.controller === opponent)).toBe(false);
        settle(game);
        expect(game.state.cards[attacker].ready).toBe(true);
        expect(game.state.cards[source].ready).toBe(false);
        expect(game.state.players[player].points).toBe(1);
      },
    );
  it("does not create a pending ability below three assigned excess damage", () => {
    const game = setup("p1", enforcer, { enemyBuff: 1 });
    const attacker = conquer(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", enforcer, "legend")].ready).toBe(true);
    expect(game.state.cards[attacker].ready).toBe(false);
    expect(game.state.players.p1.points).toBe(1);
  });
  it("does not treat a noncombat conquest as assigned excess damage", () => {
    const game = setup("p1", enforcer, { neutral: true }),
      attacker = game.ids("p1", guard, "board")[0];
    game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
    game.pass();
    game.pass();
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", enforcer, "legend")].ready).toBe(true);
    expect(game.state.players.p1.points).toBe(1);
  });
  it("declining spends neither the legend's readiness nor the unit's exhaustion", () => {
    const game = setup(),
      attacker = conquer(game),
      source = game.id("p1", enforcer, "legend");
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    expect(game.state.cards[source].ready).toBe(true);
    expect(game.state.cards[attacker].ready).toBe(false);
    expect(game.state.chain).toEqual([]);
  });
  it("can choose an enemy unit, because the effect does not require a friendly unit", () => {
    const game = setup(),
      enemy = game.id("p2", guard, "board");
    conquer(game);
    expect(game.state.cards[enemy].ready).toBe(false);
    game.act("p1", { type: "chooseTargets", targets: [[enemy]] });
    expect(game.state.cards[enemy].ready).toBe(false);
    settle(game);
    expect(game.state.cards[enemy].ready).toBe(true);
  });
  it("rejects non-unit targets without exhausting the legend or consuming its pending trigger", () => {
    const game = setup();
    conquer(game);
    const before = game.state;
    for (const target of [game.id("p1", runes.body, "board"), game.id("p1", enforcer, "legend")])
      expect(game.attempt("p1", { type: "chooseTargets", targets: [[target]] }).ok).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("does not refund the exhaust cost when its chosen unit leaves in response", () => {
    const game = setup(),
      attacker = conquer(game),
      source = game.id("p1", enforcer, "legend");
    game.act("p1", { type: "chooseTargets", targets: [[attacker]] });
    fund(game, "p1", retreat);
    game.act("p1", {
      type: "play",
      card: game.id("p1", retreat, "hand"),
      targets: [[attacker]],
    });
    settle(game);
    expect(game.state.cards[attacker].zone).toBe("hand");
    expect(game.state.cards[source].ready).toBe(false);
  });
  it("cannot pay the exhaust cost again for a second qualifying conquest that turn", () => {
    const game = setup(),
      first = conquer(game),
      source = game.id("p1", enforcer, "legend");
    game.act("p1", { type: "chooseTargets", targets: [[first]] });
    settle(game);
    const second = conquer(game, "p1", 1, "battlefield:1"),
      before = game.state;
    expect(game.state.prompt?.type).toBe("targets");
    expect(game.attempt("p1", { type: "chooseTargets", targets: [[second]] }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    expect(game.state.cards[source].ready).toBe(false);
    expect(game.state.players.p1.points).toBe(2);
  });
  it("allows a defender's excess damage when that defender conquers a previously neutral battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: guard }] },
        p2: {
          legend: enforcer,
          hand: [wind],
          board: [
            { cardId: guard, buff: 4 },
            ...Object.values(runes).flatMap((cardId) =>
              Array.from({ length: 4 }, () => ({ cardId })),
            ),
          ],
        },
      },
      ["ogn-297-298", "ogn-297-298"],
    );
    game.act("p1", {
      type: "move",
      cards: [game.id("p1", guard, "board")],
      destination: "battlefield:0",
    });
    game.pass();
    const defender = game.id("p2", guard, "board");
    fund(game, "p2", wind);
    game.act("p2", {
      type: "play",
      card: game.id("p2", wind, "hand"),
      targets: [[defender]],
      destinations: ["battlefield:0"],
    });
    settle(game);
    fight(game);
    expect(game.state.showdown?.excessDamage?.p2).toBe(4);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    game.act("p2", { type: "chooseTargets", targets: [[defender]] });
    settle(game);
    expect(game.state.battlefields[0].controller).toBe("p2");
    expect(game.state.players.p2.points).toBe(1);
    expect(game.state.cards[game.id("p2", enforcer, "legend")].ready).toBe(false);
  });
});

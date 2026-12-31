import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const death = "unl-186-219",
  small = "ogn-044-298",
  guard = "ogn-219-298";
const retreat = "ogn-104-298",
  flash = "ogs-011-024",
  discipline = "ogn-058-298",
  wall = "ogn-064-298";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { hand: [death], ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: {
        hand: [retreat, flash, discipline, wall],
        ...p2,
        board: [
          ...resources(),
          ...(p2.board ?? [
            { cardId: small, buff: 1, location: "battlefield:0" },
            { cardId: guard, location: "battlefield:1" },
          ]),
        ],
      },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets });
}
function accept(game: RiftboundTestEngine, payCost = true) {
  expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1", candidates: [] });
  const action = { type: "chooseTargets" as const, targets: [], payCost };
  const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
  game.act("p1", action);
  expect(restored).toEqual({ ok: true, state: game.state });
}
// Unleashed errata; current Core 359.3.e.12–14, 388.4, and 389.
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/
describe("Death from Below's conditional reflexive replay", () => {
  it.each(["fury", "chaos"] as const)(
    "requires a printed domain for the initial cast and accepts %s",
    (domain) => {
      const game = setup();
      const card = game.id("p1", death, "hand");
      const target = game.id("p2", small, "board");
      game.playerOne.energy(4);
      game.playerOne.power(runes.calm);
      const action = { type: "play" as const, card, targets: [[target]] };
      const before = game.state;
      expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: before });
      game.playerOne.power(runes[domain]);
      game.act("p1", action);
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.playerOne.state.power[domain]).toBe(0);
      expect(game.playerOne.state.power.calm).toBe(1);
      settle(game);
      expect(game.card(target).zone).toBe("trash");
    },
  );
  it("kills a 3-Might unit, then offers a separate replay that costs one Power of any domain", () => {
    const game = setup(),
      spell = game.id("p1", death),
      target = game.id("p2", small),
      next = game.id("p2", guard);
    expect(might(game.state, game.state.cards[target])).toBe(3);
    start(game, death, [[target]]);
    settle(game);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.players.p1).toMatchObject({ energy: 0, finalized: 1, played: 1 });
    expect(game.attempt("p2", { type: "chooseTargets", targets: [], payCost: true }).ok).toBe(
      false,
    );
    accept(game);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].spell).toBeUndefined();
    expect(game.state.cards[spell].zone).toBe("trash");
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    expect(game.state.cards[spell].zone).toBe("chain");
    const action = { type: "play" as const, card: spell, targets: [[next]] };
    const before = game.state;
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: before });
    game.power("p1", runes.calm);
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(restored).toEqual({ ok: true, state: game.state });
    expect(game.state.players.p1).toMatchObject({
      energy: 0,
      power: { calm: 0 },
      finalized: 2,
      played: 1,
    });
    settle(game);
    expect(game.state.cards[next].zone).toBe("trash");
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.played).toBe(2);
  });
  it("may decline without granting a lasting permission to play from trash", () => {
    const game = setup(),
      spell = game.id("p1", death);
    start(game, death, [[game.id("p2", small)]]);
    settle(game);
    accept(game, false);
    expect(game.state.chain).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    game.power("p1", runes.calm);
    expect(
      game.attempt("p1", { type: "play", card: spell, targets: [[game.id("p2", guard)]] }).ok,
    ).toBe(false);
  });
  it.each([0, 1, 2])("uses Might immediately before death, including %i buffs", (buff) => {
    const game = setup({}, { board: [{ cardId: small, buff, location: "battlefield:0" }] });
    start(game, death, [[game.id("p2", small)]]);
    settle(game);
    expect(game.state.cards[game.id("p2", small)].zone).toBe("trash");
    if (buff <= 1) accept(game, false);
    else expect(game.state.prompt).toBeUndefined();
  });
  it("a Might increase in response still allows the kill but prevents the replay", () => {
    const game = setup(),
      target = game.id("p2", small);
    start(game, death, [[target]]);
    start(game, discipline, [[target]], "p2");
    settle(game);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });
  it.each([flash, retreat])("does not create a replay when %s invalidates the kill", (response) => {
    const game = setup(),
      target = game.id("p2", small);
    start(game, death, [[target]]);
    start(game, response, [[target]], "p2");
    settle(game);
    expect(game.state.cards[target].zone).toBe(response === flash ? "board" : "hand");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.some((e) => e.type === "killed" && e.card === target)).toBe(false);
  });
  it("a countered original spell creates no reflexive replay", () => {
    const game = setup(),
      spell = game.id("p1", death),
      target = game.id("p2", small);
    start(game, death, [[target]]);
    start(game, wall, [[spell]], "p2");
    settle(game);
    expect(game.state.cards[target].zone).toBe("board");
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });
  it("the replayed spell can be countered independently", () => {
    const game = setup(),
      spell = game.id("p1", death),
      target = game.id("p2", guard);
    start(game, death, [[game.id("p2", small)]]);
    settle(game);
    accept(game);
    settle(game);
    game.power("p1", runes.body);
    game.act("p1", { type: "play", card: spell, targets: [[target]] });
    start(game, wall, [[spell]], "p2");
    settle(game);
    expect(game.state.cards[target].zone).toBe("board");
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1).toMatchObject({ finalized: 2, played: 1 });
  });
  it("checks a surviving 3-Might unit after Hourglass replaces its death", () => {
    const game = setup(
      {},
      { board: [{ cardId: small, buff: 1, location: "battlefield:0" }, { cardId: "ogn-077-298" }] },
    );
    const target = game.id("p2", small);
    start(game, death, [[target]]);
    settle(game);
    expect(game.state.cards[target]).toMatchObject({ zone: "board", location: "p2:base", buff: 1 });
    expect(game.state.cards[game.id("p2", "ogn-077-298")].zone).toBe("trash");
    accept(game, false);
  });
  it("can kill a friendly battlefield unit but rejects base, gear, and battlefield targets", () => {
    const game = setup(
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: guard },
          { cardId: "ogn-077-298" },
        ],
      },
      { board: [] },
    );
    game.energy("p1", 4);
    game.power("p1", runes.fury);
    for (const id of [game.id("p1", guard), game.id("p1", "ogn-077-298"), "battlefield:0"])
      expect(
        game.attempt("p1", { type: "play", card: game.id("p1", death), targets: [[id]] }).ok,
      ).toBe(false);
    const target = game.id("p1", small);
    game.act("p1", { type: "play", card: game.id("p1", death), targets: [[target]] });
    settle(game);
    // Friendly Hourglass also replaces this kill; the same linked check still applies.
    expect(game.state.cards[target].location).toBe("p1:base");
    accept(game, false);
  });
  it("can chain multiple paid replays, evaluating each victim separately", () => {
    const game = setup(
      {},
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
          { cardId: guard, location: "battlefield:1" },
        ],
      },
    );
    const [first, second] = game.ids("p2", small),
      spell = game.id("p1", death);
    start(game, death, [[first]]);
    settle(game);
    for (const target of [second, game.id("p2", guard)]) {
      accept(game);
      settle(game);
      game.power("p1", runes.order);
      game.act("p1", { type: "play", card: spell, targets: [[target]] });
      settle(game);
      expect(game.state.cards[target].zone).toBe("trash");
    }
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1).toMatchObject({ finalized: 3, played: 3 });
  });
  it("a stolen spell cannot replay itself from its owner's trash", () => {
    const rebuttal = "ven-152-166";
    const game = setup(
      {},
      { hand: [rebuttal], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const spell = game.id("p1", death),
      target = game.id("p2", small);
    start(game, death, [[target]]);
    start(game, rebuttal, [[spell]], "p2");
    settle(game);
    expect(game.state.prompt?.type).toBe("effectPayment");
    game.power("p2", runes.order);
    game.act("p2", { type: "payEffect", pay: true });
    settle(game);
    game.act("p2", { type: "keepChoices" });
    settle(game);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.players.p1.trash).toContain(spell);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    game.act("p2", { type: "chooseTargets", targets: [], payCost: true });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[spell]).toMatchObject({ zone: "trash", owner: "p1" });
    expect(game.state.chain).toEqual([]);
  });
  it("the alternative replay cost retains the new target's Deflect cost", () => {
    const protectedUnit = "ogn-013-298";
    const game = setup(
      {},
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: protectedUnit, location: "battlefield:1" },
        ],
      },
    );
    const spell = game.id("p1", death),
      target = game.id("p2", protectedUnit);
    start(game, death, [[game.id("p2", small)]]);
    settle(game);
    accept(game);
    settle(game);
    game.power("p1", runes.calm);
    const action = { type: "play" as const, card: spell, targets: [[target]] },
      before = game.state;
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: before });
    game.power("p1", runes.order);
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.energy).toBe(0);
    expect(Object.values(game.state.players.p1.power).reduce((a, b) => a + (b ?? 0), 0)).toBe(0);
    expect(game.state.cards[target].zone).toBe("trash");
    if (game.state.prompt) accept(game, false);
  });
  it("Repeat evaluates each victim independently rather than reusing a previous small victim", () => {
    const portal = "sfd-078-221",
      game = setup({ board: [{ cardId: portal }] });
    game.power("p1", runes.mind);
    game.act("p1", { type: "activate", card: game.id("p1", portal), ability: 0 });
    settle(game);
    game.energy("p1", 8);
    game.power("p1", runes.fury, 2);
    const first = game.id("p2", small),
      second = game.id("p2", guard);
    game.act("p1", {
      type: "play",
      card: game.id("p1", death),
      repeat: [0],
      targets: [[first], [second]],
    });
    settle(game);
    expect(game.state.cards[first].zone).toBe("trash");
    expect(game.state.cards[second].zone).toBe("trash");
    accept(game, false);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
  it("an older repeated reflexive ability cannot replay a new trash incarnation", () => {
    const portal = "sfd-078-221";
    const game = setup(
      { board: [{ cardId: portal }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
          { cardId: guard, location: "battlefield:1" },
        ],
      },
    );
    game.power("p1", runes.mind);
    game.act("p1", { type: "activate", card: game.id("p1", portal), ability: 0 });
    settle(game);
    const spell = game.id("p1", death),
      targets = game.ids("p2", small);
    game.energy("p1", 8);
    game.power("p1", runes.fury, 2);
    game.act("p1", { type: "play", card: spell, repeat: [0], targets: targets.map((id) => [id]) });
    settle(game);
    accept(game);
    accept(game);
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.power("p1", runes.calm);
    game.act("p1", { type: "play", card: spell, targets: [[game.id("p2", guard)]] });
    settle(game);
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(game.state.players.p1.finalized).toBe(2);
  });
});

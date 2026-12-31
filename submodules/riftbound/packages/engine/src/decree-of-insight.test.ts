import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  definition,
  keyword,
  might,
  suggestedActions,
} from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const decree = "ven-061-166",
  predator = "ogn-161-298",
  guard = "ogn-219-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298",
  portal = "sfd-078-221",
  wall = "ogn-064-298",
  mirror = "unl-200-219",
  rebuttal = "ven-152-166";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { hand: [decree], ...p1, board: [...resources(), ...(p1.board ?? [{ cardId: guard }])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [{ cardId: predator }])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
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
  const card = game.id(player, cardId, "hand");
  game.act(player, { type: "play", card, targets });
  return card;
}
// Core 766–767: only the specified payment ignores Deflect. The Body domain
// and enemy relation still apply both on finalization and on resolution.
// https://playriftbound.com/en-us/news/announcements/core-rules-vendetta-patch-notes/
describe("Decree of Insight's scoped Deflect exception", () => {
  it.each(["p2:base", "battlefield:0"] as const)(
    "pays only one Energy for a Deflect unit at %s and expires at turn end",
    (location) => {
      const game = setup({}, { board: [{ cardId: predator, location }] }),
        id = game.id("p2", predator, "board");
      start(game, decree, [[id]]);
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.players.p1.power).toEqual({});
      expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(1);
      game.resolveChain();
      expect(might(game.state, game.state.cards[id])).toBe(3);
      expect(game.state.cards[id].damage).toBe(0);
      game.act("p1", { type: "endTurn" });
      expect(might(game.state, game.state.cards[id])).toBe(8);
    },
  );
  it("ignores all stacked Deflect without consuming floating Power or removing the keyword", () => {
    const game = setup({}, { board: [{ cardId: predator }, { cardId: "sfd-104-221" }] }),
      id = game.id("p2", predator, "board");
    game.power("p1", runes.order, 2);
    expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(2);
    start(game, decree, [[id]]);
    expect(game.state.players.p1.power.order).toBe(2);
    expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(2);
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(3);
  });
  it("does not waive printed Energy and rolls an unpaid attempt back", () => {
    const game = setup(),
      before = game.state;
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", decree),
        targets: [[game.id("p2", predator, "board")]],
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it.each(["friendlyBody", "enemyNonBody", "enemyBodyRune", "untargetableBody"])(
    "rejects $0 despite ignoring Deflect",
    (invalid) => {
      const game = setup(
        { board: [{ cardId: predator }] },
        { board: [{ cardId: guard }, { cardId: "sfd-105-221" }] },
      );
      const id =
        invalid === "friendlyBody"
          ? game.id("p1", predator, "board")
          : invalid === "enemyNonBody"
            ? game.id("p2", guard, "board")
            : invalid === "enemyBodyRune"
              ? game.ids("p2", runes.body, "board")[0]
              : game.id("p2", "sfd-105-221", "board");
      game.energy("p1", 1);
      const action = { type: "play" as const, card: game.id("p1", decree), targets: [[id]] },
        before = game.state;
      expect(game.attempt("p1", action).ok).toBe(false);
      expect(game.state).toEqual(before);
      expect([...suggestedActions(game.state, "p1")]).not.toContainEqual(
        expect.objectContaining(action),
      );
    },
  );
  it("another spell on the same chain still pays Deflect", () => {
    const game = setup({ hand: [decree, discipline] }),
      id = game.id("p2", predator, "board");
    start(game, decree, [[id]]);
    game.energy("p1", 2);
    const action = { type: "play" as const, card: game.id("p1", discipline), targets: [[id]] },
      before = game.state;
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.order);
    game.act("p1", action);
    expect(game.state.players.p1.power.order).toBe(0);
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(5);
  });
  it("Reaction works on the opponent's turn before their spell resolves", () => {
    const game = setup({}, { hand: [discipline] }),
      id = game.id("p2", predator, "board");
    game.act("p1", { type: "endTurn" });
    start(game, discipline, [[id]], "p2");
    start(game, decree, [[id]]);
    expect(game.state.chain).toHaveLength(2);
    game.pass();
    game.pass();
    expect(might(game.state, game.state.cards[id])).toBe(3);
    expect(game.state.chain).toHaveLength(1);
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(5);
  });
  it("a returned target mistargets without refunding the paid Energy", () => {
    const game = setup({}, { hand: [retreat] }),
      id = game.id("p2", predator, "board");
    start(game, decree, [[id]]);
    start(game, retreat, [[id]], "p2");
    game.resolveChain();
    expect(game.state.cards[id].zone).toBe("hand");
    expect(might(game.state, game.state.cards[id])).toBe(8);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("is counterable and does not apply its reduction when countered", () => {
    const game = setup({}, { hand: [wall] }),
      id = game.id("p2", predator, "board");
    const card = start(game, decree, [[id]]);
    start(game, wall, [[card]], "p2");
    game.resolveChain();
    expect(game.state.cards[card].zone).toBe("trash");
    expect(might(game.state, game.state.cards[id])).toBe(8);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("rechecks the Body domain after a copy layer ends in response", () => {
    const glasses = "ven-137-166",
      angle = "sfd-011-221";
    const game = setup(
      {},
      { hand: [angle], board: [{ cardId: guard }, { cardId: predator }, { cardId: glasses }] },
    );
    const host = game.id("p2", guard, "board"),
      donor = game.id("p2", predator, "board"),
      gear = game.id("p2", glasses, "board");
    game.act("p1", { type: "endTurn" });
    game.energy("p2", 1);
    game.power("p2", runes.order);
    game.act("p2", { type: "activate", card: gear, ability: 0, targets: [[host]] });
    game.resolveChain();
    game.act("p2", { type: "chooseCards", cards: [donor] });
    game.resolveChain();
    expect(definition(game.state.cards[host]).domains).toEqual(["body"]);
    game.act("p2", { type: "endTurn" });
    start(game, decree, [[host]]);
    start(game, angle, [[host], [gear]], "p2");
    game.pass();
    game.pass();
    game.act("p2", { type: "chooseOption", option: 1 });
    game.resolveChain();
    expect(definition(game.state.cards[host]).domains).toEqual(["order"]);
    expect(game.state.cards[host].zone).toBe("board");
    expect(might(game.state, game.state.cards[host])).toBe(4);
  });
  it("can make previously marked damage lethal without dealing new damage", () => {
    const game = setup({}, { board: [{ cardId: predator, damage: 3 }] }),
      id = game.id("p2", predator, "board");
    start(game, decree, [[id]]);
    game.resolveChain();
    expect(game.state.cards[id].zone).toBe("trash");
  });
  it("Repeat retains its additional Energy but ignores both Deflect payments", () => {
    const game = setup(
        { board: [{ cardId: portal }] },
        { board: [{ cardId: predator }, { cardId: predator }] },
      ),
      ids = game.ids("p2", predator, "board");
    game.power("p1", runes.order);
    game.act("p1", { type: "activate", card: game.id("p1", portal, "board"), ability: 0 });
    game.resolveChain();
    game.energy("p1", 1);
    const action = {
        type: "play" as const,
        card: game.id("p1", decree),
        targets: ids.map((id) => [id]),
        repeat: [0],
      },
      before = game.state;
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.order).toBe(0);
    game.resolveChain();
    expect(ids.map((id) => might(game.state, game.state.cards[id]))).toEqual([3, 3]);
  });
  it("can choose a Reflection with copied Body traits rather than its printed domain", () => {
    const game = setup({}, { hand: [mirror] });
    game.act("p1", { type: "endTurn" });
    start(game, mirror, [[game.id("p2", predator, "board")]], "p2");
    game.resolveChain();
    const copy = Object.values(game.state.cards).find(
      (c) => c.cardId === "unl-t06" && c.zone === "board",
    )!;
    expect(definition(copy).domains).toEqual(["body"]);
    expect(keyword(game.state, copy, "deflect")).toBe(1);
    game.act("p2", { type: "endTurn" });
    start(game, decree, [[copy.id]]);
    game.resolveChain();
    expect(might(game.state, game.state.cards[copy.id])).toBe(3);
  });
  it.each([false, true])(
    "a stolen spell respects its new controller's enemy restriction with rechoice=%s",
    (rechoose) => {
      const game = setup(
          { board: [{ cardId: predator }, { cardId: guard }] },
          { hand: [rebuttal] },
        ),
        original = game.id("p2", predator, "board"),
        replacement = game.id("p1", predator, "board");
      const card = start(game, decree, [[original]]);
      start(game, rebuttal, [[card]], "p2");
      game.pass();
      game.pass();
      game.power("p2", runes.order);
      game.act("p2", { type: "payEffect", pay: true });
      if (rechoose) {
        expect(
          game.attempt("p2", { type: "remakeChoices", targets: [[game.id("p1", guard, "board")]] })
            .ok,
        ).toBe(false);
        game.act("p2", { type: "remakeChoices", targets: [[replacement]] });
      } else game.act("p2", { type: "keepChoices" });
      game.resolveChain();
      expect(might(game.state, game.state.cards[original])).toBe(8);
      expect(might(game.state, game.state.cards[replacement])).toBe(rechoose ? 3 : 8);
    },
  );
  it("suggests the affordable spell and preserves its payment and resolution across JSON", () => {
    const game = setup(),
      id = game.id("p2", predator, "board");
    game.energy("p1", 1);
    const action = { type: "play" as const, card: game.id("p1", decree), targets: [[id]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    for (let i = 0; i < 2; i++) {
      const state = game.state,
        resumed = applyAction(JSON.parse(JSON.stringify(state)), state.priority!, { type: "pass" });
      game.pass();
      expect(resumed.ok).toBe(true);
      if (resumed.ok)
        expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
          JSON.parse(JSON.stringify(game.state)),
        );
    }
    expect(might(game.state, game.state.cards[id])).toBe(3);
  });
});

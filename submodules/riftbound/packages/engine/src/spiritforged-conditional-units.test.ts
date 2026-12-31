import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const card = (n: number) => `sfd-${String(n).padStart(3, "0")}-221`;
const unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  gold = "sfd-t03";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 20 }, () => ({ cardId })));
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-280-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  location: Location = "p1:base",
) {
  fund(game, id);
  const instance = game.id("p1", id, "hand");
  game.playerOne.play(instance, { targets, location });
  game.settle({ triggerOrder: "listed" });
  return instance;
}
describe("Spiritforged scaling discounts", () => {
  it.each([0, 1, 4, 5, 7])(
    "Battering Ram counts %i previously played cards with a one-Energy minimum",
    (played) => {
      const game = setup({ hand: [card(12), ...Array<string>(played).fill(small)] });
      for (let i = 0; i < played; i++) play(game, small);
      expect(game.playerOne.state.played).toBe(played);
      const id = game.id("p1", card(12)),
        cost = Math.max(1, 5 - played);
      game.playerOne.energy(cost - 1);
      game.playerOne.expectFailure({ type: "play", card: id });
      game.playerOne.energy(1);
      game.playerOne.play(id);
      expect(game.playerOne.state.energy).toBe(0);
    },
  );
  it("Battering Ram counts countered finalizations but ignores the opponent's plays", () => {
    const game = setup(
      { hand: [card(12), "ogn-058-298"], board: [{ cardId: unit }] },
      { hand: ["ogn-064-298"] },
    );
    fund(game, "ogn-058-298");
    const spell = game.id("p1", "ogn-058-298");
    game.playerOne.play(spell, { targets: [[game.id("p1", unit)]] });
    game.pass();
    fund(game, "ogn-064-298", "p2");
    game.act("p2", { type: "play", card: game.id("p2", "ogn-064-298"), targets: [[spell]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.players.p1.played).toBe(0);
    expect(game.state.players.p2.played).toBe(1);
    game.energy("p1", 3);
    expect(game.attempt("p1", { type: "play", card: game.id("p1", card(12)) }).ok).toBe(false);
    game.energy("p1", 1);
    game.act("p1", { type: "play", card: game.id("p1", card(12)) });
  });
  it("Battering Ram does not count played tokens or activated abilities", () => {
    const game = setup({ hand: [card(12)], board: [{ cardId: card(168) }] });
    game.playerOne.activate(game.id("p1", card(168)), 0);
    game.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 3; i++) game.playerOne.chooseLocation("p1:base");
    expect(game.playerOne.state.played).toBe(0);
    game.playerOne.energy(4);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", card(12)) });
  });
  it("another discount can reduce Battering Ram below its own minimum", () => {
    const game = setup({
      hand: [card(12), card(111), small, small, small, small],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    for (let i = 0; i < 4; i++) play(game, small);
    play(game, card(111));
    const id = game.id("p1", card(12));
    game.playerOne.chooseCards([id]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.play(id, { location: "battlefield:0" });
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(id).zone).toBe("board");
  });
  it("Battering Ram's minimum does not create a cost for an explicitly free play", () => {
    const game = setup(
      { hand: [card(200)], board: [{ cardId: card(12) }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", card(12));
    play(game, card(200), [[id], [game.id("p2", unit)]]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.play(id, { location: "p1:base" });
    expect(game.card(id).zone).toBe("board");
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("Battering Ram's played-card history resets each turn", () => {
    const game = setup({ hand: [card(12), small] });
    play(game, small);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.playerOne.energy(4);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", card(12)) });
  });
  it.each([0, 1, 2, 3, 4])(
    "Jaull-Fish discounts two Energy for each of %i Mighty units",
    (count) => {
      const game = setup(
        { hand: [card(103)], board: Array.from({ length: count }, () => ({ cardId: big })) },
        { board: [{ cardId: big }] },
      );
      const id = game.id("p1", card(103)),
        cost = Math.max(0, 7 - 2 * count);
      game.playerOne.power(runes.body, 2);
      if (cost) {
        game.playerOne.energy(cost - 1);
        game.playerOne.expectFailure({ type: "play", card: id });
        game.playerOne.energy(1);
      }
      game.playerOne.play(id);
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.card(id).ready).toBe(false);
    },
  );
  it.each([0, 1])("Jaull-Fish evaluates a four-Might unit with %i buff at payment", (buff) => {
    const game = setup({ hand: [card(103)], board: [{ cardId: unit, buff }] });
    game.playerOne.power(runes.body, 2);
    game.playerOne.energy(buff ? 5 : 7);
    game.playerOne.play(game.id("p1", card(103)));
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("Jaull-Fish can discount Accelerate Energy to zero but still owes its Power", () => {
    const game = setup({
      hand: [card(103)],
      board: Array.from({ length: 4 }, () => ({ cardId: big })),
    });
    const id = game.id("p1", card(103));
    game.playerOne.power(runes.body, 2);
    game.playerOne.expectFailure({ type: "play", card: id, accelerate: true });
    game.playerOne.power(runes.body);
    game.playerOne.play(id, { accelerate: true });
    expect(game.card(id).ready).toBe(true);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("Jaull-Fish uses current equipment Might and preserves payment in JSON continuation", () => {
    const game = setup({ hand: [card(103)], board: [{ cardId: unit }, { cardId: card(161) }] });
    const target = game.id("p1", unit);
    game.playerOne.power(runes.order);
    game.playerOne.activate(game.id("p1", card(161)), 0, { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(7);
    game.playerOne.power(runes.body, 2);
    game.playerOne.energy(5);
    const state = game.state,
      action = { type: "play" as const, card: game.id("p1", card(103)) };
    const replay = applyAction(JSON.parse(JSON.stringify(state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
describe("conditional entry and continuous Might", () => {
  it.each([0, 1, 2, 3])("Dropboarder readies through a trigger with %i friendly gear", (count) => {
    const game = setup(
      { hand: [card(72)], board: Array.from({ length: count }, () => ({ cardId: gold })) },
      { board: [{ cardId: gold }, { cardId: gold }] },
    );
    fund(game, card(72));
    const id = game.id("p1", card(72));
    game.playerOne.play(id);
    expect(game.card(id).ready).toBe(false);
    expect(game.state.chain).toHaveLength(count >= 2 ? 1 : 0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).ready).toBe(count >= 2);
  });
  it("Dropboarder counts attached gear and retains its trigger after a gear leaves", () => {
    const game = setup({
      hand: [card(72)],
      board: [{ cardId: unit }, { cardId: card(161) }, { cardId: gold }],
    });
    game.playerOne.power(runes.order);
    game.playerOne.activate(game.id("p1", card(161)), 0, { targets: [[game.id("p1", unit)]] });
    game.settle({ triggerOrder: "listed" });
    fund(game, card(72));
    const id = game.id("p1", card(72));
    game.playerOne.play(id);
    const token = game.id("p1", gold);
    game.playerOne.activate(token, 0, { costs: [[token]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).ready).toBe(true);
  });
  it.each([false, true])(
    "Direwing excludes itself and checks for another controlled Dragon: %s",
    (other) => {
      const game = setup(
        { hand: [card(94)], board: other ? [{ cardId: card(94) }] : [] },
        { board: [{ cardId: card(94) }] },
      );
      const id = play(game, card(94));
      expect(game.card(id).ready).toBe(other);
      expect(game.state.chain).toEqual([]);
    },
  );
  it.each([0, 1, 2, 3])(
    "Xin Zhao counts %i other units in base, excluding itself and field units",
    (count) => {
      const game = setup({
        hand: [card(176)],
        board: [
          ...Array.from({ length: count }, () => ({ cardId: small })),
          { cardId: unit, location: "battlefield:0" },
        ],
      });
      const id = play(game, card(176));
      expect(game.card(id).ready).toBe(count >= 2);
      expect(keyword(game.state, game.card(id), "tank")).toBe(1);
    },
  );
  it("Xin Zhao may enter ready at a controlled battlefield when two other units are in base", () => {
    const game = setup({
      hand: [card(176)],
      board: [{ cardId: small }, { cardId: small }, { cardId: unit, location: "battlefield:0" }],
    });
    const id = play(game, card(176), [], "battlefield:0");
    expect(game.card(id).ready).toBe(true);
  });
  it("Trusty Ramhound continuously gains only one Might from any number of nearby allies", () => {
    const game = setup({
      hand: ["ogn-104-298"],
      board: [{ cardId: card(159) }, { cardId: unit }, { cardId: small }],
    });
    const id = game.id("p1", card(159));
    expect(game.might(id)).toBe(3);
    game.playerOne.move([id], "battlefield:0");
    expect(game.might(id)).toBe(2);
    game.pass();
    game.pass();
    game.playerOne.move([game.id("p1", unit)], "battlefield:0");
    expect(game.might(id)).toBe(3);
    play(game, "ogn-104-298", [[game.id("p1", unit)]]);
    expect(game.might(id)).toBe(2);
  });
  it("Trusty Ramhound counts friendly tokens but not gear or enemy units", () => {
    const game = setup(
      { board: [{ cardId: card(159) }, { cardId: gold }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", card(159));
    expect(game.might(id)).toBe(2);
    game.playerOne.move([id], "battlefield:0");
    expect(game.might(id)).toBe(2);
    const tokens = setup({ board: [{ cardId: card(159) }, { cardId: "ogn-271-298" }] });
    expect(tokens.might(tokens.id("p1", card(159)))).toBe(3);
  });
});

import { describe, expect, it } from "vitest";
import type { Trigger } from "@tcg/riftbound-types";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { Action, GameState, PlayerId, PlayerFixture } from "./index.ts";
const unit = "ogn-219-298",
  rune = "ogn-126-298",
  lucian = "sfd-113-221",
  wind = "ogn-173-298";
/** Arrange a rules-level granted ability; all transitions use the public reducer. */
function fixture(trigger: Partial<Trigger> = {}, opponent: PlayerFixture = {}) {
  const game = new RiftboundTestEngine({
    p2: opponent,
    p1: {
      hand: [unit, unit, unit],
      board: [
        { cardId: unit, buff: 1 },
        ...Array.from({ length: 16 }, () => ({ cardId: rune })),
        { cardId: unit },
        { cardId: unit },
      ],
    },
  });
  const host = game.ids("p1", unit, "board")[0];
  let state = game.state;
  state.cards[host].grantedTriggers = [
    {
      event: "play",
      scope: "friendly",
      oncePerTurn: true,
      optional: true,
      effects: [{ type: "draw", amount: 1 }],
      ...trigger,
    },
  ];
  const act = (action: Action, player: PlayerId = state.prompt?.player ?? state.priority) => {
    const result = applyAction(state, player, action);
    if (!result.ok) throw new Error(result.error);
    state = result.state;
  };
  const settle = () => {
    for (let i = 0; i < 100; i++) {
      if (state.prompt?.type === "orderTriggers")
        act({ type: "orderTriggers", ids: state.prompt.ids });
      else if (state.prompt || (!state.chain.length && !state.showdown)) return;
      else act({ type: "pass" });
    }
    throw new Error("Unsettled fixture");
  };
  const play = () => {
    for (let i = 0; i < 4; i++) {
      const card = Object.values(state.cards).find(
        (c) => c.cardId === rune && c.zone === "board" && c.ready,
      )!;
      act({ type: "rune", card: card.id, mode: "energy" });
    }
    const card = state.players.p1.hand.find((id) => state.cards[id].cardId === unit)!;
    act({ type: "play", card });
    settle();
  };
  return {
    host,
    get state() {
      return state;
    },
    act,
    settle,
    play,
    restore: (saved: GameState) => {
      state = saved;
    },
  };
}
const draws = (state: GameState) => state.events.filter((e) => e.type === "draw").length;
describe("limited trigger finalization", () => {
  it("declining preserves the use for a later event, while accepting consumes it", () => {
    const game = fixture();
    game.play();
    game.act({ type: "chooseTargets", targets: [], payCost: false });
    game.settle();
    expect(draws(game.state)).toBe(0);
    game.play();
    expect(game.state.prompt?.type).toBe("targets");
    game.act({ type: "chooseTargets", targets: [] });
    game.settle();
    expect(draws(game.state)).toBe(1);
    game.play();
    expect(game.state.prompt).toBeUndefined();
    expect(draws(game.state)).toBe(1);
  });
  it("does not consume a use on invalid target finalization", () => {
    const game = fixture({ targets: [{ kind: "unit", relation: "friendly" }] });
    game.play();
    const before = game.state;
    expect(applyAction(before, "p1", { type: "chooseTargets", targets: [["missing"]] }).ok).toBe(
      false,
    );
    expect(game.state).toEqual(before);
    game.act({ type: "chooseTargets", targets: [], payCost: false });
    game.settle();
    game.play();
    game.act({ type: "chooseTargets", targets: [[game.host]] });
    game.settle();
    expect(draws(game.state)).toBe(1);
  });
  it("does not consume a use after failed payment or declining an unaffordable cost", () => {
    const game = fixture({ cost: { energy: 1, power: 0, domains: [] } });
    game.play();
    expect(applyAction(game.state, "p1", { type: "chooseTargets", targets: [] }).ok).toBe(false);
    game.act({ type: "chooseTargets", targets: [], payCost: false });
    game.settle();
    game.play();
    game.act({ type: "chooseTargets", targets: [], payCost: false });
    game.settle();
    const resource = Object.values(game.state.cards).find((c) => c.cardId === rune && c.ready)!;
    game.act({ type: "rune", card: resource.id, mode: "energy" });
    game.play();
    game.act({ type: "chooseTargets", targets: [] });
    game.settle();
    expect(draws(game.state)).toBe(1);
  });
  it.each([false, true])(
    "multiple pending occurrences respect the first successful finalization (decline first: %s)",
    (decline) => {
      const game = fixture({ event: "move" });
      const moving = Object.values(game.state.cards)
        .filter((c) => c.cardId === unit && c.id !== game.host && c.zone === "board")
        .map((c) => c.id);
      game.act({ type: "move", cards: moving, destination: "battlefield:0" });
      game.settle();
      expect(game.state.triggers).toHaveLength(2);
      if (decline) {
        game.act({ type: "chooseTargets", targets: [], payCost: false });
        game.settle();
        expect(game.state.prompt?.type).toBe("targets");
      }
      game.act({ type: "chooseTargets", targets: [] });
      game.settle();
      expect(game.state.prompt).toBeUndefined();
      expect(draws(game.state)).toBe(1);
    },
  );
  it("consumes a successfully finalized ability even when it makes no change", () => {
    const game = fixture({ effects: [{ type: "buff", to: "self" }] });
    game.play();
    game.act({ type: "chooseTargets", targets: [] });
    game.settle();
    expect(game.state.cards[game.host].buff).toBe(1);
    game.play();
    expect(game.state.prompt).toBeUndefined();
  });
  it("retains usage after a self-sacrifice cost so other pending occurrences cannot finalize", () => {
    const game = fixture({ event: "move", cardCosts: [{ type: "kill", amount: 1, self: true }] });
    const moving = Object.values(game.state.cards)
      .filter((c) => c.cardId === unit && c.id !== game.host && c.zone === "board")
      .map((c) => c.id);
    game.act({ type: "move", cards: moving, destination: "battlefield:0" });
    game.settle();
    game.act({ type: "chooseTargets", targets: [], costs: [[game.host]] });
    game.settle();
    expect(game.state.cards[game.host].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
    expect(draws(game.state)).toBe(1);
  });
  it("tracks identical abilities on separate sources independently", () => {
    const game = fixture();
    const arranged = structuredClone(game.state);
    const second = Object.values(arranged.cards).find(
      (card) => card.cardId === unit && card.zone === "board" && card.id !== game.host,
    )!;
    second.grantedTriggers = structuredClone(arranged.cards[game.host].grantedTriggers);
    game.restore(arranged);
    game.play();
    game.act({ type: "chooseTargets", targets: [] });
    game.settle();
    expect(game.state.prompt?.type).toBe("targets");
    game.act({ type: "chooseTargets", targets: [] });
    game.settle();
    expect(draws(game.state)).toBe(2);
    game.play();
    expect(game.state.prompt).toBeUndefined();
    expect(draws(game.state)).toBe(2);
  });
  it("countering a finalized ability does not refund its use", () => {
    const counter = "sfd-045-221",
      calm = "ogn-042-298";
    const game = fixture(
      { targets: [{ kind: "unit", relation: "enemy" }] },
      {
        hand: [counter],
        board: [{ cardId: unit }, { cardId: rune }, { cardId: rune }, { cardId: calm }],
      },
    );
    const enemy = Object.values(game.state.cards).find(
      (c) => c.cardId === unit && c.controller === "p2" && c.zone === "board",
    )!;
    game.play();
    game.act({ type: "chooseTargets", targets: [[enemy.id]] });
    const ability = game.state.chain.at(-1)!.id;
    game.act({ type: "pass" });
    for (const resource of Object.values(game.state.cards).filter(
      (c) => c.controller === "p2" && c.cardId === rune,
    ))
      game.act({ type: "rune", card: resource.id, mode: "energy" });
    const resource = Object.values(game.state.cards).find(
      (c) => c.controller === "p2" && c.cardId === calm,
    )!;
    game.act({ type: "rune", card: resource.id, mode: "power" });
    game.act({ type: "play", card: game.state.players.p2.hand[0], targets: [[ability]] });
    game.settle();
    expect(draws(game.state)).toBe(0);
    game.play();
    expect(game.state.prompt).toBeUndefined();
    expect(draws(game.state)).toBe(0);
  });
  it("restores pending choices and performed uses through JSON", () => {
    const game = fixture();
    game.play();
    const saved = JSON.parse(JSON.stringify(game.state));
    expect([...suggestedActions(saved, "p1")]).toContainEqual({
      type: "chooseTargets",
      targets: [],
      payCost: false,
    });
    game.restore(saved);
    game.act({ type: "chooseTargets", targets: [] });
    game.settle();
    game.restore(JSON.parse(JSON.stringify(game.state)));
    game.play();
    expect(game.state.prompt).toBeUndefined();
    expect(draws(game.state)).toBe(1);
  });
});
function settleReal(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt || (!s.chain.length && !s.showdown)) return;
    else game.pass();
  }
  throw new Error("Unsettled real game");
}
describe("Reckoner's Arena limited conquer effects", () => {
  it.each([0, 1, 2])(
    "consumes Lucian's native and copied uses during hold (%s Equipment copies)",
    (copies) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [wind, wind],
            board: [
              { cardId: lucian, location: "battlefield:0" },
              ...Array.from({ length: 12 }, () => ({ cardId: rune })),
              ...Array.from({ length: 8 }, () => ({ cardId: "ogn-166-298" })),
              ...Array.from({ length: 4 }, () => ({ cardId: "ogn-042-298" })),
              ...Array.from({ length: copies }, () => ({ cardId: "sfd-059-221" })),
            ],
          },
        },
        ["ogn-286-298", "ogn-297-298"],
      );
      const id = game.id("p1", lucian);
      for (const gear of game.ids("p1", "sfd-059-221", "board")) {
        game.playerOne.energy(1);
        game.playerOne.power("ogn-042-298");
        game.playerOne.activate(gear, 0, { targets: [[id]] });
        settleReal(game);
      }
      game.playerOne.endTurn();
      settleReal(game);
      game.playerTwo.endTurn();
      game.pass();
      game.pass();
      const ordering = game.state.prompt;
      if (ordering?.type === "orderTriggers")
        game.asPlayer(ordering.player).orderTriggers(ordering.ids);
      expect(game.state.chain).toHaveLength(1 + copies);
      settleReal(game);
      game.playerOne.energy(2);
      game.playerOne.power("ogn-166-298");
      game.playerOne.play(game.id("p1", wind, "hand"), {
        targets: [[id]],
        destinations: ["p1:base"],
      });
      settleReal(game);
      game.playerOne.move([id], "battlefield:1");
      settleReal(game);
      expect(game.card(id).ready).toBe(false);
      expect(game.playerOne.state.points).toBe(2);
      game.playerOne.endTurn();
      settleReal(game);
      game.playerTwo.endTurn();
      settleReal(game);
      game.playerOne.energy(2);
      game.playerOne.power("ogn-166-298");
      game.playerOne.play(game.id("p1", wind, "hand"), {
        targets: [[id]],
        destinations: ["p1:base"],
      });
      settleReal(game);
      game.playerOne.move([id], "battlefield:0");
      settleReal(game);
      expect(game.card(id).ready).toBe(true);
    },
  );
});

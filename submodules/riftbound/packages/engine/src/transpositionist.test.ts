import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "./index.ts";
const transpositionist = "rad-115-167",
  gangplank = "ven-086-166",
  angler = "rad-113-167",
  nine = "ogn-038-298",
  retreat = "ogn-104-298",
  small = "ogn-096-298";
function setup(hand: string[], buff = 0, champion?: string) {
  return new RiftboundTestEngine({
    p1: {
      hand,
      champion,
      board: [
        ...Array.from({ length: 8 }, () => ({ cardId: "ogn-166-298" })),
        ...Array.from({ length: 8 }, () => ({ cardId: "ogn-126-298" })),
        { cardId: transpositionist },
        { cardId: gangplank, buff },
      ],
    },
  });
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
function activate(game: RiftboundTestEngine, target = game.id("p1", gangplank)) {
  game.power("p1", "ogn-166-298");
  game.act("p1", {
    type: "activate",
    card: game.id("p1", transpositionist),
    ability: 0,
    targets: [[target]],
  });
}
// https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/
// The article's prose says <=9, but its card image prints "less Might". The strict
// threshold follows the card; the inventory keeps that source discrepancy open.
describe("Transpositionist's linked return referent", () => {
  it("replaced Gangplank return uses his current 9 Might and permits Angler Wyrm", () => {
    const game = setup([angler, nine]),
      gp = game.id("p1", gangplank),
      worm = game.id("p1", angler, "hand");
    game.power("p1", "ogn-126-298", 2);
    game.act("p1", { type: "activate", card: gp, ability: game.abilityId(gp, "empower") });
    settle(game);
    activate(game);
    settle(game);
    expect(game.state.cards[gp].zone).toBe("board");
    expect(might(game.state, game.state.cards[gp])).toBe(9);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      options: [worm],
      min: 0,
      max: 1,
    });
    game.act("p1", { type: "chooseCards", cards: [worm] });
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: { card: worm, ignoreCost: "base" },
    });
    game.act("p1", { type: "play", card: worm });
    settle(game);
    expect(game.state.cards[worm]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[gp].zone).toBe("board");
  });
  it("Retreat in response raises Gangplank twice and makes Kadregrin eligible when Transpositionist resolves", () => {
    const game = setup([retreat, nine]);
    const gp = game.id("p1", gangplank);
    const dragon = game.id("p1", nine, "hand");
    game.power("p1", "ogn-126-298", 2);
    game.act("p1", { type: "activate", card: gp, ability: game.abilityId(gp, "empower") });
    settle(game);
    activate(game);
    game.energy("p1", 1);
    game.act("p1", { type: "play", card: game.id("p1", retreat), targets: [[gp]] });
    expect(game.state.chain).toHaveLength(2);
    game.pass();
    game.pass();
    expect(game.state.chain).toHaveLength(1);
    expect(might(game.state, game.state.cards[gp])).toBe(9);
    settle(game);
    expect(might(game.state, game.state.cards[gp])).toBe(12);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      options: [dragon],
    });
    game.act("p1", { type: "chooseCards", cards: [dragon] });
    game.act("p1", { type: "play", card: dragon });
    settle(game);
    expect(game.state.cards[dragon].zone).toBe("board");
    expect(game.state.cards[gp].zone).toBe("board");
  });
  it("equal Might bars a chosen champion and a hand card until Gangplank gains Might again", () => {
    const volibear = "ogn-041-298";
    for (const respond of [false, true]) {
      const game = setup([angler, nine, retreat], 0, volibear);
      const gp = game.id("p1", gangplank);
      const champion = game.id("p1", volibear);
      const dragon = game.id("p1", nine);
      const worm = game.id("p1", angler);
      game.power("p1", "ogn-126-298", 2);
      game.act("p1", { type: "activate", card: gp, ability: game.abilityId(gp, "empower") });
      settle(game);
      activate(game);
      if (respond) {
        game.energy("p1", 1);
        game.act("p1", { type: "play", card: game.id("p1", retreat), targets: [[gp]] });
      }
      settle(game);
      expect(might(game.state, game.state.cards[gp])).toBe(respond ? 12 : 9);
      const prompt = game.state.prompt;
      if (prompt?.type !== "selectCards") throw new Error("Expected optional unit selection");
      expect(new Set(prompt.options)).toEqual(new Set(respond ? [worm, dragon, champion] : [worm]));
      if (!respond) {
        for (const id of [champion, dragon])
          game.expectFailure("p1", { type: "chooseCards", cards: [id] });
      }
      const chosen = respond ? champion : worm;
      game.act("p1", { type: "chooseCards", cards: [chosen] });
      game.act("p1", { type: "play", card: chosen });
      settle(game);
      expect(game.state.cards[chosen].zone).toBe("board");
      expect(game.state.cards[dragon].zone).toBe("hand");
    }
  });
  it("an actual return uses pre-departure Might after its buffs disappear in hand", () => {
    const game = setup([angler, nine], 3),
      gp = game.id("p1", gangplank),
      worm = game.id("p1", angler);
    expect(might(game.state, game.state.cards[gp])).toBe(9);
    activate(game);
    settle(game);
    expect(game.state.cards[gp]).toMatchObject({ zone: "hand", buff: 0 });
    expect(might(game.state, game.state.cards[gp])).toBe(6);
    const prompt = game.state.prompt;
    if (prompt?.type !== "selectCards") throw new Error("Expected replacement unit selection");
    expect(prompt.options).toContain(worm);
    expect(prompt.options).not.toContain(game.id("p1", nine));
    game.act("p1", { type: "chooseCards", cards: [worm] });
    settle(game);
    game.act("p1", { type: "play", card: worm });
    settle(game);
    expect(game.state.cards[worm].zone).toBe("board");
  });
  it("a mistargeted return supplies no Might referent and cannot play even a smaller unit", () => {
    const game = setup([retreat, small]),
      gp = game.id("p1", gangplank);
    activate(game);
    game.energy("p1", 1);
    game.act("p1", { type: "play", card: game.id("p1", retreat), targets: [[gp]] });
    settle(game);
    expect(game.state.cards[gp].zone).toBe("hand");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", small)].zone).toBe("hand");
  });
  it("the optional play can be declined after returning the chosen unit", () => {
    const game = setup([small]),
      gp = game.id("p1", gangplank);
    activate(game);
    settle(game);
    game.act("p1", { type: "chooseCards", cards: [] });
    settle(game);
    expect(game.state.cards[gp].zone).toBe("hand");
    expect(game.state.cards[game.id("p1", small)].zone).toBe("hand");
    expect(game.state.cards[game.id("p1", transpositionist)].ready).toBe(false);
    expect(game.state.players.p1.power.chaos).toBe(0);
  });
  it("Transpositionist can return itself and finish the linked instruction", () => {
    const game = setup([small]),
      source = game.id("p1", transpositionist),
      replacement = game.id("p1", small);
    activate(game, source);
    settle(game);
    expect(game.state.cards[source].zone).toBe("hand");
    game.act("p1", { type: "chooseCards", cards: [replacement] });
    settle(game);
    game.act("p1", { type: "play", card: replacement });
    settle(game);
    expect(game.state.cards[replacement].zone).toBe("board");
  });
});

import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const lava = getCard("ac-ac3-026");
const hero: AcContenderCard = {
  id: "lava-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const black: AcActionCard = {
  id: "lava-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const white: AcActionCard = { ...black, id: "lava-white", name: "White", colors: ["white"] };
const negate: AcActionCard = {
  ...black,
  id: "lava-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const toggle: AcActionCard = {
  ...negate,
  id: "lava-toggle",
  name: "Toggle",
  effects: [{ type: "activatePortal" }],
};
function game(
  open = true,
  hand = 2,
  resources = 5,
  blackResources = resources,
  active: "player-one" | "player-two" = "player-one",
  deck = 7,
  opposingDeck = 7,
) {
  const caster = {
    contender: hero,
    hand: [lava, ...Array.from({ length: hand }, () => white)],
    resource: [
      ...Array.from({ length: blackResources }, () => black),
      ...Array.from({ length: Math.max(0, resources - blackResources) }, () => white),
    ],
    deck: Array.from({ length: deck }, () => black),
  };
  const opponent = {
    contender: hero,
    hand: [white, white, negate, toggle],
    deck: Array.from({ length: opposingDeck }, () => white),
  };
  return Spec.fromFixture({
    activePlayer: active,
    turnNumber: 2,
    portalOpen: open,
    definitions: [hero, black, white, negate, toggle],
    playerOne: active === "player-one" ? caster : opponent,
    playerTwo: active === "player-two" ? caster : opponent,
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).pass();
}
it.each([0, 1, 2])(
  "Lava Blitz pays three plus one black for each of %i other hand cards",
  (hand) => {
    const g = game(false, hand, 3 + hand, 2 + hand);
    const card = g.playerOne.play(lava);
    expect(g.zone(card)).toBe("standby");
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.controller === "player-one" && c.zone === "resource" && !c.ready,
      ),
    ).toHaveLength(3 + hand);
    settle(g);
    expect(g.playerOne.handCount()).toBe(hand);
    expect(g.playerTwo.handCount()).toBe(4);
  },
);
it("Lava Blitz discards both full hands without a choice, then each player draws five", () => {
  const g = game();
  const oldHands = Object.values(g.state.cards)
    .filter((c) => c.zone === "hand" && c.definitionId !== lava.id)
    .map((c) => c.instanceId);
  const logStart = g.state.moveLog.length;
  g.playerOne.playAndResolve(lava);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(5);
  expect(g.playerTwo.handCount()).toBe(5);
  for (const id of oldHands) expect(g.state.cards[id].zone).toBe("oblivion");
  expect(g.state.discardedThisTurn).toEqual({ "player-one": 2, "player-two": 4 });
  expect(g.state.sentToOblivionThisTurn).toEqual({ "player-one": 0, "player-two": 0 });
  const logs = g.state.moveLog
    .slice(logStart)
    .filter((e) => e.type === "effect.discard" || e.type === "effect.draw");
  expect(logs.slice(0, 6).every((e) => e.type === "effect.discard")).toBe(true);
  expect(logs.slice(6)).toHaveLength(10);
});
it("The played copy leaves hand before cost, while another Lava Blitz copy adds one black", () => {
  const h = Spec.fromFixture({
    definitions: [hero, black],
    playerOne: { contender: hero, hand: [lava, lava], resource: [black, black, black, black] },
    playerTwo: { contender: hero },
  });
  const played = h.playerOne.at(lava, "hand");
  h.playerOne.playAndResolve(played);
  expect(h.playerOne.handCount()).toBe(1);
  expect(
    Object.values(h.state.cards).filter((c) => c.zone === "resource" && !c.ready),
  ).toHaveLength(4);
});
it.each(["total", "black"])(
  "Insufficient %s payment rejects Lava Blitz without changing the hand or Portal",
  (kind) => {
    const g = game(true, 2, kind === "total" ? 4 : 5, kind === "total" ? 4 : 2);
    const before = structuredClone(g.state);
    g.playerOne.playFail(lava);
    expect(g.state).toEqual(before);
  },
);
it("A closed Portal performs no discard or draw even after paying the increase", () => {
  const g = game(false);
  g.playerOne.playAndResolve(lava);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerTwo.handCount()).toBe(4);
  expect(g.state.discardedThisTurn).toEqual({ "player-one": 0, "player-two": 0 });
});
it.each([true, false])("Lava Blitz reads the Portal at resolution, initially %s", (open) => {
  const g = game(open);
  g.playerOne.play(lava);
  g.playerTwo.respond(toggle);
  settle(g);
  expect(g.state.portalOpen).toBe(!open);
  expect(g.playerOne.handCount()).toBe(open ? 2 : 5);
  expect(g.playerTwo.handCount()).toBe(open ? 3 : 5);
});
it("Negating Lava Blitz discards neither hand and draws no cards", () => {
  const g = game();
  g.playerOne.play(lava);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerTwo.handCount()).toBe(3);
  expect(g.state.discardedThisTurn).toEqual({ "player-one": 0, "player-two": 0 });
});
it("Saved Standby copies retain paid cost and the complete hand-discard sequence", () => {
  const g = game();
  g.playerOne.play(lava);
  g.playerTwo.pass();
  const copy = Spec.fromState(structuredClone(g.state));
  copy.playerOne.pass();
  expect(copy.playerOne.handCount()).toBe(5);
  expect(copy.playerTwo.handCount()).toBe(5);
  expect(g.playerOne.handCount()).toBe(2);
  expect(copy.state.discardedThisTurn["player-one"]).toBe(2);
});
it.each(["player-one", "player-two"] as const)(
  "Lava Blitz's simultaneous empty-deck ruling makes active %s lose",
  (active) => {
    const g = game(true, 0, 3, 2, active, 0, 0);
    g.asPlayer(active).playAndResolve(lava);
    expect(g.state.phase).toEqual({
      name: "complete",
      winner: active === "player-one" ? "player-two" : "player-one",
      reason: "decked",
    });
  },
);
it("An empty opposing deck loses after the active player draws five", () => {
  const g = game(true, 0, 3, 2, "player-two", 5, 0);
  g.playerTwo.playAndResolve(lava);
  expect(g.playerTwo.handCount()).toBe(5);
  expect(g.state.phase).toEqual({ name: "complete", winner: "player-two", reason: "decked" });
});

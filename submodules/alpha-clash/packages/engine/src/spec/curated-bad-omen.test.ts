import { expect, it } from "vite-plus/test";
import { action, getCard } from "@tcg/alpha-clash-cards";
import { previewResourceCost, type AcResourcePayment } from "../index.ts";
import { Spec } from "../testing/index.ts";
const omen = getCard("ac-cd1-005"),
  green = getCard("ac-ac2-025"),
  black = getCard("ac-ac4-008");
const draw = action({
  id: "omen-draw",
  name: "Draw",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
});
const drawTwo = action({
  ...draw,
  id: "omen-draw-two",
  name: "Draw two",
  effects: [{ type: "draw", controller: "friendly", amount: 2 }],
});
function settle(g: Spec) {
  for (let n = 0; n < 30 && g.state.responseWindow && !g.state.pendingChoices.length; n++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function fixture(two = false) {
  const g = Spec.fromFixture({
    definitions: [draw, drawTwo],
    playerOne: { hand: [two ? drawTwo : draw], resource: [black, green], deck: [green, black] },
    playerTwo: { clash: [omen], resource: [green] },
  });
  g.playerOne.play(two ? drawTwo : draw);
  settle(g);
  return g;
}
function command(g: Spec, payment?: readonly AcResourcePayment[], optionId = "yes") {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected tax choice");
  return {
    type: "resolveChoice" as const,
    playerId: c.playerId,
    choiceId: c.id,
    optionId,
    ...(payment ? { resourcePayment: payment } : {}),
  };
}
it("Bad Omen accepts an explicit resource instead of spending the first available resource, including after JSON", () => {
  const g = fixture(),
    id = g.playerOne.at(green, "resource").instanceId,
    other = g.playerOne.at(black, "resource").instanceId;
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  saved.run(command(saved, [{ cardId: id, color: "green" }]));
  expect(saved.state.cards[id].ready).toBe(false);
  expect(saved.state.cards[other].ready).toBe(true);
  expect(saved.playerOne.handCount()).toBe(1);
  expect(saved.state.pendingChoices).toHaveLength(0);
});
it("Bad Omen quotes its resource choice without paying, drawing, or consuming the choice", () => {
  const g = fixture(),
    before = structuredClone(g.state);
  expect(previewResourceCost(g.state, command(g))).toEqual({ total: 1, pips: {} });
  expect(g.state).toEqual(before);
  expect(previewResourceCost(g.state, command(g, undefined, "no"))).toBeUndefined();
  expect(g.state).toEqual(before);
});
it.each(["opponent", "wrong-color", "duplicate", "empty", "unknown", "overpay", "decline"])(
  "Bad Omen rejects %s resource declarations atomically",
  (reason) => {
    const g = fixture(),
      id = g.playerOne.at(green, "resource").instanceId;
    let payment: AcResourcePayment[] = [{ cardId: id, color: "green" }];
    if (reason === "opponent")
      payment = [{ cardId: g.playerTwo.at(green, "resource").instanceId, color: "green" }];
    if (reason === "wrong-color") payment = [{ cardId: id, color: "black" }];
    if (reason === "duplicate") payment = [payment[0], payment[0]];
    if (reason === "empty") payment = [];
    if (reason === "unknown") payment = [{ cardId: "missing-resource", color: "green" }];
    if (reason === "overpay")
      payment.push({ cardId: g.playerOne.at(black, "resource").instanceId, color: "black" });
    const before = structuredClone(g.state);
    expect(g.fail(command(g, payment, reason === "decline" ? "no" : "yes"))).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("Bad Omen charges each draw separately and preserves the remaining draw after a saved first payment", () => {
  const g = fixture(true),
    id = g.playerOne.at(green, "resource").instanceId;
  g.run(command(g, [{ cardId: id, color: "green" }]));
  expect(g.playerOne.handCount()).toBe(1);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  const before = structuredClone(saved.state);
  expect(saved.fail(command(saved, [{ cardId: id, color: "green" }]))).toBeTruthy();
  expect(saved.state).toEqual(before);
  saved.run(
    command(saved, [{ cardId: saved.playerOne.at(black, "resource").instanceId, color: "black" }]),
  );
  expect(saved.playerOne.handCount()).toBe(2);
  expect(saved.state.pendingChoices).toHaveLength(0);
});
it("Bad Omen can decline the first draw and pay only for the second", () => {
  const g = fixture(true);
  g.run(command(g, undefined, "no"));
  expect(g.playerOne.handCount()).toBe(0);
  g.run(command(g, [{ cardId: g.playerOne.at(green, "resource").instanceId, color: "green" }]));
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.at(black, "resource").ready).toBe(true);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("without ready resources Bad Omen prevents the draw without presenting an impossible choice", () => {
  const g = Spec.fromFixture({
    definitions: [draw],
    playerOne: { hand: [draw], deck: [green] },
    playerTwo: { clash: [omen] },
  });
  g.playerOne.play(draw);
  settle(g);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Bad Omen does not tax its controller's draw", () => {
  const g = Spec.fromFixture({
    definitions: [draw],
    playerOne: { clash: [omen], hand: [draw], deck: [green] },
  });
  g.playerOne.play(draw);
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Bad Omen does not tax an opponent drawing from an effect controlled by its own controller", () => {
  const forced = action({
    ...draw,
    id: "omen-forced",
    name: "Force draw",
    effects: [{ type: "draw", controller: "opponent", amount: 1 }],
  });
  const g = Spec.fromFixture({
    definitions: [forced],
    activePlayer: "player-two",
    playerOne: { deck: [green] },
    playerTwo: { clash: [omen], hand: [forced] },
  });
  g.playerTwo.play(forced);
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Bad Omen leaves the ordinary Draw Step free", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    playerOne: { deck: [green], resource: [black] },
    playerTwo: { clash: [omen] },
  });
  g.playerTwo.endTurn();
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.at(black, "resource").ready).toBe(true);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("declining Bad Omen prevents an empty-deck loss while paying attempts the draw", () => {
  for (const accept of [false, true]) {
    const g = Spec.fromFixture({
      definitions: [draw],
      playerOne: { hand: [draw], resource: [green], deck: [] },
      playerTwo: { clash: [omen] },
    });
    g.playerOne.play(draw);
    settle(g);
    g.run(
      command(
        g,
        accept
          ? [{ cardId: g.playerOne.at(green, "resource").instanceId, color: "green" }]
          : undefined,
        accept ? "yes" : "no",
      ),
    );
    expect(g.state.phase.name === "complete").toBe(accept);
    expect(g.playerOne.at(green, "resource").ready).toBe(!accept);
  }
});
it("Bad Omen's Exclusive restriction rejects another copy without payment", () => {
  const g = Spec.fromFixture({
      playerOne: { clash: [omen], hand: [omen], resource: [black, black, black, black] },
    }),
    before = structuredClone(g.state);
  expect(g.playerOne.playFail(g.playerOne.at(omen, "hand"))).toContain("Exclusive");
  expect(g.state).toEqual(before);
});
it.each(["returnToHand", "suppressAbilities"] as const)(
  "Bad Omen stops taxing after %s",
  (type) => {
    const remove = action({
      ...draw,
      id: `omen-${type}`,
      effects: [{ type, target: { type: "card", zones: ["clash"], chosen: true } }],
    });
    const g = Spec.fromFixture({
      definitions: [draw, remove],
      playerOne: { hand: [remove, draw], deck: [green] },
      playerTwo: { clash: [omen] },
    });
    g.playerOne.playAndResolve(remove, g.playerTwo.at(omen, "clash"));
    g.playerOne.playAndResolve(draw);
    expect(g.playerOne.handCount()).toBe(1);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);

import { expect, it } from "vite-plus/test";
import { action, getCard } from "@tcg/alpha-clash-cards";
import type { AcEffect } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const unmaking = getCard("ac-ac7-186");
const filler = action({
  id: "unmaking-filler",
  name: "Filler",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
function spell(effects: readonly AcEffect[]) {
  return action({
    ...filler,
    id: "unmaking-spell",
    name: "Draw effect",
    subtype: "basic",
    effects,
  });
}
function settle(g: Spec) {
  for (let n = 0; n < 40 && g.state.phase.name !== "complete"; n++) {
    const c = g.state.pendingChoices[0];
    if (c?.kind === "modal" && c.triggerOrder)
      g.run({
        type: "resolveChoice",
        playerId: c.playerId,
        choiceId: c.id,
        orderedIds: c.triggerOrder.batch.map((t) => t.id),
      });
    else if (!c && g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
    else return;
  }
}
it.each([true, false])(
  "Unmaking checks Portal state at the draw event and resolution (initially %s)",
  (portalOpen) => {
    const draw = spell([
      { type: "draw", controller: "opponent", amount: 1 },
      { type: "activatePortal" },
    ]);
    const g = Spec.fromFixture({
      portalOpen,
      definitions: [draw],
      playerOne: { accessory: [unmaking], hand: [draw] },
    });
    const health = g.playerTwo.health();
    g.playerOne.play(draw);
    settle(g);
    expect(g.state.portalOpen).toBe(!portalOpen);
    expect(g.playerTwo.handCount()).toBe(1);
    expect(g.playerTwo.health()).toBe(health);
  },
);
it.each(["player-one", "player-two"] as const)(
  "Unmaking taxes each drawn card for its opponent when owned by %s",
  (activePlayer) => {
    const draw = spell([
      { type: "draw", controller: "opponent", amount: 3 },
      { type: "draw", controller: "friendly", amount: 2 },
    ]);
    const own = { accessory: [unmaking], hand: [draw] };
    const g = Spec.fromFixture({
      activePlayer,
      portalOpen: true,
      definitions: [draw],
      playerOne: activePlayer === "player-one" ? own : {},
      playerTwo: activePlayer === "player-two" ? own : {},
    });
    const player = g.asPlayer(activePlayer),
      opponent = activePlayer === "player-one" ? g.playerTwo : g.playerOne;
    const health = opponent.health(),
      ownHealth = player.health();
    player.play(draw);
    settle(g);
    expect(opponent.handCount()).toBe(3);
    expect(opponent.health()).toBe(health - 3);
    expect(player.handCount()).toBe(2);
    expect(player.health()).toBe(ownHealth);
  },
);
it.each(["missing", "self", "opponent", "duplicate"])(
  "Unmaking rejects an invalid additional discard (%s) without mutation",
  (kind) => {
    const g = Spec.fromFixture({
      definitions: [filler],
      playerOne: { hand: [unmaking, filler], resource: [filler, filler, filler] },
      playerTwo: { hand: [filler] },
    });
    const cardId = g.playerOne.at(unmaking, "hand").instanceId,
      discard = g.playerOne.at(filler, "hand").instanceId;
    const ids =
      kind === "missing"
        ? []
        : kind === "self"
          ? [cardId]
          : kind === "opponent"
            ? [g.playerTwo.at(filler, "hand").instanceId]
            : [discard, discard];
    const before = structuredClone(g.state);
    expect(
      g.fail({ type: "playCard", playerId: "player-one", cardId, discardCostIds: ids }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("Unmaking pays the selected duplicate discard before entering Standby and survives JSON", () => {
  const g = Spec.fromFixture({
    definitions: [filler],
    playerOne: { hand: [unmaking, filler, filler], resource: [filler, filler, filler] },
  });
  const ids = g.playerOne
      .instances(filler)
      .filter((c) => c.zone === "hand")
      .map((c) => c.instanceId),
    cardId = g.playerOne.at(unmaking, "hand").instanceId;
  g.run({ type: "playCard", playerId: "player-one", cardId, discardCostIds: [ids[1]] });
  expect(g.state.cards[ids[1]].zone).toBe("oblivion");
  expect(g.state.cards[ids[0]].zone).toBe("hand");
  expect(g.state.cards[cardId].zone).toBe("standby");
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  settle(saved);
  expect(saved.state.cards[cardId].zone).toBe("accessory");
  expect(saved.playerOne.handCount()).toBe(1);
});
it("Unmaking's queued draw trigger survives its source leaving play", () => {
  const draw = spell([
    { type: "draw", controller: "opponent", amount: 1 },
    {
      type: "sendToOblivion",
      target: { type: "card", controller: "friendly", zones: ["accessory"] },
    },
  ]);
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [draw],
    playerOne: { hand: [draw], accessory: [unmaking] },
  });
  const health = g.playerTwo.health();
  g.playerOne.play(draw);
  settle(g);
  expect(g.playerOne.zone(unmaking)).toBe("oblivion");
  expect(g.playerTwo.health()).toBe(health - 1);
});
it("suppressed Unmaking does not trigger for a draw", () => {
  const draw = spell([
    { type: "suppressAbilities", target: { type: "card", zones: ["accessory"] } },
    { type: "draw", controller: "opponent", amount: 1 },
  ]);
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [draw],
    playerOne: { hand: [draw], accessory: [unmaking] },
  });
  const health = g.playerTwo.health();
  g.playerOne.play(draw);
  settle(g);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerTwo.health()).toBe(health);
});
it("multiple Unmaking copies each trigger and an empty-deck draw loses normally", () => {
  const draw = spell([{ type: "draw", controller: "opponent", amount: 1 }]);
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [draw],
    playerOne: { hand: [draw], accessory: [unmaking, unmaking] },
  });
  const health = g.playerTwo.health();
  g.playerOne.play(draw);
  settle(g);
  expect(g.playerTwo.health()).toBe(health - 2);
  const empty = Spec.fromFixture({
    portalOpen: true,
    definitions: [draw],
    playerOne: { hand: [draw], accessory: [unmaking] },
    playerTwo: { deck: [] },
  });
  empty.playerOne.play(draw);
  settle(empty);
  expect(empty.state.phase).toMatchObject({
    name: "complete",
    winner: "player-one",
    reason: "decked",
  });
});

import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import type { AcEffect, AcTrigger } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const servant = getCard("ac-ac2-031");
const filler = action({
  id: "servant-filler",
  name: "Filler",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const ally = clashCard({
  id: "servant-ally",
  name: "Ally",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
});
function hand(n: number) {
  return Array.from({ length: n }, () => filler);
}
function settle(g: Spec) {
  for (
    let n = 0;
    n < 40 &&
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length;
    n++
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
function observer(event: AcTrigger["event"], effects: readonly AcEffect[]) {
  return clashCard({
    ...ally,
    affiliation: "alpha",
    id: "servant-observer",
    name: "Observer",
    abilities: [
      {
        kind: "triggered",
        text: "Change the hand",
        trigger: { event },
        ...(event === "attackDeclared" ? { observer: { controller: "friendly" as const } } : {}),
        effects,
      },
    ],
  });
}
function observerFirst(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind === "modal" && c.triggerOrder) {
    const first = c.triggerOrder.batch.find((t) => t.sourceId === id)!;
    g.run({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      orderedIds: [
        first.id,
        ...c.triggerOrder.batch.filter((t) => t.id !== first.id).map((t) => t.id),
      ],
    });
    settle(g);
  }
}
it.each([servant, getCard("ac-db1-052"), getCard("ac-ac2-125")])(
  "$name readies exactly the chosen other friendly Clash at seven cards",
  (card) => {
    const g = Spec.fromFixture({
      definitions: [filler, ally],
      playerOne: {
        hand: hand(7),
        clash: [
          { card, ready: false },
          { card: ally, ready: false },
          { card: ally, ready: false },
        ],
      },
      playerTwo: { clash: [{ card: ally, ready: false }] },
    });
    const ids = g.playerOne.instances(ally).map((c) => c.instanceId);
    g.playerOne.endTurn();
    settle(g);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    const c = saved.state.pendingChoices[0];
    expect(c).toHaveProperty("triggerTarget");
    for (const bad of [
      saved.playerOne.at(card, "clash").instanceId,
      saved.playerTwo.at(ally, "clash").instanceId,
      saved.playerOne.at(filler, "hand").instanceId,
    ]) {
      const before = structuredClone(saved.state);
      expect(
        saved.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: bad }),
      ).toBeTruthy();
      expect(saved.state).toEqual(before);
    }
    answer(saved, ids[1]);
    expect(saved.state.cards[ids[1]].ready).toBe(true);
    expect(saved.state.cards[ids[0]].ready).toBe(false);
    expect(saved.playerOne.ready(card)).toBe(false);
  },
);
it.each([6, 8])("Devious Servant checks the seven-card end-turn boundary (%s)", (n) => {
  const g = Spec.fromFixture({
    definitions: [filler, ally],
    playerOne: { hand: hand(n), clash: [servant, { card: ally, ready: false }] },
  });
  g.playerOne.endTurn();
  settle(g);
  if (n >= 7) answer(g, g.playerOne.at(ally, "clash").instanceId);
  else expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.ready(ally)).toBe(n >= 7);
});
it("Devious Servant does not trigger at an opponent's end step", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [filler, ally],
    playerOne: { hand: hand(7), clash: [servant, { card: ally, ready: false }] },
  });
  g.playerTwo.endTurn();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.activePlayer).toBe("player-one");
});
it.each([0, 3, 4])(
  "Devious Servant draws on its own attack with %s cards and immediately updates attack",
  (n) => {
    const g = Spec.fromFixture({
      definitions: [filler],
      playerOne: { hand: hand(n), clash: [servant] },
    });
    expect(g.playerOne.atk(servant)).toBe(n);
    g.playerOne.attack(servant, g.playerTwo.contender());
    settle(g);
    expect(g.playerOne.handCount()).toBe(n + (n <= 3 ? 1 : 0));
    expect(g.playerOne.atk(servant)).toBe(g.playerOne.handCount());
  },
);
it.each([true, false])(
  "Devious Servant checks the attack condition at the event and resolution (discard = %s)",
  (discard) => {
    const change = observer(
      "attackDeclared",
      discard
        ? [{ type: "discardHand", controller: "friendly" }]
        : [{ type: "draw", controller: "friendly", amount: 1 }],
    );
    const g = Spec.fromFixture({
      definitions: [filler, change],
      playerOne: { hand: hand(discard ? 4 : 3), clash: [servant, change] },
    });
    g.playerOne.attack(servant, g.playerTwo.contender());
    settle(g);
    observerFirst(g, g.playerOne.at(change, "clash").instanceId);
    expect(g.playerOne.handCount()).toBe(discard ? 0 : 4);
  },
);
it.each([true, false])(
  "Devious Servant checks the end-turn condition before and after earlier triggers (discard = %s)",
  (discard) => {
    const change = observer(
      "endOfTurn",
      discard
        ? [{ type: "discardHand", controller: "friendly" }]
        : [{ type: "draw", controller: "friendly", amount: 1 }],
    );
    const g = Spec.fromFixture({
      definitions: [filler, ally, change],
      playerOne: {
        hand: hand(discard ? 7 : 6),
        clash: [servant, change, { card: ally, ready: false }],
      },
    });
    g.playerOne.endTurn();
    settle(g);
    observerFirst(g, g.playerOne.at(change, "clash").instanceId);
    if (g.state.pendingChoices[0]?.kind === "target")
      answer(g, g.playerOne.at(ally, "clash").instanceId);
    expect(g.playerOne.ready(ally)).toBe(false);
    expect(g.playerOne.handCount()).toBe(discard ? 0 : 7);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it("another Clash attacking does not draw for Devious Servant", () => {
  const g = Spec.fromFixture({ definitions: [ally], playerOne: { clash: [servant, ally] } });
  g.playerOne.attack(ally, g.playerTwo.contender());
  settle(g);
  expect(g.playerOne.handCount()).toBe(0);
});
it("Devious Servant's mandatory empty-deck attack draw loses the game", () => {
  const g = Spec.fromFixture({ playerOne: { clash: [servant], deck: [] } });
  g.playerOne.attack(servant, g.playerTwo.contender());
  settle(g);
  expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-two", reason: "decked" });
});
it("Devious Servant rejects a second Exclusive without spending cards or resources", () => {
  const g = Spec.fromFixture({
    definitions: [filler],
    playerOne: { clash: [servant], hand: [servant], resource: hand(4) },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(servant)).toContain("Exclusive");
  expect(g.state).toEqual(before);
});
it("Devious Servant finishes the end step when it has no other legal Clash target", () => {
  const g = Spec.fromFixture({
    definitions: [filler],
    playerOne: { hand: hand(7), clash: [{ card: servant, ready: false }] },
  });
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.activePlayer).toBe("player-two");
  expect(g.playerOne.ready(servant)).toBe(false);
});
it("Devious Servant cannot retarget after an earlier end-step trigger removes the declared ally", () => {
  const remove = observer("endOfTurn", [
    {
      type: "returnToHand",
      target: { type: "card", controller: "friendly", zones: ["clash"], exactNames: [ally.name] },
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [filler, ally, remove],
    playerOne: { hand: hand(7), clash: [servant, remove, { card: ally, ready: false }] },
  });
  const id = g.playerOne.at(ally, "clash").instanceId;
  g.playerOne.endTurn();
  settle(g);
  observerFirst(g, g.playerOne.at(remove, "clash").instanceId);
  expect(g.state.pendingChoices[0]).toHaveProperty("triggerTarget");
  answer(g, id);
  expect(g.state.cards[id].zone).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.activePlayer).toBe("player-two");
});

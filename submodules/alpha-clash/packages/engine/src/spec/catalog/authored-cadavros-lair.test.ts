import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcClashgroundCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const lair = getCard("ac-ac6-042");
const green: AcActionCard = {
  id: "lair-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const local: AcClashCard = {
  id: "lair-local",
  name: "Discarded",
  cardType: "clash",
  affiliation: "discarded",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const second: AcClashCard = { ...local, id: "lair-second", name: "Second" };
const outsider: AcClashCard = {
  ...local,
  id: "lair-outsider",
  name: "Outsider",
  affiliation: "alpha",
};
const chosen = { type: "card", zones: ["clash", "clashground"], chosen: true } as const;
const send: AcActionCard = {
  ...green,
  id: "lair-send",
  effects: [{ type: "sendToOblivion", target: chosen }],
};
const bounce: AcActionCard = {
  ...green,
  id: "lair-bounce",
  effects: [{ type: "returnToHand", target: chosen }],
};
const banish: AcActionCard = {
  ...green,
  id: "lair-banish",
  effects: [{ type: "banish", target: chosen }],
};
const resource: AcActionCard = {
  ...green,
  id: "lair-resource",
  effects: [{ type: "tutor", controller: "friendly", target: chosen, destination: "resource" }],
};
const protect: AcActionCard = {
  ...green,
  id: "lair-protect",
  effects: [{ type: "preventSendingToOblivion", target: chosen, duration: "endOfTurn" }],
};
const prevention: AcActionCard = {
  ...green,
  id: "lair-prevention",
  effects: [
    {
      type: "preventNextDamage",
      target: { type: "contender", controller: "friendly" },
      damageType: "any",
      amount: 100,
      duration: "endOfTurn",
    },
  ],
};
const counterBounce: AcActionCard = {
  ...bounce,
  id: "lair-counter-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const negate: AcActionCard = {
  ...green,
  id: "lair-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const emptySend: AcActionCard = {
  ...green,
  id: "lair-empty-send",
  effects: [
    { type: "discard", controller: "friendly", amount: 100 },
    { type: "sendToOblivion", target: chosen },
  ],
};
const sendDraw: AcActionCard = {
  ...green,
  id: "lair-send-draw",
  effects: [
    { type: "sendToOblivion", target: chosen },
    { type: "draw", controller: "friendly", amount: 2 },
  ],
};
const other: AcClashgroundCard = {
  id: "lair-other",
  name: "Other",
  cardType: "clashground",
  colors: [],
  cost: { total: 0 },
  locationName: "Other",
  planet: "Earth",
};
function fixture(inPlay = false, bodies: AcClashCard[] = [local, second, outsider], deckSize = 6) {
  return Spec.fromFixture({
    definitions: [
      green,
      local,
      second,
      outsider,
      send,
      bounce,
      banish,
      resource,
      protect,
      prevention,
      other,
      counterBounce,
      negate,
      emptySend,
      sendDraw,
    ],
    playerOne: {
      hand: [
        send,
        bounce,
        banish,
        resource,
        protect,
        prevention,
        other,
        emptySend,
        sendDraw,
        ...(inPlay ? [] : [lair]),
      ],
      clashground: inPlay ? [lair] : [],
      clash: bodies,
      resource: [green, green, green],
      deck: Array.from({ length: deckSize }, () => green),
    },
    playerTwo: { hand: [counterBounce, negate, other], clash: [local], deck: [green, green] },
  });
}
function settle(g: Spec) {
  while (
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete"
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
function enter(g: Spec) {
  g.playerOne.play(lair);
  settle(g);
}
it("matches printed title and resource cost", () => {
  expect(lair).toMatchObject({
    name: "Cadavros' Lair",
    cardType: "clashground",
    cost: { total: 3, pips: { green: 2 } },
  });
  expect(lair.abilities?.some((a) => a.kind === "unparsed")).toBe(false);
});
it.each(["yes", "no"])(
  "sends the chosen friendly Discarded before optional draw=%s",
  (decision) => {
    const g = fixture();
    const before = g.playerOne.handCount();
    enter(g);
    const c = g.state.pendingChoices[0];
    expect(c.kind).toBe("target");
    if (c.kind !== "target") throw new Error("Missing target");
    expect(c.candidates).toEqual(
      expect.arrayContaining([
        g.playerOne.at(local, "clash").instanceId,
        g.playerOne.at(second, "clash").instanceId,
      ]),
    );
    expect(c.candidates).not.toContain(g.playerTwo.at(local, "clash").instanceId);
    expect(c.candidates).not.toContain(g.playerOne.at(outsider, "clash").instanceId);
    answer(g, g.playerOne.at(second, "clash").instanceId);
    expect(g.playerOne.at(second, "oblivion")).toBeDefined();
    expect(g.playerOne.handCount()).toBe(before - 1);
    expect(g.state.pendingChoices[0].kind).toBe("option");
    answer(g, decision);
    expect(g.playerOne.handCount()).toBe(before - 1 + (decision === "yes" ? 3 : 0));
  },
);
it("no friendly Discarded target means no draw", () => {
  const g = fixture(false, [outsider]);
  const before = g.playerOne.handCount();
  enter(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(before - 1);
});
it("a prohibited send cannot satisfy the draw condition", () => {
  const g = fixture(false, [local]);
  g.playerOne.play(protect, g.playerOne.at(local, "clash"));
  settle(g);
  enter(g);
  if (g.state.pendingChoices[0]?.kind === "target")
    answer(g, g.playerOne.at(local, "clash").instanceId);
  expect(g.playerOne.at(local, "clash")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([send, bounce, banish])(
  "leaving play via $id loses health equal to the live hand",
  (action) => {
    const g = fixture(true);
    const health = g.playerOne.health();
    g.playerOne.play(action, g.playerOne.at(lair, "clashground"));
    settle(g);
    expect(g.playerOne.health()).toBe(health - g.playerOne.handCount());
  },
);
it("resource movement stays in play and does not lose health", () => {
  const g = fixture(true);
  const health = g.playerOne.health();
  g.playerOne.play(resource, g.playerOne.at(lair, "clashground"));
  settle(g);
  expect(g.playerOne.health()).toBe(health);
  expect(g.playerOne.at(lair, "resource")).toBeDefined();
});
it("replacement triggers the departing Lair's controller's health loss", () => {
  const g = fixture(true);
  const health = g.playerOne.health();
  const opposing = g.playerTwo.health();
  g.playerOne.play(other);
  settle(g);
  expect(g.playerOne.health()).toBe(health - g.playerOne.handCount());
  expect(g.playerTwo.health()).toBe(opposing);
});
it("damage prevention does not prevent health loss", () => {
  const g = fixture(true);
  g.playerOne.play(prevention);
  settle(g);
  const health = g.playerOne.health();
  g.playerOne.play(send, g.playerOne.at(lair, "clashground"));
  settle(g);
  expect(g.playerOne.health()).toBe(health - g.playerOne.handCount());
});
it("a saved draw choice retains the completed sacrifice", () => {
  const g = fixture();
  enter(g);
  answer(g, g.playerOne.at(local, "clash").instanceId);
  const saved = Spec.fromState(structuredClone(g.state));
  const before = saved.playerOne.handCount();
  answer(saved, "yes");
  expect(saved.playerOne.handCount()).toBe(before + 3);
  expect(saved.playerOne.at(local, "oblivion")).toBeDefined();
});

it("negation prevents entry, sacrifice, draw, and the leaves-play effect", () => {
  const g = fixture();
  const health = g.playerOne.health();
  const deck = g.state.deckOrder["player-one"].length;
  g.playerOne.play(lair);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.at(lair, "oblivion")).toBeDefined();
  expect(g.playerOne.at(local, "clash")).toBeDefined();
  expect(g.playerOne.health()).toBe(health);
  expect(g.state.deckOrder["player-one"].length).toBe(deck);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a response removing the only eligible Clash lets the Lair enter without a draw", () => {
  const g = fixture(false, [local]);
  g.playerOne.play(lair);
  g.playerTwo.respond(counterBounce, g.playerOne.at(local, "clash"));
  settle(g);
  expect(g.playerOne.at(lair, "clashground")).toBeDefined();
  expect(g.playerOne.at(local, "hand")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("zero cards in hand causes zero health loss", () => {
  const g = fixture(true);
  const health = g.playerOne.health();
  g.playerOne.play(emptySend, g.playerOne.at(lair, "clashground"));
  settle(g);
  while (g.state.pendingChoices.length) {
    const choice = g.state.pendingChoices[0];
    if (choice.kind !== "target" || !choice.discard) throw new Error("Expected discard choice");
    answer(g, choice.candidates[0]);
  }
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerOne.health()).toBe(health);
});
it("the leaving trigger counts the hand on resolution after the enclosing Action draws", () => {
  const g = fixture(true);
  const health = g.playerOne.health();
  const hand = g.playerOne.handCount();
  g.playerOne.play(sendDraw, g.playerOne.at(lair, "clashground"));
  settle(g);
  expect(g.playerOne.handCount()).toBe(hand + 1);
  expect(g.playerOne.health()).toBe(health - hand - 1);
});
it("the opponent cannot answer the controller's target or draw choice", () => {
  const g = fixture();
  enter(g);
  const target = g.state.pendingChoices[0];
  g.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: target.id,
    optionId: g.playerOne.at(local, "clash").instanceId,
  });
  answer(g, g.playerOne.at(local, "clash").instanceId);
  const draw = g.state.pendingChoices[0];
  g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: draw.id, optionId: "yes" });
  answer(g, "no");
});
it("choosing to draw three with an insufficient deck loses through the draw rule", () => {
  const g = fixture(false, [local], 2);
  enter(g);
  answer(g, g.playerOne.at(local, "clash").instanceId);
  answer(g, "yes");
  expect(g.state.phase.name).toBe("complete");
  expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-two" });
});

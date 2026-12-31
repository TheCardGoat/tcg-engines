import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const ember = getCard("ac-ac4-028");
const resource: AcActionCard = {
  id: "ember-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const a: AcClashCard = {
  id: "ember-a",
  name: "A",
  cardType: "clash",
  colors: ["black"],
  cost: { total: 2, pips: { black: 1 } },
  attack: 4,
  defense: 4,
  keywords: ["flight"],
  abilities: [
    {
      kind: "triggered",
      text: "Draw on Enter",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 2 }],
    },
    {
      kind: "activated",
      text: "Gain health",
      phase: "primary",
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
  ],
};
const b: AcClashCard = { ...a, id: "ember-b", name: "B", cost: { total: 3, pips: { black: 2 } } };
const ally: AcClashCard = { ...a, id: "ember-ally", name: "Ally", abilities: [], keywords: [] };
const seed: AcActionCard = {
  ...resource,
  id: "ember-discard",
  name: "Discard",
  effects: [{ type: "discard", controller: "friendly", amount: 2 }],
};
const send: AcActionCard = {
  ...resource,
  id: "ember-send",
  name: "Send",
  effects: [{ type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const bounce: AcActionCard = {
  ...send,
  id: "ember-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const defeat: AcActionCard = {
  ...send,
  id: "ember-defeat",
  name: "Defeat",
  effects: [{ type: "defeat", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const revive: AcActionCard = {
  ...send,
  id: "ember-revive",
  name: "Revive",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "card", zones: ["oblivion"], chosen: true },
      destination: "clash",
      suppressUntilEndOfTurn: true,
    },
  ],
};
function fixture(health = 30) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [a, b, ally, resource, seed, send, bounce, defeat, revive],
    playerOne: {
      health,
      hand: [ember, seed, a, b, send, bounce, defeat, revive],
      resource: [resource, resource, resource, resource],
      clash: [ally],
      oblivion: [ally],
      deck: [resource, resource, resource, resource, resource],
    },
    playerTwo: { clash: [ally], deck: [resource, resource, resource] },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
function select(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing selection");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error(`Missing ${label}`);
  choose(g, o.id);
}
function discard(g: Spec) {
  g.playerOne.play(seed);
  settle(g);
  choose(g, g.playerOne.at(a, "hand").instanceId);
  choose(g, g.playerOne.at(b, "hand").instanceId);
}
function play(g: Spec) {
  g.playerOne.play(ember);
  settle(g);
}
it("returns both selected discards, loses their printed total costs, and suppresses their Enter effects", () => {
  const g = fixture();
  discard(g);
  const before = g.playerOne.handCount();
  play(g);
  select(g, "B");
  select(g, "A");
  expect(g.playerOne.health()).toBe(25);
  expect(g.playerOne.handCount()).toBe(before - 1);
  expect(g.playerOne.at(a, "clash").ready).toBe(true);
  expect(g.playerOne.at(b, "clash").ready).toBe(true);
  expect(effectiveKeywords(g.state, g.playerOne.at(a, "clash").instanceId)).not.toContain("flight");
  expect(g.state.cards[g.playerOne.at(ally, "clash").instanceId].temporaryMods).toHaveLength(0);
});
it("may select zero cards", () => {
  const g = fixture();
  discard(g);
  play(g);
  select(g, "Done");
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerOne.at(a, "oblivion")).toBeDefined();
  expect(g.playerOne.at(b, "oblivion")).toBeDefined();
});
it("may select only one card", () => {
  const g = fixture();
  discard(g);
  play(g);
  select(g, "A");
  select(g, "Done");
  expect(g.playerOne.health()).toBe(28);
  expect(g.playerOne.at(b, "oblivion")).toBeDefined();
});
it("selection excludes old Oblivion cards and opponent cards", () => {
  const g = fixture();
  discard(g);
  play(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing selection");
  expect(c.options.map((o) => o.label)).toEqual(["A", "B", "Done"]);
});
it("no cards are eligible without a discard", () => {
  const g = fixture();
  play(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.health()).toBe(30);
});
it("recovered cards cannot attack or activate abilities during this turn", () => {
  const g = fixture();
  discard(g);
  play(g);
  select(g, "A");
  select(g, "Done");
  const recovered = g.playerOne.at(a, "clash");
  expect(g.playerOne.attackFail(recovered, g.playerTwo.contender())).toContain("effect");
  expect(g.playerOne.activateFail(recovered, 1)).toContain("suppressed");
});
it.each([send, bounce, defeat])(
  "leaving play through %s is replaced by banishment this turn",
  (effect) => {
    const g = fixture();
    discard(g);
    play(g);
    select(g, "A");
    select(g, "Done");
    const recovered = g.playerOne.at(a, "clash");
    g.playerOne.play(effect, recovered);
    settle(g);
    expect(g.state.cards[recovered.instanceId].zone).toBe("banished");
  },
);
it("suppression, attack restriction, and replacement expire at end of turn", () => {
  const g = fixture();
  discard(g);
  play(g);
  select(g, "A");
  select(g, "Done");
  const recovered = g.playerOne.at(a, "clash");
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  g.playerOne.pass();
  expect(effectiveKeywords(g.state, recovered.instanceId)).toContain("flight");
  g.playerOne.activate(recovered, 1);
  settle(g);
  expect(g.playerOne.health()).toBe(29);
  g.playerOne.play(bounce, recovered);
  settle(g);
  expect(g.state.cards[recovered.instanceId].zone).toBe("hand");
});
it("saved selection preserves discard provenance and the later health cost", () => {
  const g = fixture();
  discard(g);
  play(g);
  select(g, "B");
  const h = Spec.fromState(structuredClone(g.state));
  select(h, "A");
  expect(h.playerOne.health()).toBe(25);
  expect(h.playerOne.at(a, "clash")).toBeDefined();
});
it("all cards return and receive restrictions before a lethal health loss ends the game", () => {
  const g = fixture(4);
  discard(g);
  play(g);
  select(g, "A");
  select(g, "B");
  expect(g.playerOne.health()).toBe(-1);
  expect(g.state.phase).toEqual({
    name: "complete",
    winner: "player-two",
    reason: "contenderDefeated",
  });
  expect(g.playerOne.at(a, "clash").temporaryMods.some((m) => m.preventAttacking)).toBe(true);
  expect(g.playerOne.at(b, "clash").temporaryMods.some((m) => m.banishOnLeave)).toBe(true);
});
it("a prior turn's discards are not eligible", () => {
  const g = fixture();
  discard(g);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  g.playerOne.pass();
  play(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(a, "oblivion")).toBeDefined();
});
it("a discarded card sent back to Oblivion as a new object is not eligible", () => {
  const g = fixture();
  discard(g);
  g.playerOne.play(revive, g.playerOne.at(a, "oblivion"));
  settle(g);
  g.playerOne.play(send, g.playerOne.at(a, "clash"));
  settle(g);
  play(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing selection");
  expect(c.options.map((o) => o.label)).toEqual(["B", "Done"]);
});
it.each([send, defeat])("a Clash put in Oblivion by %s is not a discard", (effect) => {
  const g = fixture();
  g.playerOne.play(effect, g.playerOne.at(ally, "clash"));
  settle(g);
  play(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.health()).toBe(30);
});
it("a discarded Clash that cannot enter play causes no health loss or modifiers", () => {
  const blocked: AcClashCard = {
    ...a,
    id: "ember-blocked",
    name: "Blocked",
    cannotPutIntoPlay: true,
  };
  const discardOne: AcActionCard = {
    ...seed,
    id: "ember-discard-one",
    effects: [{ type: "discard", controller: "friendly", amount: 1 }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [blocked, resource, discardOne],
    playerOne: {
      hand: [ember, discardOne, blocked],
      resource: [resource, resource, resource, resource],
      deck: [resource, resource],
    },
    playerTwo: { deck: [resource] },
  });
  g.playerOne.play(discardOne);
  settle(g);
  choose(g, g.playerOne.at(blocked, "hand").instanceId);
  play(g);
  select(g, "Blocked");
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerOne.at(blocked, "oblivion").temporaryMods).toHaveLength(0);
});
it("health loss counts successful entries only when one chosen card cannot enter", () => {
  const blocked: AcClashCard = {
    ...a,
    id: "ember-blocked",
    name: "Blocked",
    cannotPutIntoPlay: true,
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [blocked, b, seed, resource],
    playerOne: {
      hand: [ember, seed, blocked, b],
      resource: [resource, resource, resource, resource],
      deck: [resource, resource],
    },
    playerTwo: { deck: [resource] },
  });
  g.playerOne.play(seed);
  settle(g);
  choose(g, g.playerOne.at(blocked, "hand").instanceId);
  choose(g, g.playerOne.at(b, "hand").instanceId);
  play(g);
  select(g, "Blocked");
  select(g, "B");
  expect(g.playerOne.health()).toBe(27);
  expect(g.playerOne.at(blocked, "oblivion")).toBeDefined();
  expect(g.playerOne.at(b, "clash")).toBeDefined();
});
it("a zero-cost Clash returns without costing Health", () => {
  const zero: AcClashCard = { ...a, id: "ember-zero", name: "Zero", cost: { total: 0 } };
  const discardOne: AcActionCard = {
    ...seed,
    id: "ember-discard-one",
    effects: [{ type: "discard", controller: "friendly", amount: 1 }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [zero, resource, discardOne],
    playerOne: {
      hand: [ember, discardOne, zero],
      resource: [resource, resource, resource, resource],
      deck: [resource],
    },
    playerTwo: { deck: [resource] },
  });
  g.playerOne.play(discardOne);
  settle(g);
  choose(g, g.playerOne.at(zero, "hand").instanceId);
  play(g);
  select(g, "Zero");
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerOne.at(zero, "clash")).toBeDefined();
});
it("a card discarded to pay an activated ability cost is eligible", () => {
  const costCard: AcClashCard = {
    ...a,
    id: "ember-cost-discard",
    name: "Cost Discard",
    abilities: [
      {
        kind: "activated",
        text: "Discard this",
        activation: "hand",
        phase: "primary",
        cost: { kind: "discardSelf" },
        effects: [],
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [costCard, resource],
    playerOne: {
      hand: [ember, costCard],
      resource: [resource, resource, resource, resource],
      deck: [resource],
    },
    playerTwo: { deck: [resource] },
  });
  g.playerOne.activate(costCard);
  settle(g);
  play(g);
  select(g, "Cost Discard");
  expect(g.playerOne.health()).toBe(28);
  expect(g.playerOne.at(costCard, "clash")).toBeDefined();
});
it("an Expansion draw-step discard is eligible", () => {
  const drawDiscard: AcClashCard = {
    ...ally,
    id: "ember-draw-discard",
    abilities: [{ kind: "static", text: "Discard after the Expansion draw", expansionDiscard: 1 }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    activePlayer: "player-two",
    definitions: [a, drawDiscard, resource],
    playerOne: {
      hand: [ember, a],
      clash: [drawDiscard],
      resource: [resource, resource, resource, resource],
      deck: [resource, resource],
    },
    playerTwo: { deck: [resource] },
  });
  g.playerTwo.endTurn();
  choose(g, g.playerOne.at(a, "hand").instanceId);
  g.playerOne.pass();
  play(g);
  select(g, "A");
  expect(g.playerOne.health()).toBe(28);
  expect(g.playerOne.at(a, "clash")).toBeDefined();
});
it("an Action discarded this turn is not a Clash recovery target", () => {
  const discardOne: AcActionCard = {
    ...seed,
    id: "ember-discard-one",
    effects: [{ type: "discard", controller: "friendly", amount: 1 }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, discardOne],
    playerOne: {
      hand: [ember, discardOne, resource],
      resource: [resource, resource, resource, resource],
      deck: [resource],
    },
    playerTwo: { deck: [resource] },
  });
  g.playerOne.play(discardOne);
  settle(g);
  choose(g, g.playerOne.at(resource, "hand").instanceId);
  play(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(resource, "oblivion")).toBeDefined();
});
it("the second player recovers only their own discarded cards and pays their Health", () => {
  const discardOne: AcActionCard = {
    ...seed,
    id: "ember-discard-one",
    effects: [{ type: "discard", controller: "friendly", amount: 1 }],
  };
  const g = Spec.fromFixture({
    turnNumber: 4,
    activePlayer: "player-two",
    definitions: [a, resource, discardOne],
    playerTwo: {
      health: 30,
      hand: [ember, discardOne, a],
      resource: [resource, resource, resource, resource],
      deck: [resource],
    },
    playerOne: { deck: [resource] },
  });
  g.playerTwo.play(discardOne);
  settle(g);
  choose(g, g.playerTwo.at(a, "hand").instanceId);
  g.playerTwo.play(ember);
  settle(g);
  select(g, "A");
  expect(g.playerTwo.health()).toBe(28);
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerTwo.at(a, "clash")).toBeDefined();
});

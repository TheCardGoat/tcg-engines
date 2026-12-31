import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const mean = getCard("ac-ac1-071");
const first: AcClashCard = {
  id: "ms-first",
  name: "First",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 6,
};
const second: AcClashCard = { ...first, id: "ms-second", name: "Second" };
const resource: AcActionCard = {
  id: "ms-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const defeat: AcActionCard = {
  ...resource,
  id: "ms-defeat",
  name: "Defeat",
  effects: [{ type: "defeat", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const send: AcActionCard = {
  ...defeat,
  id: "ms-send",
  name: "Send",
  effects: [{ type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } }],
};
function fixture(health = 30, counters = 3, opposing = first) {
  const seed: AcActionCard = {
    ...resource,
    id: "ms-seed",
    name: "Seed Counters",
    effects: [
      {
        type: "addCounters",
        target: { type: "card", controller: "friendly", zones: ["clash"], exactNames: ["First"] },
        counter: "streak",
        amount: counters,
      },
      {
        type: "addCounters",
        target: { type: "card", controller: "friendly", zones: ["clash"], exactNames: ["First"] },
        counter: "other",
        amount: 2,
      },
      {
        type: "addCounters",
        target: { type: "card", controller: "opponent", zones: ["clash"], exactNames: ["First"] },
        counter: "streak",
        amount: 1,
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [first, second, resource, defeat, send, seed, opposing],
    playerOne: {
      contender: mean,
      health,
      hand: [seed, defeat, send],
      clash: [first, second],
      deck: [resource, resource, resource],
    },
    playerTwo: { clash: [opposing], deck: [resource, resource] },
  });
  g.playerOne.play(seed);
  settle(g);
  return g;
}

function select(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing card choice");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
}
function count(g: Spec, value: number) {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: String(value) });
}
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function move(g: Spec, n: number) {
  g.playerOne.activate(mean, 0);
  select(g, "First");
  select(g, "Second");
  count(g, n);
}
it.each([0, 1, 3])("moves the chosen number %s of Streak Counters", (n) => {
  const g = fixture();
  move(g, n);
  expect(g.playerOne.at(first, "clash").counters.streak).toBe(3 - n);
  expect(g.playerOne.at(second, "clash").counters.streak ?? 0).toBe(n);
  expect(g.playerOne.at(first, "clash").counters.other).toBe(2);
  expect(g.playerTwo.at(first, "clash").counters.streak).toBe(1);
});
it("the destination excludes the selected source and opposing cards", () => {
  const g = fixture();
  g.playerOne.activate(mean, 0);
  select(g, "First");
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing destination");
  expect(c.options.map((o) => o.label)).toEqual(["Second"]);
});
it("a count above available counters is rejected without changing state", () => {
  const g = fixture();
  g.playerOne.activate(mean, 0);
  select(g, "First");
  select(g, "Second");
  const c = g.state.pendingChoices[0],
    before = structuredClone(g.state);
  g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: "4" });
  expect(g.state).toEqual(before);
  count(g, 2);
});
it("the transfer's source and destination survive saving at the count choice", () => {
  const g = fixture();
  g.playerOne.activate(mean, 0);
  select(g, "First");
  select(g, "Second");
  const saved = Spec.fromState(structuredClone(g.state));
  count(saved, 2);
  expect(saved.playerOne.at(first, "clash").counters.streak).toBe(1);
  expect(saved.playerOne.at(second, "clash").counters.streak).toBe(2);
});
it("the transfer is limited to once per turn even when moving zero", () => {
  const g = fixture();
  move(g, 0);
  const before = structuredClone(g.state);
  g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.contender().instanceId,
    abilityIndex: 0,
  });
  expect(g.state).toEqual(before);
});
it("the transfer limit resets on the next turn", () => {
  const g = fixture();
  move(g, 1);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  g.playerOne.pass();
  move(g, 1);
  expect(g.playerOne.at(first, "clash").counters.streak).toBe(1);
});
it("health above thirty disables activation and the granted Defeat effect", () => {
  const g = fixture(31),
    before = structuredClone(g.state);
  g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.contender().instanceId,
    abilityIndex: 0,
  });
  expect(g.state).toEqual(before);
  g.playerOne.play(defeat, g.playerOne.at(first, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([10, 9])("health %s grants +1/+1 and Superspeed only to streaked friendly cards", (h) => {
  const g = fixture(h);
  expect(g.playerOne.atk(first)).toBe(4);
  expect(g.playerOne.dfn(first)).toBe(7);
  expect(effectiveKeywords(g.state, g.playerOne.at(first, "clash").instanceId)).toContain(
    "superspeed",
  );
  expect(g.playerOne.atk(second)).toBe(3);
  expect(g.playerTwo.atk(first)).toBe(3);
});
it("health eleven does not grant the lower threshold's bonus", () => {
  const g = fixture(11);
  expect(g.playerOne.atk(first)).toBe(3);
  expect(g.playerOne.dfn(first)).toBe(6);
  expect(effectiveKeywords(g.state, g.playerOne.at(first, "clash").instanceId)).not.toContain(
    "superspeed",
  );
});
it("moving the final counter transfers the live lower-threshold bonuses", () => {
  const g = fixture(10);
  move(g, 3);
  expect(g.playerOne.atk(first)).toBe(3);
  expect(g.playerOne.atk(second)).toBe(4);
  expect(effectiveKeywords(g.state, g.playerOne.at(first, "clash").instanceId)).not.toContain(
    "superspeed",
  );
  expect(effectiveKeywords(g.state, g.playerOne.at(second, "clash").instanceId)).toContain(
    "superspeed",
  );
});
it("a streaked friendly Clash gets an optional Defeat draw", () => {
  const g = fixture();
  g.playerOne.play(defeat, g.playerOne.at(first, "clash"));
  settle(g);
  const c = g.state.pendingChoices[0];
  expect(c.kind).toBe("option");
  expect(c.playerId).toBe("player-one");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: "yes" });
  settle(g);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerOne.at(first, "oblivion")).toBeDefined();
});
it("the granted Defeat draw may be declined", () => {
  const g = fixture();
  g.playerOne.play(defeat, g.playerOne.at(first, "clash"));
  settle(g);
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: "no" });
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
});
it("sending a streaked card to Oblivion does not grant a Defeat draw", () => {
  const g = fixture();
  g.playerOne.play(send, g.playerOne.at(first, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(1);
});
it("an unstreaked friendly card gets no Defeat draw", () => {
  const g = fixture();
  g.playerOne.play(defeat, second);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("an opposing streaked card gets no Defeat draw from this Contender", () => {
  const g = fixture();
  g.playerOne.play(defeat, g.playerTwo.at(first, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});

it("the transfer cannot activate during a Clash", () => {
  const g = fixture();
  g.playerOne.attack(g.playerOne.at(first, "clash"), g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.contender().instanceId,
    abilityIndex: 0,
  });
  expect(g.state).toEqual(before);
});
it("source selection survives a save before choosing the destination", () => {
  const g = fixture();
  g.playerOne.activate(mean, 0);
  select(g, "First");
  const saved = Spec.fromState(structuredClone(g.state));
  select(saved, "Second");
  count(saved, 2);
  expect(saved.playerOne.at(second, "clash").counters.streak).toBe(2);
});
it("zero available Streak Counters permit only a zero declaration", () => {
  const g = fixture(30, 0);
  g.playerOne.activate(mean, 0);
  select(g, "First");
  select(g, "Second");
  const c = g.state.pendingChoices[0];
  if (c.kind !== "count") throw new Error("Missing count");
  expect(c.max).toBe(0);
  count(g, 0);
  expect(g.playerOne.at(first, "clash").counters.other).toBe(2);
});
it("the granted Defeat choice survives saving while the source is marked", () => {
  const g = fixture();
  g.playerOne.play(defeat, g.playerOne.at(first, "clash"));
  settle(g);
  const saved = Spec.fromState(structuredClone(g.state)),
    c = saved.state.pendingChoices[0];
  saved.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: "yes" });
  settle(saved);
  expect(saved.playerOne.at(first, "oblivion")).toBeDefined();
  expect(saved.playerOne.handCount()).toBe(2);
});
it("granted Superspeed defeats a lethal opponent before it can deal clash damage", () => {
  const foe: AcClashCard = { ...first, id: "ms-foe", attack: 9, defense: 4 };
  const g = fixture(10, 3, foe);
  g.playerOne.attack(g.playerOne.at(first, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([foe]);
  g.clashToDamage();
  expect(g.playerTwo.at(foe, "oblivion")).toBeDefined();
  expect(g.playerOne.at(first, "clash").clashDamage).toBe(0);
});
it("a transfer with only one friendly Clash creates no destination or count decision", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [first],
    playerOne: { contender: mean, clash: [first] },
  });
  g.playerOne.activate(mean, 0);
  select(g, "First");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("the second player's transfer moves only their own counters", () => {
  const seed: AcActionCard = {
    ...resource,
    id: "ms-p2-seed",
    effects: [
      {
        type: "addCounters",
        target: { type: "card", controller: "friendly", zones: ["clash"], exactNames: ["First"] },
        counter: "streak",
        amount: 2,
      },
    ],
  };
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 3,
    definitions: [first, second, resource, seed],
    playerOne: { clash: [first], deck: [resource] },
    playerTwo: { contender: mean, clash: [first, second], hand: [seed], deck: [resource] },
  });
  g.playerTwo.play(seed);
  settle(g);
  g.playerTwo.activate(mean, 0);
  select(g, "First");
  select(g, "Second");
  count(g, 2);
  expect(g.playerTwo.at(first, "clash").counters.streak).toBe(0);
  expect(g.playerTwo.at(second, "clash").counters.streak).toBe(2);
  expect(g.playerOne.at(first, "clash").counters.streak ?? 0).toBe(0);
});

import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const haven = getCard("ac-ac2-081");
const hero: AcContenderCard = {
  id: "improv-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const relic: AcAccessoryCard = {
  id: "improv-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const weapon: AcAccessoryCard = {
  ...relic,
  id: "improv-weapon",
  name: "Weapon",
  subtype: "weapon",
  attachCost: {},
};
const kill: AcActionCard = {
  id: "improv-kill",
  name: "Defeat",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "defeat",
      target: { type: "card", controller: "friendly", cardTypes: ["clash"], chosen: true },
    },
  ],
};
const send: AcActionCard = {
  ...kill,
  id: "improv-send",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", controller: "friendly", cardTypes: ["clash"], chosen: true },
    },
  ],
};
function fixture(count = 3, hasRelic = true, counter = "collection", health = 20) {
  const prepare: AcActionCard = {
    ...kill,
    id: "improv-prepare",
    effects: [
      {
        type: "addCounters",
        target: { type: "card", controller: "friendly", subtypes: ["relic"] },
        counter,
        amount: count,
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, relic, weapon, kill, send, prepare],
    playerOne: {
      contender: hero,
      health,
      clash: [haven],
      accessory: hasRelic ? [relic, weapon] : [weapon],
      hand: [kill, send, prepare],
    },
    playerTwo: { contender: hero, health: 20, accessory: [relic] },
  });
  g.playerOne.playAndResolve(prepare);
  return g;
}
function defeat(g: Spec) {
  g.playerOne.play(kill, haven);
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).pass();
}
function choose(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "target" || !c.triggerTarget) throw new Error("Expected declared target");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
function declare(g: Spec, player = "player-one") {
  choose(g, g.playerOne.at(relic, "accessory").instanceId);
  choose(
    g,
    player === "player-one"
      ? g.playerOne.contender().instanceId
      : g.playerTwo.contender().instanceId,
  );
}
function answer(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "option") throw new Error("Expected optional payment");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
it.each(["player-one", "player-two"])(
  "pays three counters to heal chosen %s Contender",
  (player) => {
    const g = fixture(5);
    defeat(g);
    declare(g, player);
    expect(g.playerOne.at(relic, "accessory").counters.collection).toBe(5);
    answer(g, "yes");
    expect(g.playerOne.at(relic, "accessory").counters.collection).toBe(2);
    expect(g.playerOne.health()).toBe(player === "player-one" ? 23 : 20);
    expect(g.playerTwo.health()).toBe(player === "player-two" ? 23 : 20);
    expect(g.state.moveLog.some((entry) => entry.type === "ability.cost.counters")).toBe(true);
  },
);
it("declining neither removes counters nor heals", () => {
  const g = fixture();
  defeat(g);
  declare(g);
  answer(g, "no");
  expect(g.playerOne.at(relic, "accessory").counters.collection).toBe(3);
  expect(g.playerOne.health()).toBe(20);
});
it.each([0, 1, 2])("%s Collection Counters cannot pay and none are removed", (count) => {
  const g = fixture(count);
  defeat(g);
  declare(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(relic, "accessory").counters.collection ?? 0).toBe(count);
  expect(g.playerOne.health()).toBe(20);
});
it("other counter names cannot pay the Collection cost", () => {
  const g = fixture(5, true, "bounty");
  defeat(g);
  declare(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(relic, "accessory").counters.bounty).toBe(5);
  expect(g.playerOne.health()).toBe(20);
});
it("no friendly Relic removes the trigger without a heal", () => {
  const g = fixture(3, false);
  defeat(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.health()).toBe(20);
  expect(g.state.moveLog.some((entry) => entry.type === "trigger.illegal")).toBe(true);
});
it("the Relic declaration rejects an opposing Relic and a friendly Weapon without mutation", () => {
  const g = fixture();
  defeat(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  for (const id of [
    g.playerTwo.at(relic, "accessory").instanceId,
    g.playerOne.at(weapon, "accessory").instanceId,
  ]) {
    expect(
      g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it("the second declaration accepts only Contenders", () => {
  const g = fixture();
  defeat(g);
  choose(g, g.playerOne.at(relic, "accessory").instanceId);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: g.playerOne.at(relic, "accessory").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("saved payment keeps both targets and rejects a wrong player", () => {
  const g = fixture();
  defeat(g);
  declare(g, "player-two");
  const saved = Spec.fromState(structuredClone(g.state));
  const c = saved.state.pendingChoices[0];
  const before = structuredClone(saved.state);
  expect(
    saved.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "yes" }),
  ).toBeTruthy();
  expect(saved.state).toEqual(before);
  answer(saved, "yes");
  expect(saved.playerTwo.health()).toBe(23);
  expect(g.playerTwo.health()).toBe(20);
});
it("sending Haven does not trigger its Defeat ability", () => {
  const g = fixture();
  g.playerOne.playAndResolve(send, haven);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(relic, "accessory").counters.collection).toBe(3);
  expect(g.playerOne.health()).toBe(20);
});

it("exactly three counters pay once and no payment remains pending", () => {
  const g = fixture();
  defeat(g);
  declare(g);
  answer(g, "yes");
  expect(g.playerOne.at(relic, "accessory").counters.collection).toBe(0);
  expect(g.playerOne.health()).toBe(23);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.filter((entry) => entry.type === "ability.cost.counters")).toHaveLength(1);
});
it("healing respects maximum health after full payment", () => {
  const g = fixture(3, true, "collection", 39);
  defeat(g);
  declare(g);
  answer(g, "yes");
  expect(g.playerOne.health()).toBe(40);
  expect(g.playerOne.at(relic, "accessory").counters.collection).toBe(0);
});
it("saving after the Relic declaration preserves the independent Contender slot", () => {
  const g = fixture();
  defeat(g);
  choose(g, g.playerOne.at(relic, "accessory").instanceId);
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, saved.playerTwo.contender().instanceId);
  answer(saved, "yes");
  expect(saved.playerTwo.health()).toBe(23);
  expect(saved.playerOne.at(relic, "accessory").counters.collection).toBe(0);
  expect(g.playerOne.at(relic, "accessory").counters.collection).toBe(3);
});

import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const gamma = getCard("ac-ac3-053");
const hero: AcContenderCard = {
  id: "gamma-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const magnate: AcClashCard = {
  id: "gamma-magnate",
  name: "Magnate, Helper",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 4,
  defense: 10,
};
const other: AcClashCard = { ...magnate, id: "gamma-other", name: "Other" };
const green: AcActionCard = {
  id: "gamma-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const buff: AcActionCard = { ...green, id: "gamma-buff", name: "Buff", subtype: "clash-buff" };
const bounce: AcActionCard = {
  ...green,
  id: "gamma-bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
    },
  ],
};
function fixture(hand: readonly (AcActionCard | AcClashCard)[] = [green, buff], source = magnate) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, source, other, green, buff, bounce],
    playerOne: {
      contender: hero,
      hand: [gamma, bounce],
      clash: [source],
      resource: [green],
      deck: [green, green],
    },
    playerTwo: { contender: hero, hand, clash: [other], deck: [green, green] },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 20 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function grant(g: Spec, source = magnate) {
  g.playerOne.play(gamma, g.playerOne.at(source, "clash"));
  settle(g);
}
function hit(g: Spec, source = magnate) {
  g.playerOne.attack(source, g.playerTwo.contender());
  g.clashToDamage();
}
function select(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing hand choice");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
}
it("reveals the damaged Contender's whole hand and lets the Magnate controller banish a non-Buff card", () => {
  const g = fixture();
  grant(g);
  hit(g);
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing hand selection");
  expect(c.playerId).toBe("player-one");
  expect(c.options.map((o) => o.label)).toEqual(["Green", "Done"]);
  expect(
    g.state.moveLog
      .filter((e) => e.type === "effect.reveal" && e.playerId === "player-two")
      .map((e) => e.message),
  ).toEqual(["Green is revealed.", "Buff is revealed."]);
  select(g, "Green");
  expect(g.playerTwo.at(green, "banished")).toBeDefined();
  expect(g.playerTwo.at(buff, "hand")).toBeDefined();
  expect(g.playerTwo.health()).toBe(26);
});
it("the controller may choose no card after the forced reveal", () => {
  const g = fixture();
  grant(g);
  hit(g);
  select(g, "Done");
  expect(g.playerTwo.handCount()).toBe(2);
  expect(g.state.moveLog.some((e) => e.type === "effect.revealHand")).toBe(true);
});
it.each([{ hand: [] }, { hand: [buff] }])(
  "no banish choice is needed when the hand has no eligible card: $hand.length",
  ({ hand }) => {
    const g = fixture(hand);
    grant(g);
    hit(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.handCount()).toBe(hand.length);
    expect(g.state.moveLog.some((e) => e.type === "effect.revealHand")).toBe(true);
  },
);
it("a Clash card in the revealed hand is eligible", () => {
  const g = fixture([other, buff]);
  grant(g);
  hit(g);
  select(g, "Other");
  expect(g.playerTwo.at(other, "banished")).toBeDefined();
  expect(g.playerTwo.at(other, "clash")).toBeDefined();
});
it("rejects granting to a different character without paying", () => {
  const g = fixture(undefined, other);
  const before = structuredClone(g.state);
  g.playerOne.playFail(gamma, g.playerOne.at(other, "clash"));
  expect(g.state).toEqual(before);
});
it("rejects granting to an opposing Magnate without paying", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, magnate, green],
    playerOne: { contender: hero, hand: [gamma], resource: [green] },
    playerTwo: { contender: hero, clash: [magnate] },
  });
  const before = structuredClone(g.state);
  g.playerOne.playFail(gamma, g.playerTwo.at(magnate, "clash"));
  expect(g.state).toEqual(before);
});
it("the temporary trigger and pending selection survive saving", () => {
  const g = fixture();
  grant(g);
  const saved = Spec.fromState(structuredClone(g.state));
  hit(saved);
  const savedChoice = Spec.fromState(structuredClone(saved.state));
  select(savedChoice, "Green");
  expect(savedChoice.playerTwo.at(green, "banished")).toBeDefined();
  expect(g.playerTwo.handCount()).toBe(2);
});
it("the granted effect expires at end of turn", () => {
  const g = fixture();
  grant(g);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  g.playerOne.pass();
  hit(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.some((e) => e.type === "effect.revealHand")).toBe(false);
});
it("leaving play removes the grant even if the same card returns that turn", () => {
  const g = fixture();
  grant(g);
  g.playerOne.play(bounce, g.playerOne.at(magnate, "clash"));
  settle(g);
  g.playerOne.play(magnate);
  settle(g);
  hit(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.some((e) => e.type === "effect.revealHand")).toBe(false);
});
it("non-Clash damage from the granted card does not reveal a hand", () => {
  const source: AcClashCard = {
    ...magnate,
    abilities: [
      {
        kind: "activated",
        text: "Ping",
        effects: [
          {
            type: "dealDamage",
            target: { type: "contender", controller: "opponent" },
            amount: 1,
            damageType: "non-clash",
          },
        ],
      },
    ],
  };
  const g = fixture(undefined, source);
  grant(g, source);
  g.playerOne.activate(source, 0);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.some((e) => e.type === "effect.revealHand")).toBe(false);
  expect(g.playerTwo.health()).toBe(29);
});
it("the granted trigger can run on multiple Clash damage events in the same turn", () => {
  const source: AcClashCard = {
    ...magnate,
    abilities: [
      {
        kind: "activated",
        text: "Clash Ping",
        effects: [
          {
            type: "dealDamage",
            target: { type: "contender", controller: "opponent" },
            amount: 1,
            damageType: "clash",
          },
        ],
      },
    ],
  };
  const g = fixture([green, other, buff], source);
  grant(g, source);
  g.playerOne.activate(source, 0);
  select(g, "Green");
  g.playerOne.activate(source, 0);
  select(g, "Other");
  expect(g.playerTwo.at(green, "banished")).toBeDefined();
  expect(g.playerTwo.at(other, "banished")).toBeDefined();
  expect(g.state.moveLog.filter((e) => e.type === "effect.revealHand")).toHaveLength(2);
});
it("suppression stops the granted trigger", () => {
  const suppress: AcActionCard = {
    ...green,
    id: "gamma-suppress",
    name: "Suppress",
    effects: [
      {
        type: "suppressAbilities",
        target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, green, magnate, suppress],
    playerOne: { contender: hero, hand: [gamma, suppress], clash: [magnate], resource: [green] },
    playerTwo: { contender: hero, hand: [green] },
  });
  grant(g);
  g.playerOne.play(suppress, g.playerOne.at(magnate, "clash"));
  settle(g);
  hit(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.some((e) => e.type === "effect.revealHand")).toBe(false);
});
it("the second player chooses from the first player's revealed hand", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    activePlayer: "player-two",
    definitions: [hero, green, magnate, buff],
    playerOne: { contender: hero, hand: [green, buff] },
    playerTwo: { contender: hero, hand: [gamma], clash: [magnate], resource: [green] },
  });
  g.playerTwo.play(gamma, g.playerTwo.at(magnate, "clash"));
  settle(g);
  g.playerTwo.attack(magnate, g.playerOne.contender());
  g.clashToDamage();
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  select(g, "Green");
  expect(g.playerOne.at(green, "banished")).toBeDefined();
  expect(g.playerOne.at(buff, "hand")).toBeDefined();
});

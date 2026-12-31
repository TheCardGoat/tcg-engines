import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { effectiveAttack, effectiveDefense } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const smash = getCard("ac-ac6-005");
const hero: AcContenderCard = {
  id: "smash-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["red"],
  attack: 3,
  defense: 1,
  health: 30,
};
const black: AcActionCard = {
  id: "smash-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "smash-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const weapon: AcAccessoryCard = {
  id: "smash-weapon",
  name: "Contender Weapon",
  cardType: "accessory",
  subtype: "contender-weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const detach: AcActionCard = {
  ...black,
  id: "smash-detach",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "detach", target: { type: "card", zones: ["accessory"], chosen: true } }],
};
const negate: AcActionCard = { ...detach, id: "smash-negate", effects: [{ type: "negate" }] };
const diminish: AcActionCard = {
  ...black,
  id: "smash-diminish",
  effects: [{ type: "diminish", controller: "friendly", amount: 1 }],
};
const draw: AcActionCard = {
  ...black,
  id: "smash-draw",
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const discard: AcActionCard = {
  ...black,
  id: "smash-discard",
  effects: [{ type: "discard", controller: "friendly", amount: 1 }],
};
const send: AcActionCard = {
  ...black,
  id: "smash-send",
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        zones: ["hand"],
        controller: "friendly",
        exactNames: ["Mechanized Smash"],
      },
    },
  ],
};
function fixture(armed = false, resourceCount = 1) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, black, body, weapon, detach, negate],
    playerOne: {
      contender: hero,
      hand: [smash],
      resource: Array.from({ length: resourceCount }, () => black),
      accessory: [weapon],
      deck: [black, black],
    },
    playerTwo: { contender: hero, clash: [body], hand: [detach, negate], deck: [black, black] },
  });
  if (armed) g.playerOne.attach(weapon, g.playerOne.contender());
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec) {
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
}
function play(g: Spec) {
  g.playerOne.play(smash, g.playerOne.contender());
}
function stats(g: Spec) {
  const id = g.playerOne.contender().instanceId;
  return [effectiveAttack(g.state, id), effectiveDefense(g.state, id)];
}
function discovery(source = diminish, deck = [smash, black]) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [black, source],
    playerOne: { hand: [source], deck },
    playerTwo: { deck: [black] },
  });
}
function answer(g: Spec, yes = true) {
  const c = g.state.pendingChoices[0];
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    optionId: yes ? "yes" : "no",
  });
  settle(g);
}
it("uses the printed black Clash Buff and Discover text", () => {
  expect(smash).toMatchObject({
    cardType: "action",
    subtype: "clash-buff",
    cost: { total: 1, pips: { black: 1 } },
  });
  expect(smash.text).toContain("+2/+1 instead");
  expect(smash.text).toContain("Discover");
});
it.each([false, true])("applies the replacement bonus with attached Weapon=%s", (armed) => {
  const g = fixture(armed);
  start(g);
  play(g);
  settle(g);
  expect(stats(g)).toEqual([armed ? 5 : 4, 2]);
  expect(g.playerOne.at(smash, "oblivion")).toBeDefined();
});
it("checks attachment when resolving rather than when playing", () => {
  const g = fixture(true);
  start(g);
  play(g);
  g.playerTwo.respond(detach, g.playerOne.at(weapon, "accessory"));
  settle(g);
  expect(stats(g)).toEqual([4, 2]);
});
it("the snapshotted bonus remains after later attachment changes", () => {
  const g = fixture(false);
  start(g);
  play(g);
  settle(g);
  g.clashToDamage();
  expect(g.state.clash).toBeNull();
  g.playerOne.attach(weapon, g.playerOne.contender());
  expect(stats(g)).toEqual([4, 2]);
});
it("persists after the Clash and expires at turn end", () => {
  const g = fixture(true);
  start(g);
  play(g);
  settle(g);
  g.clashToDamage();
  expect(stats(g)).toEqual([5, 2]);
  g.playerOne.endTurn();
  settle(g);
  expect(stats(g)).toEqual([3, 1]);
});
it("negation prevents both buff variants", () => {
  const g = fixture(true);
  start(g);
  play(g);
  g.playerTwo.respond(negate);
  settle(g);
  expect(stats(g)).toEqual([3, 1]);
});
it("restores a pending armed buff from a save", () => {
  const g = fixture(true);
  start(g);
  play(g);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(stats(saved)).toEqual([5, 2]);
});
it.each(["defender", "clash", "missing"] as const)(
  "rejects %s as a target before payment",
  (kind) => {
    const g = fixture();
    start(g);
    const target =
      kind === "defender"
        ? g.playerTwo.contender()
        : kind === "clash"
          ? g.playerTwo.at(body, "clash")
          : undefined;
    expect(g.playerOne.playFail(smash, target)).toBeTruthy();
    expect(g.playerOne.at(black, "resource").ready).toBe(true);
    play(g);
    settle(g);
    expect(stats(g)).toEqual([4, 2]);
  },
);
it("cannot play outside the Clash Buff step", () => {
  const g = fixture();
  expect(g.playerOne.playFail(smash, g.playerOne.contender())).toBeTruthy();
});
it("requires its black payment", () => {
  const g = fixture(false, 0);
  start(g);
  expect(g.playerOne.playFail(smash, g.playerOne.contender())).toBeTruthy();
});
it("Discover optionally recovers the diminished card from Oblivion", () => {
  const g = discovery();
  g.playerOne.play(diminish);
  settle(g);
  expect(g.playerOne.at(smash, "oblivion")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(1);
  answer(g);
  expect(g.playerOne.at(smash, "hand")).toBeDefined();
});
it("Discover can be declined", () => {
  const g = discovery();
  g.playerOne.play(diminish);
  settle(g);
  answer(g, false);
  expect(g.playerOne.at(smash, "oblivion")).toBeDefined();
});
it("Discover survives a save and rejects the wrong actor", () => {
  const g = discovery();
  g.playerOne.play(diminish);
  settle(g);
  const saved = Spec.fromState(structuredClone(g.state));
  const c = saved.state.pendingChoices[0];
  expect(
    saved.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "yes" }),
  ).toBeTruthy();
  answer(saved);
  expect(saved.playerOne.at(smash, "hand")).toBeDefined();
});
it("drawing the card does not Discover", () => {
  const g = discovery(draw);
  g.playerOne.play(draw);
  settle(g);
  expect(g.playerOne.at(smash, "hand")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([discard, send])("$id from hand does not Discover", (source) => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [black, source],
    playerOne: { hand: [smash, source], deck: [black] },
    playerTwo: { deck: [black] },
  });
  g.playerOne.play(source);
  settle(g);
  expect(g.playerOne.at(smash, "oblivion")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});

import { expect, it } from "vite-plus/test";
import { hawk, action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import {
  roundTrip,
  staged,
  green,
  black,
  blue,
  white,
  spent,
  triggers,
  select,
  resolve,
} from "./nexus-helpers.ts";

const hostile = staged(52),
  plan = staged(53),
  witness = staged(55),
  team = staged(57),
  binoculars = staged(59),
  infiltrate = staged(62),
  reaction = staged(64),
  broker = staged(35),
  relic = staged(24),
  other = staged(60);
const dragon = clashCard({
  id: "wrath-dragon",
  name: "Dragon",
  colors: [],
  affiliation: "dragon",
  attack: 1,
  defense: 2,
  cost: { total: 1 },
});
const wrath = action({
  id: "wrath",
  name: "Wrath",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    { type: "wrath", effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }] },
  ],
});
const damage = action({
  id: "hit",
  name: "Hit",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      amount: 5,
      damageType: "non-clash",
      target: {
        type: "card",
        zones: ["clash"],
        cardTypes: ["clash"],
        controller: "opponent",
        chosen: true,
      },
    },
  ],
});
const definitions = [...stagedCardData, dragon, wrath, damage];
it.each([true, false])(
  "52 checks the accessory imbalance for both legal defending types (%s)",
  (fewer) => {
    const setup = () =>
      Spec.fromFixture({
        definitions,
        playerOne: { clash: [hostile], accessory: fewer ? [] : [other] },
        playerTwo: { accessory: [relic], clash: [{ card: hawk, ready: false }] },
      });
    for (const type of ["clash", "contender"]) {
      const g = setup();
      const target = type === "clash" ? g.playerTwo.at(hawk, "clash") : g.playerTwo.contender();
      if (fewer) g.playerOne.attack(hostile, target);
      else expect(g.playerOne.attackFail(hostile, target)).toMatch(/cannot attack/);
    }
  },
);
it.each([true, false])(
  "53 checks hand size at declaration then tracks opposing Accessories (%s)",
  (more) => {
    const setup = (small: boolean) =>
      Spec.fromFixture({
        definitions,
        playerOne: { hand: [plan], resource: [green, green, green, green, green] },
        playerTwo: { hand: small ? [blue, black] : [blue], accessory: more ? [other] : [] },
      });
    expect(setup(false).playerOne.playFail(plan)).toMatch(/hand/);
    const g = setup(true);
    g.playerOne.play(plan);
    triggers(g);
    expect(
      effectiveKeywords(g.state, g.playerOne.at(plan, "clash").instanceId).includes("breakthrough"),
    ).toBe(more);
  },
);
it("53 lets the targeted opponent choose the discard on defeat", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [damage, white] },
    playerTwo: { clash: [plan] },
  });
  g.playerOne.play(damage, g.playerTwo.at(plan, "clash"));
  triggers(g);
  expect(g.playerTwo.zone(plan)).toBe("oblivion");
  const p = g.state.pendingChoices[0];
  if (p) {
    expect(p.playerId).toBe("player-one");
    resolve(g, g.playerOne.at(white, "hand").instanceId);
    triggers(g);
  }
  expect(g.playerOne.zone(white)).toBe("oblivion");
});
it.each([1, 2])(
  "55 discounts one green pip only at two opposing Accessories (count %i)",
  (count) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [witness], resource: [green, blue, blue, blue] },
      playerTwo: { accessory: [other, relic].slice(0, count) },
    });
    if (count === 1) {
      expect(g.playerOne.playFail(witness)).toBeTruthy();
      return;
    }
    g.playerOne.play(witness);
    triggers(g);
    expect(g.playerOne.zone(witness)).toBe("clash");
    expect(spent(g)).toHaveLength(4);
  },
);
it("55 only the first resolved Wrath draws. Declining does not count", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [witness],
      hand: [wrath, wrath, wrath, dragon, dragon],
      deck: [blue, green],
      health: 18,
    },
  });
  g.playerOne.play(wrath);
  triggers(g);
  select(g, "Decline");
  triggers(g);
  expect(g.playerOne.zone(blue)).toBe("deck");
  for (let i = 0; i < 2; i++) {
    g.playerOne.play(wrath);
    triggers(g);
    select(g, dragon.name);
    triggers(g);
    g = roundTrip(g);
    expect(g.playerOne.health()).toBe(19 + i);
    expect(g.playerOne.zone(blue)).toBe("hand");
    expect(g.playerOne.zone(green)).toBe("deck");
  }
});
it.each([true, false])(
  "57 counts only opposing Relics and checks hand size for Breakthrough (%s)",
  (small) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [team], accessory: [relic], hand: small ? [] : [green] },
      playerTwo: { accessory: [relic, other, { card: reaction, faceDown: true }], hand: [blue] },
    });
    g.playerOne.attack(team, g.playerTwo.contender());
    triggers(g);
    expect(g.playerOne.atk(team)).toBe(5);
    expect(
      effectiveKeywords(g.state, g.playerOne.at(team, "clash").instanceId).includes("breakthrough"),
    ).toBe(small);
    g.clashToDamage();
    triggers(g);
    expect(g.playerOne.atk(team)).toBe(3);
  },
);
it.each([true, false])("59 enters ready only for a Progenitor Contender (%s)", (special) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: special ? broker : undefined, hand: [binoculars], resource: [green] },
  });
  g.playerOne.play(binoculars);
  triggers(g);
  expect(g.playerOne.ready(binoculars)).toBe(special);
});
it.each([0, 1])("59 engages and reduces exactly the chosen kind of card (ability %i)", (index) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      accessory: [binoculars],
      hand: [hostile, other],
      resource: index === 0 ? [black] : [],
    },
    playerTwo: { accessory: [relic, other], clash: [hawk] },
  });
  g.playerOne.activate(binoculars, index);
  triggers(g);
  expect(g.playerOne.ready(binoculars)).toBe(false);
  expect(g.playerOne.playFail(index === 0 ? hostile : other)).toBeTruthy();
  const card = index === 0 ? other : hostile;
  g.playerOne.play(card);
  triggers(g);
  expect(g.playerOne.zone(card)).toBe(index === 0 ? "accessory" : "clash");
});
it.each([true, false])("62 only the attacking Clash card in range can be sent (%s)", (inRange) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [hawk, hostile] },
    playerTwo: {
      resource: [green],
      accessory: [
        { card: infiltrate, faceDown: true, setOnTurn: 1 },
        relic,
        ...(inRange ? [other] : []),
      ],
    },
  });
  g.playerOne.attack(hawk, g.playerTwo.contender());
  expect(g.playerTwo.respondFail(infiltrate, g.playerOne.at(hostile, "clash"))).toBeTruthy();
  const attacker = g.playerOne.at(hawk, "clash");
  if (!inRange) {
    expect(g.playerTwo.respondFail(infiltrate, attacker)).toBeTruthy();
    return;
  }
  g.playerTwo.respond(infiltrate, attacker);
  triggers(g);
  expect(g.playerOne.zone(hawk)).toBe("oblivion");
});
it.each([true, false])(
  "64 prevention depends on the Portal after the optional toggle (%s)",
  (activate) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [damage] },
      playerTwo: {
        resource: [green],
        accessory: [{ card: reaction, faceDown: true, setOnTurn: 1 }],
        clash: [hawk],
      },
    });
    const victim = g.playerTwo.at(hawk, "clash");
    g.playerOne.play(damage, victim);
    g.playerTwo.respond(reaction, victim);
    triggers(g);
    resolve(g, activate ? "yes" : "no");
    triggers(g);
    expect(g.state.portalOpen).toBe(activate);
    expect(g.playerTwo.zone(hawk)).toBe(activate ? "oblivion" : "clash");
  },
);

it.each([true, false])(
  "61 the caster chooses to give up the incoming card or allow recovery (%s)",
  (send) => {
    const trap = staged(61);
    let g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [hawk], resource: [blue, green] },
      playerTwo: {
        oblivion: [dragon, team, hostile],
        resource: [green, green, green],
        accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
      },
    });
    g.playerOne.play(hawk);
    g.playerTwo.respond(trap, g.playerOne.at(hawk, "standby"));
    triggers(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "modal") throw Error("Expected recovery options");
    expect(p.playerId).toBe("player-two");
    expect(p.options.map((o) => o.label).sort()).toEqual([dragon.name, hostile.name].sort());
    select(g, dragon.name);
    triggers(g);
    g = roundTrip(g);
    expect(g.state.pendingChoices[0].playerId).toBe("player-one");
    select(g, send ? "Send" : "Keep");
    triggers(g);
    expect(g.playerOne.zone(hawk)).toBe(send ? "oblivion" : "clash");
    expect(g.playerTwo.zone(dragon)).toBe(send ? "oblivion" : "clash");
    expect(g.playerTwo.zone(team)).toBe("oblivion");
    expect(g.state.standby).toHaveLength(0);
  },
);

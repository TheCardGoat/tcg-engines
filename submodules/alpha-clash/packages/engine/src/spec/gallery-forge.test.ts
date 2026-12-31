import { it, expect } from "vite-plus/test";
import { action, clashCard, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import {
  gallery,
  red,
  green,
  blue,
  triggers,
  roundTrip,
  select,
  resolve,
  spent,
} from "./nexus-helpers.ts";
const fangyin = gallery("ac7-040"),
  allies = gallery("ac7-044"),
  grasping = gallery("ac7-045"),
  device = gallery("ac7-046"),
  dueling = gallery("ac7-201");
const dragon = clashCard({
  id: "dragon",
  name: "Dragon",
  cost: { total: 0 },
  colors: [],
  affiliation: "dragon",
  attack: 4,
  defense: 6,
});
const second = clashCard({ ...dragon, id: "second", name: "Second", affiliation: "dragon" });
const low = clashCard({
  ...dragon,
  id: "low",
  name: "Low",
  affiliation: "rogue",
  attack: 3,
  defense: 1,
});
const high = clashCard({
  ...dragon,
  id: "high",
  name: "High",
  affiliation: "rogue",
  attack: 5,
  defense: 1,
});
const relic = accessory({
  id: "relic",
  name: "Relic",
  subtype: "relic",
  colors: [],
  cost: { total: 4 },
  abilities: [],
});
const tooBig = accessory({
  id: "high-relic",
  name: "Expensive",
  subtype: "relic",
  colors: [],
  cost: { total: 5 },
  abilities: [],
});
const unique = accessory({
  id: "unique",
  name: "Unique",
  subtype: "relic",
  colors: [],
  cost: { total: 2 },
  keywords: ["unrivaled"],
  abilities: [],
});
const slay = action({
  id: "slay",
  name: "Slay",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const cast = action({ ...slay, id: "cast", name: "Cast", effects: [] });
const temper = action({
  ...slay,
  id: "temper",
  name: "Temper",
  effects: [
    {
      type: "addCounters",
      amount: 1,
      counter: "temper",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        subtypes: ["weapon", "contender-weapon"],
        controller: "friendly",
        zones: ["clash", "accessory"],
      },
    },
  ],
});
const definitions = [
  ...stagedCardData,
  dragon,
  second,
  low,
  high,
  relic,
  tooBig,
  unique,
  slay,
  cast,
  temper,
];
const energy = [green, green, green, green, green, green];
it("AC7-044 counts friendly Relics and recovers a non-Unrivaled Relic on Defeat", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [allies],
      hand: [slay],
      accessory: [relic, unique, device],
      oblivion: [tooBig, unique],
    },
    playerTwo: { accessory: [relic] },
  });
  const a = g.playerOne;
  expect(a.atk(allies)).toBe(3);
  expect(a.dfn(allies)).toBe(3);
  a.play(slay, allies);
  triggers(g);
  expect(a.zone(tooBig)).toBe("hand");
  expect(a.at(unique, "oblivion")).toBeTruthy();
});
it("AC7-045 searches for a non-Unrivaled Relic costing at most four, reveals it and has Flight", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [grasping], resource: energy, deck: [tooBig, unique, dragon, relic, red] },
  });
  g.playerOne.play(grasping);
  triggers(g);
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "modal") throw Error("No search");
  expect(p.options.map((o) => o.label)).toEqual([relic.name, "Done"]);
  select(g, relic.name);
  triggers(g);
  expect(g.playerOne.zone(relic)).toBe("hand");
  expect(
    g.state.moveLog.some(
      (l) => l.type === "effect.reveal" && l.public && l.message.includes(relic.name),
    ),
  ).toBe(true);
  expect(effectiveKeywords(g.state, g.playerOne.at(grasping, "clash").instanceId)).toContain(
    "flight",
  );
});
it.each([true, false])(
  "AC7-046 optionally removes Temper only from an attachment on the challenging card (remove=%s)",
  (take) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        clash: [dragon],
        resource: energy,
        accessory: [
          { card: device, counters: { temper: 1 } },
          { card: dueling, counters: { temper: 1 } },
        ],
        deck: [blue, red],
      },
    });
    g.playerOne.attach(device, dragon);
    triggers(g);
    expect(g.playerOne.atk(dragon)).toBe(6);
    expect(g.playerOne.dfn(dragon)).toBe(7);
    g.playerOne.attack(dragon, g.playerTwo.contender());
    g.clashToDamage();
    triggers(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "modal") throw Error("No counters");
    expect(p.options).toHaveLength(2);
    select(g, take ? device.name : "Finish");
    triggers(g);
    g = roundTrip(g);
    if (take) {
      resolve(g, "yes");
      triggers(g);
    }
    expect(g.playerOne.zone(blue)).toBe(take ? "hand" : "deck");
    expect(g.playerOne.atk(dragon)).toBe(take ? 5 : 6);
    expect(g.playerOne.at(dueling, "accessory").counters.temper).toBe(1);
  },
);
it.each([0, 1, 2, 3])(
  "AC7-201 stack and spend %i Temper Counters without exceeding the printed cost",
  (removed) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: fangyin,
        health: 25,
        resource: energy,
        hand: [temper, temper, temper],
        accessory: [dueling, device],
      },
    });
    for (let i = 0; i < 3; i++) {
      g.playerOne.play(temper);
      triggers(g);
    }
    g = roundTrip(g);
    const a = g.playerOne,
      id = a.at(dueling, "accessory").instanceId;
    expect(a.at(device, "accessory").counters.temper).toBe(1);
    expect(g.state.cards[id].counters.temper).toBe(3);
    const command = {
      type: "attachWeapon",
      playerId: "player-one",
      weaponId: id,
      targetId: a.contender().instanceId,
      ...(removed ? { spendTemper: "green" as const } : {}),
      ...(removed > 1 ? { spendTemperCount: removed } : {}),
    } as const;
    expect(g.fail({ ...command, spendTemper: "green", spendTemperCount: 4 })).toMatch(/cost/);
    expect(spent(g)).toHaveLength(0);
    expect(alphaClashExpertCandidates(g.state, "player-one")).toContainEqual(
      expect.objectContaining(command),
    );
    g.run(command);
    triggers(g);
    expect(spent(g)).toHaveLength(Math.max(0, 2 - removed));
    expect(a.atk(a.contender())).toBe(4 - removed);
    expect(g.state.cards[id].counters.temper).toBe(3 - removed);
  },
);
it("AC7-201 requires Fangyin, engages and defeats only up to the attached Contender's attack", () => {
  const player = { resource: energy, accessory: [{ card: dueling, counters: { temper: 2 } }] };
  const bad = Spec.fromFixture({ definitions, playerOne: player });
  expect(bad.playerOne.attachFail(dueling, bad.playerOne.contender())).toBeTruthy();
  const g = Spec.fromFixture({
    definitions,
    playerOne: { ...player, contender: fangyin, health: 25 },
    playerTwo: { clash: [low, high] },
  });
  const a = g.playerOne;
  a.attach(dueling, a.contender());
  triggers(g);
  expect(a.atk(a.contender())).toBe(3);
  expect(a.activateFail(dueling, 0, high)).toBeTruthy();
  a.activate(dueling, 0, low);
  triggers(g);
  expect(g.playerTwo.zone(low)).toBe("oblivion");
  expect(a.ready(dueling)).toBe(false);
  expect(g.playerTwo.zone(high)).toBe("clash");
});
it.each([2, 3])(
  "AC7-201 spends a third Temper Counter on Counter - Play to give itself Safeguard (%i)",
  (amount) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [cast] },
      playerTwo: {
        contender: fangyin,
        health: 25,
        accessory: [{ card: dueling, counters: { temper: amount } }],
      },
    });
    g.playerOne.play(cast);
    const b = g.playerTwo;
    if (amount === 2) {
      expect(b.activateFail(dueling, 1)).toBeTruthy();
      return;
    }
    b.activate(dueling, 1);
    triggers(g);
    resolve(g, "yes");
    triggers(g);
    const card = b.at(dueling, "accessory");
    expect(card.counters.temper).toBe(2);
    expect(effectiveKeywords(g.state, card.instanceId)).toContain("safeguard");
  },
);

it("AC7-040 offers Temper after Challenge, only on your own Weapons", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: fangyin, health: 25, resource: energy, accessory: [dueling, relic] },
    playerTwo: { contender: gallery("ac6-104"), health: 22, accessory: [device] },
  });
  const a = g.playerOne;
  a.attack(a.contender(), g.playerTwo.contender());
  g.clashToDamage();
  triggers(g);
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "modal") throw Error("No Temper choice");
  expect(p.options.map((o) => o.label)).toEqual([dueling.name, "Done"]);
  select(g, dueling.name);
  triggers(g);
  expect(a.at(dueling, "accessory").counters.temper).toBe(1);
});
it.each(["Flight", "Necrotic", "Done"])(
  "AC7-040 offers a Dragon at turn start and only grants the chosen keyword after engaging it (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { contender: fangyin, health: 15, clash: [dragon, low], deck: [red, green] },
      playerTwo: { clash: [second], deck: [red, green] },
      activePlayer: "player-two",
    });
    g.playerTwo.endTurn();
    triggers(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "modal") throw Error("No engagement choice");
    expect(p.options.map((o) => o.label)).not.toContain(low.name);
    select(g, mode === "Done" ? "Done" : dragon.name);
    triggers(g);
    if (mode !== "Done") {
      expect(g.playerOne.ready(dragon)).toBe(false);
      g = roundTrip(g);
      select(g, mode);
      triggers(g);
    }
    const a = g.playerOne;
    // The Ready Step follows the start-of-turn trigger.
    expect(a.ready(dragon)).toBe(true);
    const keywords = effectiveKeywords(g.state, a.contender().instanceId);
    expect(keywords.includes("flight")).toBe(mode === "Flight");
    expect(keywords.includes("necrotic")).toBe(mode === "Necrotic");
    a.pass();
    a.endTurn();
    triggers(g);
    expect(effectiveKeywords(g.state, a.contender().instanceId)).not.toContain(mode.toLowerCase());
  },
);
it("AC7-040 shares its once-per-turn Victory limit across two Dragons even if declined", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: fangyin, health: 25, clash: [dragon, second] },
    playerTwo: {
      clash: [
        { card: low, ready: false },
        { card: high, ready: false },
      ],
    },
  });
  const a = g.playerOne;
  for (const [attacker, target] of [
    [dragon, low],
    [second, high],
  ] as const) {
    a.attack(attacker, target);
    triggers(g);
    g.clashToDamage();
    triggers(g);
    if (attacker === dragon) {
      resolve(g, "no");
      triggers(g);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.zone(target)).toBe("oblivion");
  }
});

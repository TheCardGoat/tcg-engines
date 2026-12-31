import { it, expect } from "vite-plus/test";
import { action, clashCard, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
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
const hero = gallery("ac7-071"),
  runner = gallery("ac7-202");
const dummy = clashCard({
  id: "dummy",
  name: "Dummy",
  colors: [],
  cost: { total: 0 },
  affiliation: "rogue",
  attack: 1,
  defense: 8,
});
const blade = accessory({
  id: "blade",
  name: "Blade",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: { red: 1 },
  abilities: [],
});
const spear = accessory({ ...blade, id: "spear", name: "Spear" });
const axe = accessory({ ...blade, id: "axe", name: "Axe" });
const bow = accessory({
  colors: [],
  cost: { total: 0 },
  attachCost: { red: 1 },
  id: "bow",
  name: "Bow",
  subtype: "contender-weapon",
  abilities: [
    {
      kind: "static",
      text: "The holder gets +3/+0.",
      statMod: { target: { type: "self" }, attack: 3, defense: 0 },
    },
  ],
});
const arrow = action({
  id: "arrow",
  name: "Sharp Arrow",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
});
const reset = action({
  ...arrow,
  id: "ready",
  name: "Ready",
  effects: [{ type: "ready", target: { type: "contender", controller: "friendly" } }],
});
const tag = action({
  ...arrow,
  id: "tag",
  name: "Tag",
  effects: [
    {
      type: "addCounters",
      counter: "tag",
      amount: 1,
      target: { type: "card", zones: ["clash", "accessory"], chosen: true },
    },
  ],
});
const definitions = [...stagedCardData, dummy, blade, spear, axe, bow, arrow, reset, tag];
it.each([24, 25, 26])("AC7-071 engages once to hit a chosen Clash at %i health", (health) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: hero, health, hand: [arrow, reset, arrow] },
    playerTwo: { clash: [dummy] },
  });
  const a = g.playerOne;
  a.play(arrow);
  triggers(g);
  if (health <= 25) {
    resolve(g, "yes");
    triggers(g);
  }
  expect(a.ready(a.contender())).toBe(health > 25);
  a.play(reset);
  triggers(g);
  a.play(arrow);
  triggers(g);
  expect(a.ready(a.contender())).toBe(true);
  expect(g.playerTwo.dfn(dummy)).toBe(health > 25 ? 8 : 5);
});
it.each(["host", "attachment", "friendly", "free", "unattached"])(
  "AC7-202 adds one opposing resource only to protected targets (%s)",
  (mode) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        clash: [runner],
        hand: [tag],
        resource: [red, green],
        accessory: [blade, spear],
      },
      playerTwo: { hand: [tag], resource: mode === "free" ? [] : [green] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.attach(blade, runner);
    triggers(g);
    const id = a.at(runner, "clash"),
      equipped = a.at(blade, "clash");
    expect(effectiveKeywords(g.state, id.instanceId)).toContain("unrivaled");
    if (mode === "friendly") {
      a.play(tag, equipped);
      triggers(g);
      expect(spent(g)).toHaveLength(1);
      return;
    }
    b.turn();
    if (mode === "free") {
      expect(b.playFail(tag, equipped)).toBeTruthy();
      return;
    }
    const target =
      mode === "attachment" ? equipped : mode === "unattached" ? a.at(spear, "accessory") : id;
    b.play(tag, target);
    triggers(g);
    expect(g.state.cards[target.instanceId].counters.tag).toBe(1);
    expect(b.ready(green)).toBe(mode === "unattached");
  },
);
it("AC7-202 accepts two Weapons but rejects a third", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [runner], resource: [red, red, red], accessory: [blade, spear, axe] },
  });
  const a = g.playerOne;
  a.attach(blade, runner);
  triggers(g);
  a.attach(spear, runner);
  triggers(g);
  expect(a.at(spear, "clash").attachedTo).toBe(a.at(runner, "clash").instanceId);
  expect(
    g.fail({
      type: "attachWeapon",
      playerId: "player-one",
      weaponId: a.at(axe, "accessory").instanceId,
      targetId: a.at(runner, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(spent(g)).toHaveLength(2);
});
it.each([0, 1])(
  "AC7-071 resolves a fresh Victory choice only once, or twice with Temper %i",
  (temper) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: hero,
        health: 15,
        resource: [red],
        hand: [reset, reset],
        clash: [runner, dummy],
        accessory: [{ card: bow, counters: { temper } }, blade],
      },
      playerTwo: { clash: [runner] },
    });
    g.playerOne.attach(bow, g.playerOne.contender());
    triggers(g);
    for (let index = 0; index < 3; index++) {
      const a = g.playerOne;
      if (index) {
        a.play(reset);
        triggers(g);
      }
      a.attack(a.contender(), g.playerTwo.contender());
      g.clashToDamage();
      triggers(g);
      if (index > temper) {
        expect(g.state.pendingChoices).toHaveLength(0);
        continue;
      }
      g = roundTrip(g);
      if (!index) {
        select(g, "Attach target");
        triggers(g);
        const p = g.state.pendingChoices[0];
        if (p?.kind !== "target") throw Error("Expected a fresh Weapon target");
        resolve(g, g.playerOne.at(blade, "accessory").instanceId);
        triggers(g);
        expect(g.playerOne.at(blade, "clash").attachedTo).toBe(
          g.playerOne.at(runner, "clash").instanceId,
        );
        expect(spent(g)).toHaveLength(1);
      } else {
        select(g, "Temper");
        triggers(g);
        select(g, blade.name);
        triggers(g);
        expect(g.playerOne.at(blade, "clash").counters.temper).toBe(1);
        expect(effectiveKeywords(g.state, g.playerOne.at(runner, "clash").instanceId)).toContain(
          "superspeed",
        );
      }
    }
    expect(g.state.resolvedVictoryThisTurn?.["player-one"]).toBe(true);
  },
);

it("AC7-071 can decline Engage under 704.31 without dealing damage", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: hero, health: 25, hand: [arrow, arrow] },
    playerTwo: { clash: [dummy] },
  });
  g.playerOne.play(arrow);
  triggers(g);
  resolve(g, "no");
  triggers(g);
  g.playerOne.play(arrow);
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.ready(g.playerOne.contender())).toBe(true);
  expect(g.playerTwo.dfn(dummy)).toBe(8);
});

import { it, expect } from "vite-plus/test";
import { getCard, action, clashCard, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { getDefinition, effectiveKeywords, keywordValue } from "../state.ts";
import {
  gallery,
  red,
  blue,
  green,
  roundTrip,
  resolve,
  select,
  tokens,
  triggers,
} from "./nexus-helpers.ts";
const transfer = getCard("ac-ac6-157"),
  tech = getCard("ac-ac6-164"),
  shift = getCard("ac-ac6-168");
const sinai = gallery("ac6-136"),
  beacon = getCard("ac-ac6-139"),
  expert = getCard("ac-ac6-152"),
  weaver = getCard("ac-ac6-154"),
  professional = getCard("ac-ac6-156"),
  cloaked = getCard("ac-ac7-156"),
  online = getCard("ac-ac7-158");
const pilot = clashCard({
  id: "pilot",
  name: "Pilot",
  planet: "Mecha Drailia",
  affiliation: "alpha-hunter",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 4,
});
const guard = clashCard({
  ...pilot,
  id: "guard",
  name: "Guard",
  planet: "Earth",
  affiliation: "rogue",
});
const pulse = action({
  id: "pulse",
  name: "Pulse",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "dealDamage",
      amount: 2,
      damageType: "non-clash",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const unstoppable = action({
  ...pulse,
  id: "unstoppable",
  name: "Unstoppable",
  effects: [
    {
      type: "dealDamage",
      amount: 2,
      damageType: "non-clash",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
      unpreventable: true,
    },
  ],
});
const exhaust = action({
  ...pulse,
  id: "engage",
  name: "Engage",
  effects: [
    {
      type: "engage",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const sweep = action({
  ...pulse,
  id: "sweep",
  name: "Banish",
  effects: [
    {
      type: "banish",
      target: { type: "card", zones: ["clash", "accessory"], cardTypes: ["accessory"] },
    },
  ],
});
const protection = accessory({
  id: "barrier",
  name: "Barrier",
  colors: [],
  cost: { total: 0 },
  subtype: "relic",
  abilities: [
    {
      kind: "activated",
      text: "Protect",
      phase: "primary",
      effects: [
        {
          type: "preventNextDamage",
          target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
          amount: 1,
          damageType: "any",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
const definitions = [
  ...stagedCardData,
  pilot,
  guard,
  pulse,
  unstoppable,
  exhaust,
  sweep,
  protection,
];
const energy = [red, red, red, red, red, red, red, red, red, red];
function shield(g: Spec) {
  const all = tokens(g, "Nanoshield");
  expect(all).toHaveLength(1);
  return all[0];
}
it("AC6-136 each player starts with one unattached red Exclusive Weapon before mulligan", () => {
  const start = { contender: sinai, deck: [...energy, blue, green] };
  const g = Spec.fromFixture({
    definitions,
    playerOne: start,
    playerTwo: start,
    turnNumber: 1,
    phase: { name: "setup" },
    prepareOpeningHands: true,
  });
  for (const seat of ["player-one", "player-two"] as const) {
    const all = tokens(g, "Nanoshield", seat);
    expect(all).toHaveLength(1);
    expect(all[0].zone).toBe("accessory");
    expect(all[0].attachedTo).toBeUndefined();
    expect(getDefinition(g.state, all[0].instanceId)).toMatchObject({
      colors: ["red"],
      cardType: "accessory",
      subtype: "weapon",
      keywords: ["exclusive"],
      effectAttachOnly: true,
    });
    expect(g.asPlayer(seat).handCount()).toBeGreaterThan(0);
  }
  g.playerOne.declareMulligan(false);
  g.playerTwo.declareMulligan(false);
  expect(shield(g).zone).toBe("accessory");
});
it.each([true, false])(
  "AC6-136 a Mecha Drailia entry can ready at turn end even if attaching is declined (%s)",
  (attach) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: sinai,
        health: 10,
        hand: [beacon, pilot, guard, exhaust],
        resource: energy,
      },
    });
    g.playerOne.play(beacon);
    triggers(g);
    expect(shield(g).zone).toBe("accessory");
    g.playerOne.play(guard);
    triggers(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    g.playerOne.play(pilot);
    triggers(g);
    resolve(g, "yes");
    triggers(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "modal") throw Error("Expected optional attachment");
    resolve(g, attach ? p.options[0].id : p.options.at(-1)!.id);
    triggers(g);
    g = roundTrip(g);
    const a = g.playerOne;
    expect(a.ready(a.contender())).toBe(false);
    const id = a.at(pilot, "clash").instanceId;
    expect(shield(g).attachedTo).toBe(attach ? id : undefined);
    expect(effectiveKeywords(g.state, id).includes("safeguard")).toBe(attach);
    expect(a.atk(pilot)).toBe(attach ? 3 : 1);
    a.play(exhaust, pilot);
    triggers(g);
    expect(a.ready(pilot)).toBe(false);
    a.endTurn();
    triggers(g);
    if (g.state.pendingChoices[0]?.kind === "modal") resolve(g, "no");
    triggers(g);
    expect(a.ready(pilot)).toBe(true);
  },
);
it.each([true, false])(
  "AC7-156 and AC6-136 detach once and draw only on actual prevention (unpreventable=%s)",
  (unpreventable) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: sinai,
        health: 21,
        hand: [cloaked, beacon, sweep, unpreventable ? unstoppable : pulse],
        resource: energy,
        deck: [green, blue],
      },
    });
    g.playerOne.play(cloaked);
    triggers(g);
    const id = g.playerOne.at(cloaked, "clash").instanceId;
    expect(shield(g).attachedTo).toBe(id);
    g.playerOne.play(beacon);
    triggers(g);
    g = roundTrip(g);
    expect(shield(g).attachedTo).toBe(id);
    g.playerOne.play(sweep);
    triggers(g);
    expect(shield(g).attachedTo).toBe(id);
    g.playerOne.play(unpreventable ? unstoppable : pulse, cloaked);
    triggers(g);
    expect(shield(g).zone).toBe("accessory");
    expect(shield(g).attachedTo).toBeUndefined();
    expect(g.playerOne.at(cloaked, "clash").phaseDamage).toBe(unpreventable ? 2 : 0);
    expect(g.playerOne.zone(green)).toBe(unpreventable ? "deck" : "hand");
    expect(g.playerOne.zone(blue)).toBe("deck");
    expect(g.playerOne.attachFail(shield(g), cloaked)).toMatch(/no attach cost/);
  },
);
it("AC6-136 draws only once across two separate recipients of an Accessory's finite barrier", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: sinai,
      health: 24,
      hand: [pulse, pulse],
      clash: [guard, pilot],
      accessory: [protection],
      deck: [green, blue],
    },
  });
  g.playerOne.activate(protection, 0);
  triggers(g);
  for (const target of [guard, pilot]) {
    g.playerOne.play(pulse, target);
    triggers(g);
    expect(g.playerOne.at(target, "clash").phaseDamage).toBe(1);
    expect(g.playerOne.zone(green)).toBe("hand");
    expect(g.playerOne.zone(blue)).toBe("deck");
  }
});
it("AC6-139 and AC6-152 bonuses apply only while attached. AC6-154 loses them after clash protection", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: sinai,
      health: 21,
      hand: [beacon],
      clash: [expert, weaver],
      resource: energy,
      deck: [green, blue],
    },
    playerTwo: { clash: [guard] },
  });
  g.playerOne.play(beacon);
  triggers(g);
  g.playerOne.endTurn();
  for (let i = 0; i < 8; i++) {
    g.resolveTriggerOrder();
    if (g.state.pendingChoices[0]?.kind === "target") {
      resolve(g, g.playerOne.at(weaver, "clash").instanceId);
      break;
    }
    if (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
    else break;
  }
  triggers(g);
  expect(shield(g).attachedTo).toBe(g.playerOne.at(weaver, "clash").instanceId);
  expect(g.playerOne.atk(weaver)).toBe(6);
  expect(g.playerOne.dfn(weaver)).toBe(4);
  g.playerTwo.pass();
  g.playerTwo.attack(guard, g.playerOne.contender());
  g.playerOne.passRound();
  g.playerOne.obstruct([weaver]);
  triggers(g);
  g.clashToDamage();
  triggers(g);
  expect(shield(g).attachedTo).toBeUndefined();
  expect(g.playerOne.atk(weaver)).toBe(1);
  expect(g.playerOne.zone(green)).toBe("hand");
});
it.each([true, false])(
  "AC6-156 resolves the chosen Enter effect first, creating before attaching (%s)",
  (createFirst) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [professional], resource: energy },
    });
    g.playerOne.play(professional);
    for (let i = 0; i < 8; i++) {
      const pending = g.state.pendingChoices[0];
      if (pending?.kind === "modal" && pending.triggerOrder) {
        select(g, createFirst ? "Create" : "Attach");
        break;
      }
      if (pending?.kind === "target") {
        g.resolveTriggerTargets();
        continue;
      }
      if (!g.state.responseWindow) throw Error("No order offered");
      g.asPlayer(g.state.responseWindow.openFor).passRound();
    }
    triggers(g);
    expect(shield(g).attachedTo).toBe(
      createFirst ? g.playerOne.at(professional, "clash").instanceId : undefined,
    );
  },
);
it("AC7-158 can move the zero-cost Nanoshield on attack", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: sinai, health: 21, hand: [beacon], clash: [online], resource: energy },
    playerTwo: { clash: [guard] },
  });
  g.playerOne.play(beacon);
  triggers(g);
  g.playerOne.attack(online, g.playerTwo.contender());
  triggers(g);
  expect(shield(g).attachedTo).toBe(g.playerOne.at(online, "clash").instanceId);
  expect(g.playerTwo.obstructFail([guard])).toBeTruthy();
});

it("AC6-152 only the actual obstructor may move a one-cost Weapon to a chosen host", () => {
  const g = Spec.fromFixture({
    definitions: [...definitions, accessoryForObstruction()],
    playerOne: { clash: [guard] },
    playerTwo: {
      contender: sinai,
      health: 21,
      clash: [expert, weaver],
      accessory: [accessoryForObstruction()],
    },
  });
  const b = g.playerTwo;
  g.playerOne.attack(guard, b.contender());
  b.passRound();
  b.obstruct([expert]);
  g.resolveTriggerOrder();
  resolve(g, b.at(weaver, "clash").instanceId);
  triggers(g);
  select(g, "Light Weapon");
  triggers(g);
  expect(b.at(accessoryForObstruction(), "clash").attachedTo).toBe(
    b.at(weaver, "clash").instanceId,
  );
});
function accessoryForObstruction() {
  return accessory({
    id: "light-weapon",
    name: "Light Weapon",
    colors: [],
    cost: { total: 1 },
    subtype: "weapon",
    attachCost: { red: 1 },
    abilities: [],
  });
}

it.each([
  "ac-ac2-057",
  "ac-ac3-070",
  "ac-ac3-096",
  "ac-ac4-015",
  "ac-ac4-066",
  "ac-ac4-101",
  "ac-ac6-153",
  "ac-ac8-083",
])("%s cannot trigger its own Obstruct effect when a different ally blocks", (code) => {
  const witness = code === "ac-ac8-083" ? gallery("ac8-083") : getCard(code);
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [guard] },
    playerTwo: { clash: [pilot, witness], hand: [beacon] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  const before = [b.atk(witness), b.dfn(witness), b.atk(pilot), b.dfn(pilot)];
  a.attack(guard, b.contender());
  b.passRound();
  b.obstruct([pilot]);
  expect(g.state.pendingChoices).toHaveLength(0);
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect([b.atk(witness), b.dfn(witness), b.atk(pilot), b.dfn(pilot)]).toEqual(before);
  expect(b.at(pilot, "clash").counters).toEqual({});
  expect(a.at(guard, "clash").counters).toEqual({});
});

it.each(["yes", "no"])(
  "AC6-157 moves an attached shield onto a different friendly Clash, then offers a draw (%s)",
  (choice) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: sinai,
        health: 21,
        hand: [cloaked],
        clash: [pilot],
        accessory: [{ card: transfer, faceDown: true }],
        resource: energy,
        deck: [green, blue],
      },
      playerTwo: { clash: [guard] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.play(cloaked);
    triggers(g);
    a.endTurn();
    triggers(g);
    b.pass();
    b.attack(guard, a.contender());
    expect(a.respondFail(transfer, cloaked)).toBeTruthy();
    expect(a.respondFail(transfer, guard)).toBeTruthy();
    a.respond(transfer, pilot);
    triggers(g);
    expect(shield(g).attachedTo).toBe(a.at(pilot, "clash").instanceId);
    resolve(g, choice);
    triggers(g);
    expect(a.zone(green)).toBe(choice === "yes" ? "hand" : "deck");
  },
);
it.each([tech, shift])(
  "$name needs an actual detachment and applies the printed reward to the right cards",
  (card) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: sinai,
        health: 21,
        hand: [cloaked, card, card],
        clash: [pilot],
        resource: energy,
      },
    });
    const a = g.playerOne;
    a.play(cloaked);
    triggers(g);
    for (let i = 0; i < 2; i++) {
      a.play(card);
      triggers(g);
      expect(shield(g).attachedTo).toBeUndefined();
      expect(keywordValue(g.state, a.at(cloaked, "clash").instanceId, "barrage")).toBe(
        card === tech ? 1 : 0,
      );
      expect(keywordValue(g.state, a.at(pilot, "clash").instanceId, "barrage")).toBe(0);
      expect(a.atk(pilot)).toBe(card === shift ? 2 : 1);
      expect(a.dfn(cloaked)).toBe(card === shift ? 5 : 3);
    }
  },
);

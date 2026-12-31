import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec, card } from "../../testing/index.ts";
import { effectiveKeywords } from "../../state.ts";
import { previewResourceCost } from "../../commands.ts";

const site = getCard("ac-ac7-141");
const hooves = getCard("ac-ac7-099");
const sticks = getCard("ac-ac5-143");
const hunter = getCard("ac-st3-002");
const warcry = getCard("ac-ac4-076");
const hero: AcContenderCard = {
  id: "v8-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 8,
  defense: 0,
};
const resource: AcActionCard = {
  id: "v8-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red", "white", "green", "black", "blue"],
  cost: { total: 0 },
  effects: [],
};
function resources(n = 12) {
  return Array.from({ length: n }, () => resource);
}
function settle(g: Spec) {
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  for (
    let n = 0;
    n < 40 &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    (g.state.standby.length > 0 || g.state.responseWindow.kind !== "counter-attack");
    n++
  ) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveTriggerOrder();
    g.resolveTriggerTargets();
  }
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
}
function choose(g: Spec, label: string) {
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  const c = g.state.pendingChoices[0];
  if (!c || (c.kind !== "option" && c.kind !== "modal"))
    throw new Error(`Expected choice: ${label}`);
  const option = c.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}: ${c.options.map((o) => o.label).join(", ")}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
}

it("Ambush Site grants a once-per-turn Attach bonus only to friendly Alpha Hunters", () => {
  const g = Spec.fromFixture({
    definitions: [hero, resource],
    playerOne: {
      contender: hero,
      clashground: [site],
      clash: [hunter, card.krung],
      accessory: [sticks],
      resource: resources(),
    },
    playerTwo: { clash: [hunter] },
  });
  const p = g.playerOne;
  const base = p.atk(hunter);
  p.attach(sticks, p.inst(hunter));
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(p.atk(hunter)).toBe(base + 1);
  expect(p.dfn(hunter)).toBe(5);
  expect(g.playerTwo.atk(hunter)).toBe(2);
  p.detach(sticks);
  p.attach(sticks, card.krung);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(p.atk(card.krung)).toBe(card.krung.attack);
  p.detach(sticks);
  p.attach(sticks, p.inst(hunter));
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(p.atk(hunter)).toBe(base + 1);
  // An unrelated clash also expires the bonus at the end of the next clash.
  p.attack(hero, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(p.atk(hunter)).toBe(base);
  p.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  p.turn("skip");
  p.detach(sticks);
  p.attach(sticks, p.inst(hunter));
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(p.atk(hunter)).toBe(base + 1);
});

it("Ambush Site's Enter effect attaches a cost-two Weapon freely after replacing an opposing Clashground", () => {
  const g = Spec.fromFixture({
    definitions: [hero, resource],
    playerOne: {
      contender: hero,
      hand: [site],
      clash: [hunter],
      accessory: [sticks, hooves],
      resource: resources(2),
    },
    playerTwo: { clashground: [getCard("ac-ac2-101")] },
  });
  const host = g.playerOne.inst(hunter);
  g.playerOne.play(site, host);
  settle(g);
  expect(g.state.clashgroundsLeftPlayThisTurn?.["player-two"]).toBe(1);
  expect(g.state.pendingChoices).toHaveLength(1);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected free attachment choice");
  expect(c.options.some((o) => o.label.includes("Hooves"))).toBe(false);
  const option = c.options.find((o) => o.label.includes("Mozzarella"));
  if (!option) throw new Error(JSON.stringify(c.options));
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
  expect(g.playerOne.inst(sticks).attachedTo).toBe(host.instanceId);
  expect(g.playerOne.atk(hunter)).toBe(3);
  expect(g.playerOne.zone(site)).toBe("clashground");
});

it("Ambush Site gives no free attachment when no opposing Clashground left play", () => {
  const g = Spec.fromFixture({
    definitions: [hero, resource],
    playerOne: {
      contender: hero,
      hand: [site],
      clash: [hunter],
      accessory: [sticks],
      resource: resources(2),
    },
  });
  g.playerOne.play(site, hunter);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.inst(sticks).attachedTo).toBeUndefined();
});

function hoovesGame(engaged = false) {
  const g = Spec.fromFixture({
    definitions: [hero, resource],
    playerOne: {
      contender: hero,
      accessory: [{ card: hooves, ready: !engaged }],
      resource: resources(),
      deck: [card.krung, card.riggins],
    },
    playerTwo: { clash: [{ card: card.riggins, ready: false }] },
  });
  g.playerOne.attach(hooves, hero);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  g.playerOne.attack(hero, card.riggins);
  g.clashToDamage();
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  settle(g);
  return g;
}
it("Hooves of Havoc reveals the top card and engages the Weapon to put that exact card into hand", () => {
  const g = hoovesGame();
  expect(
    g.state.moveLog.some((e) => e.type === "effect.reveal" && e.message.includes(card.krung.name)),
  ).toBe(true);
  choose(g, "Hooves of Havoc");
  expect(g.playerOne.ready(hooves)).toBe(false);
  expect(g.playerOne.zone(card.krung)).toBe("hand");
  expect(g.state.deckOrder["player-one"]).toEqual([g.playerOne.inst(card.riggins).instanceId]);
});
it.each([true, false])(
  "Hooves of Havoc can leave the revealed card on top or bottom when already engaged: bottom=%s",
  (bottom) => {
    const g = hoovesGame(true);
    choose(g, bottom ? "Yes" : "No");
    expect(g.playerOne.zone(card.krung)).toBe("deck");
    const order = g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId);
    expect(order).toEqual(
      bottom ? [card.riggins.id, card.krung.id] : [card.krung.id, card.riggins.id],
    );
  },
);
it("Hooves of Havoc can decline engaging a ready Weapon and choose the bottom instead", () => {
  const g = hoovesGame();
  choose(g, "Done");
  choose(g, "Yes");
  expect(g.playerOne.ready(hooves)).toBe(true);
  expect(g.state.deckOrder["player-one"].at(-1)).toBe(g.playerOne.inst(card.krung).instanceId);
});

it("Warcry cannot use the same Counter - Attack twice in C2; another copy and a later clash can", () => {
  const g = Spec.fromFixture({
    definitions: [hero, resource],
    playerOne: { contender: hero, clash: [card.krung] },
    playerTwo: { clash: [warcry, warcry], resource: resources() },
  });
  const [first, second] = Object.values(g.state.cards).filter((c) => c.definitionId === warcry.id);
  g.playerOne.attack(hero, g.playerTwo.contender());
  g.playerTwo.activate(first, 0);
  settle(g);
  choose(g, "Set this card's ATK to 6");
  const before = structuredClone(g.state);
  expect(g.playerTwo.activateFail(first, 0)).toMatch(/once|already.*Counter Step/);
  expect(g.state).toEqual(before);
  g.playerTwo.activate(second, 0);
  settle(g);
  choose(g, "Set this card's DEF to 6");
  g.clashToDamage();
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  g.playerOne.attack(card.krung, g.playerTwo.contender());
  g.playerTwo.activate(first, 0);
  settle(g);
  choose(g, "Set this card's DEF to 6");
});

const accrual = getCard("ac-ac7-134");
const morphing = getCard("ac-ac7-065");
// Neutral targets isolate the real Weapons' planet-sensitive text.
const synth = {
  id: "v8-synth",
  name: "Synthoria target",
  cardType: "clash" as const,
  planet: "Synthoria",
  colors: ["green" as const],
  cost: { total: 1 },
  attack: 1,
  defense: 2,
};
const vanquish: AcActionCard = {
  ...resource,
  id: "v8-vanquish",
  name: "Vanquish",
  effects: [
    {
      type: "defeat",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
it.each([accrual, morphing])(
  "$name can be set; it cannot activate during the turn it was set",
  (weapon) => {
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [resource, hero, synth],
      playerOne: { contender: hero, hand: [weapon], clash: [synth], resource: resources() },
    });
    g.playerOne.set(weapon);
    expect(g.playerOne.faceDown(weapon)).toBe(true);
    g.playerOne.attack(hero, g.playerTwo.contender());
    // Same controller cannot answer this window; test the age gate independently in a legal defender window.
    g.clashToDamage();
    g.resolveTriggerOrder();
    g.resolveTriggerTargets();
    const sameTurn = Spec.fromFixture({
      turnNumber: 3,
      definitions: [resource, synth],
      playerTwo: {
        accessory: [{ card: weapon, faceDown: true, setOnTurn: 3 }],
        clash: [synth],
        resource: resources(),
      },
      playerOne: { hand: [card.riggins], resource: resources() },
    });
    if (weapon === accrual) sameTurn.playerOne.play(card.riggins);
    else sameTurn.playerOne.attack(sameTurn.playerOne.contender(), sameTurn.playerTwo.contender());
    const before = structuredClone(sameTurn.state);
    expect(sameTurn.playerTwo.respondFail(weapon, synth)).toMatch(/turn it was set/);
    expect(sameTurn.state).toEqual(before);
  },
);
it.each([accrual, morphing])(
  "$name pays its printed Ambush cost and attaches to a Synthoria Clash",
  (weapon) => {
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [resource, synth],
      playerOne: { hand: [card.riggins], resource: resources() },
      playerTwo: {
        accessory: [{ card: weapon, faceDown: true, setOnTurn: 1 }],
        clash: [synth],
        resource: resources(weapon === accrual ? 2 : 1),
      },
    });
    if (weapon === accrual) g.playerOne.play(card.riggins);
    else g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    const healthBefore = g.playerTwo.health();
    g.playerTwo.respond(weapon, synth);
    settle(g);
    expect(g.playerTwo.inst(weapon).attachedTo).toBe(g.playerTwo.inst(synth).instanceId);
    expect(g.playerTwo.faceDown(weapon)).toBe(false);
    if (weapon === accrual)
      expect(effectiveKeywords(g.state, g.playerTwo.inst(synth).instanceId)).toContain("daunting");
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
      ),
    ).toHaveLength(0);
    expect(g.playerTwo.health()).toBe(healthBefore);
  },
);
it.each([accrual, morphing])(
  "$name rejects a non-Synthoria Ambush target before payment",
  (weapon) => {
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [resource],
      playerOne: { hand: [card.riggins], resource: resources() },
      playerTwo: {
        accessory: [{ card: weapon, faceDown: true, setOnTurn: 1 }],
        clash: [card.krung],
        resource: resources(),
      },
    });
    if (weapon === accrual) g.playerOne.play(card.riggins);
    else g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    const before = structuredClone(g.state);
    expect(g.playerTwo.respondFail(weapon, card.krung)).toMatch(/target/i);
    expect(g.state).toEqual(before);
  },
);
it.each([accrual, morphing])(
  "$name charges one resource, plus health only for a non-Synthoria host",
  (weapon) => {
    const g = Spec.fromFixture({
      definitions: [resource, synth],
      playerOne: { accessory: [weapon], clash: [synth, card.krung], resource: resources(3) },
    });
    g.playerOne.attach(weapon, synth);
    g.resolveTriggerOrder();
    g.resolveTriggerTargets();
    expect(g.playerOne.health()).toBe(30);
    g.playerOne.detach(weapon);
    g.playerOne.attach(weapon, card.krung);
    g.resolveTriggerOrder();
    g.resolveTriggerTargets();
    expect(g.playerOne.health()).toBe(29);
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
      ),
    ).toHaveLength(0);
  },
);
it("Weaponry Morphing grants its host a Defeat trigger that creates a 0/1 green Synthorian", () => {
  const g = Spec.fromFixture({
    definitions: [resource, synth, vanquish],
    playerOne: { accessory: [morphing], clash: [synth], resource: resources(), hand: [vanquish] },
  });
  g.playerOne.attach(morphing, synth);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  g.playerOne.play(vanquish, synth);
  settle(g);
  const tokens = Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "clash");
  expect(tokens).toHaveLength(1);
  expect(g.state.definitions[tokens[0].definitionId]).toMatchObject({
    name: "Synthorian",
    attack: 0,
    defense: 1,
    colors: ["green"],
  });
  expect(g.playerOne.inst(morphing).attachedTo).toBeUndefined();
});

it("Mozzarella Sticks heals once per attachment-trigger instance per turn", () => {
  const g = Spec.fromFixture({
    definitions: [resource],
    playerOne: {
      health: 20,
      accessory: [sticks, sticks],
      clash: [hunter, card.krung],
      resource: resources(),
    },
  });
  const [first, second] = g.playerOne.instances(sticks);
  g.playerOne.attach(first, hunter);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(g.playerOne.health()).toBe(21);
  g.playerOne.detach(first);
  g.playerOne.attach(first, hunter);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(g.playerOne.health()).toBe(21);
  g.playerOne.attach(second, card.krung);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(g.playerOne.health()).toBe(22);
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.detach(first);
  g.playerOne.attach(first, hunter);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(g.playerOne.health()).toBe(23);
});

const augmented = getCard("ac-ac6-177");
const shadowblade: AcContenderCard = {
  ...hero,
  id: "v8-shadowblade",
  name: "Shadowblade, Test Host",
  colors: ["blue"],
  planet: "Mecha Drailia",
};
const bounty: AcActionCard = {
  ...resource,
  id: "v8-bounty",
  effects: [
    {
      type: "addCounters",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      counter: "bounty",
      amount: 3,
    },
  ],
};
it("Augmented Capabilities restricts its host and discounts one blue pip for each opposing Clash Bounty Counter", () => {
  const g = Spec.fromFixture({
    definitions: [resource, shadowblade, bounty],
    playerOne: {
      contender: shadowblade,
      hand: [bounty],
      accessory: [augmented],
      resource: resources(1),
    },
    playerTwo: { clash: [card.krung] },
  });
  expect(g.playerOne.attachFail(augmented, shadowblade)).toMatch(/resources/);
  g.playerOne.play(bounty, card.krung);
  settle(g);
  g.playerOne.attach(augmented, shadowblade);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(g.playerOne.atk(shadowblade)).toBe(9);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(0);
  const bad = Spec.fromFixture({
    definitions: [resource, hero],
    playerOne: { contender: hero, accessory: [augmented], resource: resources() },
  });
  expect(bad.playerOne.attachFail(augmented, hero)).toMatch(/printed host/);
});
it("Augmented Capabilities banishes only a marked opposing Clash and grants a Mecha Drailia activation discount", () => {
  const g = Spec.fromFixture({
    definitions: [resource, shadowblade, bounty],
    playerOne: {
      contender: shadowblade,
      hand: [bounty],
      accessory: [augmented],
      resource: resources(),
    },
    playerTwo: { clash: [card.krung, card.riggins] },
  });
  g.playerOne.play(bounty, card.krung);
  settle(g);
  g.playerOne.attach(augmented, shadowblade);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  g.playerOne.attack(shadowblade, g.playerTwo.contender());
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected Bounty target");
  expect(c.candidates).toEqual([g.playerTwo.inst(card.krung).instanceId]);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: c.candidates[0] });
  expect(g.playerTwo.zone(card.krung)).toBe("banished");
  expect(g.state.nextReduction["player-one"]).toMatchObject([
    { amount: 1, color: "blue", planets: ["Mecha Drailia"], scope: "trapActivation" },
  ]);
  g.clashToDamage();
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  g.playerOne.endTurn();
  expect(g.state.nextReduction["player-one"]).toHaveLength(0);
});

it("Ambush Site's next-clash bonus survives a turn with no clash, then expires after the next clash", () => {
  const g = Spec.fromFixture({
    definitions: [resource, hero],
    playerOne: {
      contender: hero,
      clashground: [site],
      clash: [hunter],
      accessory: [sticks],
      resource: resources(),
    },
    playerTwo: { contender: hero },
  });
  g.playerOne.attach(sticks, hunter);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(g.playerOne.atk(hunter)).toBe(3);
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  expect(g.playerOne.atk(hunter)).toBe(3);
  g.playerTwo.attack(hero, g.playerOne.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(g.playerOne.atk(hunter)).toBe(2);
});
it("Hooves of Havoc grants its Arrow play bonus to the attached host and not the Weapon", () => {
  const arrow = getCard("ac-ac5-058");
  const g = Spec.fromFixture({
    definitions: [hero, resource],
    playerOne: { contender: hero, hand: [arrow], accessory: [hooves], resource: resources() },
    playerTwo: { clash: [card.krung, hunter] },
  });
  g.playerOne.attach(hooves, hero);
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  g.playerOne.play(arrow, card.krung, undefined, [g.playerTwo.inst(hunter)]);
  settle(g);
  expect(g.playerOne.atk(hero)).toBe(10);
  expect(g.playerOne.atk(hooves)).toBe(0);
  g.playerOne.attack(hero, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  g.resolveTriggerTargets();
  expect(g.playerOne.atk(hero)).toBe(9);
});
it("Hooves of Havoc grants its Arrow activation bonus in the Counter Step", () => {
  const arrow = getCard("ac-ac5-051");
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 3,
    definitions: [hero, resource],
    playerTwo: {
      contender: hero,
      accessory: [hooves, { card: arrow, faceDown: true, setOnTurn: 1 }],
      resource: resources(),
    },
    playerOne: { contender: hero, accessory: [sticks] },
  });
  g.playerTwo.attach(hooves, g.playerTwo.contender());
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.attack(hero, g.playerTwo.contender());
  g.playerTwo.respond(arrow, sticks);
  settle(g);
  expect(g.playerTwo.atk(hero)).toBe(10);
  expect(g.playerTwo.atk(hooves)).toBe(0);
});
it("Morac's search excludes another Morac, expensive cards, and the wrong affiliation, then reveals the selected real card", () => {
  const morac = getCard("ac-ac3-011");
  const g = Spec.fromFixture({
    definitions: [resource],
    playerOne: {
      hand: [morac],
      deck: [morac, card.krung, card.riggins, card.warSecond],
      resource: resources(),
    },
  });
  g.playerOne.play(morac);
  settle(g);
  choose(g, "Yes");
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected search choice");
  expect(c.options.map((o) => o.label)).toEqual([card.krung.name, "Done"]);
  choose(g, card.krung.name);
  expect(g.playerOne.zone(card.krung)).toBe("hand");
  expect(
    g.state.moveLog.some((e) => e.type === "effect.reveal" && e.message.includes(card.krung.name)),
  ).toBe(true);
  expect(g.state.moveLog.some((e) => e.type === "effect.shuffle")).toBe(true);
});
it("Morac still shuffles an unsuccessful search and can decline to find a legal card", () => {
  const morac = getCard("ac-ac3-011");
  for (const deck of [
    [morac, card.riggins],
    [card.krung, card.riggins],
  ]) {
    const g = Spec.fromFixture({
      definitions: [resource],
      playerOne: { hand: [morac], deck, resource: resources() },
    });
    g.playerOne.play(morac);
    settle(g);
    choose(g, "Yes");
    if (g.state.pendingChoices.length) choose(g, "Done");
    expect(g.playerOne.handCount()).toBe(0);
    expect(g.state.moveLog.filter((e) => e.type === "effect.shuffle")).toHaveLength(1);
  }
});

it.each([false, true])(
  "Augmented Capabilities makes one real Shadowblade, Cyber Hunter Ambush free, then consumes the discount (explicit payment: %s)",
  (explicit) => {
    const cyber = getCard("ac-ac6-120");
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [resource, shadowblade, bounty],
      playerOne: {
        contender: shadowblade,
        hand: [bounty],
        accessory: [
          augmented,
          { card: cyber, faceDown: true, setOnTurn: 1 },
          { card: cyber, faceDown: true, setOnTurn: 1 },
        ],
        resource: resources(1),
      },
      playerTwo: { clash: [card.krung] },
    });
    g.playerOne.play(bounty, card.krung);
    settle(g);
    g.playerOne.attach(augmented, shadowblade);
    g.resolveTriggerOrder(); // the only blue resource pays the reduced attach cost
    g.playerOne.attack(shadowblade, g.playerTwo.contender());
    const c = g.state.pendingChoices[0];
    if (c.kind !== "target") throw new Error("Expected Bounty target");
    g.run({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: c.candidates[0],
    });
    g.clashToDamage();
    g.resolveTriggerOrder();
    g.resolveTriggerTargets();
    if (explicit) {
      const choice = g.state.pendingChoices[0];
      const command = {
        type: "resolveChoice" as const,
        playerId: choice.playerId,
        choiceId: choice.id,
        optionId: "yes",
      };
      const before = structuredClone(g.state);
      expect(previewResourceCost(g.state, command)?.total).toBe(0);
      expect(g.state).toEqual(before);
      g.run({ ...command, resourcePayment: [] });
    } else choose(g, "Yes");
    expect(g.playerOne.instances(cyber).filter((c) => c.zone === "clash")).toHaveLength(1);
    expect(g.playerOne.instances(cyber).filter((c) => c.zone === "accessory")).toHaveLength(1);
    expect(g.state.nextReduction["player-one"]).toHaveLength(0);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);

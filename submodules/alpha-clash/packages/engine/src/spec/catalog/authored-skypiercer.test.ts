import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const sky = getCard("ac-ac5-141");
const hero: AcContenderCard = {
  id: "sky-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  attack: 0,
  defense: 0,
  health: 25,
  abilities: [
    { kind: "static", text: "You may attach two Contender Weapons.", contenderWeaponLimit: 2 },
  ],
};
const red: AcActionCard = {
  id: "sky-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const attacker: AcClashCard = {
  id: "sky-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
  keywords: ["flight"],
};
const body: AcClashCard = { ...attacker, id: "sky-body", name: "Body", keywords: [] };
const weapon: AcAccessoryCard = {
  id: "sky-weapon",
  name: "Contender Weapon",
  cardType: "accessory",
  subtype: "contender-weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const second: AcAccessoryCard = { ...weapon, id: "sky-second", name: "Second Contender Weapon" };
const ordinary: AcAccessoryCard = {
  ...weapon,
  id: "sky-ordinary",
  name: "Ordinary Weapon",
  subtype: "weapon",
};
const chosen = { type: "card", zones: ["clash", "accessory"], chosen: true } as const;
const bounce: AcActionCard = {
  ...red,
  id: "sky-bounce",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "returnToHand", target: chosen }],
};
const detach: AcActionCard = {
  ...bounce,
  id: "sky-detach",
  effects: [{ type: "detach", target: chosen }],
};
const steal: AcActionCard = {
  ...bounce,
  id: "sky-steal",
  effects: [{ type: "takeControl", target: chosen }],
};
const flight: AcActionCard = {
  ...red,
  id: "sky-flight",
  effects: [{ type: "gainKeyword", target: chosen, keyword: "flight", duration: "endOfTurn" }],
};
const shield: AcActionCard = {
  ...red,
  id: "sky-shield",
  effects: [
    {
      type: "preventNextDamage",
      target: chosen,
      amount: 2,
      damageType: "non-clash",
      duration: "endOfTurn",
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "sky-negate", effects: [{ type: "negate" }] };
function fixture(
  target = attacker,
  attach = true,
  two = false,
  setOnTurn = 1,
  resourceCount = 1,
  protectedByDominion = false,
) {
  const g = Spec.fromFixture({
    portalOpen: protectedByDominion,
    turnNumber: 2,
    activePlayer: "player-two",
    definitions: [
      hero,
      red,
      target,
      body,
      weapon,
      second,
      ordinary,
      bounce,
      detach,
      steal,
      flight,
      shield,
      negate,
    ],
    playerOne: {
      clashground: protectedByDominion ? [getCard("ac-ac4-003")] : [],
      clash: [target],
      accessory: [second],
      hand: [bounce, detach, steal, flight, shield, negate],
      deck: [red, red, red],
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      accessory: [
        weapon,
        ordinary,
        ...(two ? [second] : []),
        { card: sky, faceDown: true, setOnTurn },
      ],
      resource: Array.from({ length: resourceCount }, () => red),
      deck: [red, red, red],
    },
  });
  if (attach) g.playerTwo.attach(weapon, g.playerTwo.contender());
  if (two) g.playerTwo.attach(second, g.playerTwo.contender());
  g.playerTwo.attach(ordinary, g.playerTwo.at(body, "clash"));
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.attach(second, g.playerOne.contender());
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec, target = attacker) {
  g.playerOne.attack(target, g.playerTwo.contender());
  g.playerTwo.respond(sky, g.playerOne.at(target, "clash"));
}
function choose(g: Spec, name = "Contender Weapon") {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw new Error("Expected Weapon selection");
  const o = c.options.find((o) => o.label === name);
  if (!o) throw new Error(`Missing ${name}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
}
function keywords(g: Spec, target = attacker) {
  return effectiveKeywords(g.state, g.playerOne.instances(target)[0].instanceId);
}
it("retains the printed conditional detach and Trap metadata", () => {
  expect(sky).toMatchObject({
    cardType: "accessory",
    subtype: "trap",
    cost: { total: 1, pips: { red: 1 } },
    counterTags: ["counter-attack"],
  });
  expect(sky.text).toContain("control. If you do, deal two damage");
});
it("detaches at resolution, deals non-clash damage, and prohibits Flight", () => {
  const g = fixture();
  start(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(weapon, "accessory").attachedTo).toBeDefined();
  settle(g);
  expect(g.playerOne.at(attacker, "clash").phaseDamage).toBe(0);
  choose(g);
  expect(g.playerTwo.at(weapon, "accessory").attachedTo).toBeUndefined();
  expect(g.playerOne.at(attacker, "clash").phaseDamage).toBe(2);
  expect(g.playerOne.at(attacker, "clash").clashDamage).toBe(0);
  expect(keywords(g)).not.toContain("flight");
  expect(g.playerTwo.at(sky, "oblivion")).toBeDefined();
  expect(g.state.moveLog.some((l) => l.type === "effect.stripKeyword")).toBe(true);
});
it("offers only attached friendly Contender Weapons as the untargeted choice", () => {
  const g = fixture(attacker, true, true);
  start(g);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected selection");
  expect(c.options.map((o) => o.label)).toEqual(["Contender Weapon", "Second Contender Weapon"]);
  choose(g, "Second Contender Weapon");
  expect(g.playerTwo.at(second, "accessory").attachedTo).toBeUndefined();
  expect(g.playerTwo.at(weapon, "accessory").attachedTo).toBeDefined();
});
it("can activate without an attached Contender Weapon but gets no follow-up", () => {
  const g = fixture(attacker, false);
  start(g);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(attacker, "clash").phaseDamage).toBe(0);
  expect(keywords(g)).toContain("flight");
  expect(g.playerTwo.at(sky, "oblivion")).toBeDefined();
});
it.each([bounce, detach, steal])(
  "does not follow up when the only friendly Weapon is changed by $id",
  (response) => {
    const g = fixture();
    start(g);
    g.playerOne.respond(response, g.playerTwo.at(weapon, "accessory"));
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.at(attacker, "clash").phaseDamage).toBe(0);
    expect(keywords(g)).toContain("flight");
  },
);
it("does not detach if its targeted attacker leaves play", () => {
  const g = fixture();
  start(g);
  g.playerOne.respond(bounce, g.playerOne.at(attacker, "clash"));
  settle(g);
  expect(g.playerTwo.at(weapon, "accessory").attachedTo).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("negation prevents the detach, damage, and Flight prohibition", () => {
  const g = fixture();
  start(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.at(weapon, "accessory").attachedTo).toBeDefined();
  expect(keywords(g)).toContain("flight");
});
it("still strips Flight when all two damage are prevented", () => {
  const g = fixture();
  g.playerOne.play(shield, g.playerOne.at(attacker, "clash"));
  settle(g);
  start(g);
  settle(g);
  choose(g);
  expect(g.playerOne.at(attacker, "clash").phaseDamage).toBe(0);
  expect(keywords(g)).not.toContain("flight");
});
it("prohibits Flight even on an attacker that initially has no Flight", () => {
  const target: AcClashCard = { ...attacker, id: "sky-no-flight", keywords: [] };
  const g = fixture(target);
  start(g, target);
  settle(g);
  choose(g);
  expect(
    g.playerOne.at(target, "clash").temporaryMods.some((m) => m.stripKeyword === "flight"),
  ).toBe(true);
});
it("preserves the pending Weapon selection through a save", () => {
  const g = fixture();
  start(g);
  settle(g);
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved);
  expect(saved.playerOne.at(attacker, "clash").phaseDamage).toBe(2);
  expect(keywords(saved)).not.toContain("flight");
});
it("rejects a wrong player or a fabricated selection", () => {
  const g = fixture();
  start(g);
  settle(g);
  const c = g.state.pendingChoices[0];
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: c.id, optionId: "0" }),
  ).toBeTruthy();
  expect(
    g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: "missing" }),
  ).toBeTruthy();
  choose(g);
});
it.each(["idle", "contender", "missing"] as const)(
  "rejects %s as the damage target before payment",
  (kind) => {
    const g = fixture();
    g.playerOne.attack(attacker, g.playerTwo.contender());
    const target =
      kind === "idle"
        ? g.playerTwo.at(body, "clash")
        : kind === "contender"
          ? g.playerOne.contender()
          : undefined;
    expect(g.playerTwo.respondFail(sky, target)).toBeTruthy();
    expect(g.playerTwo.at(red, "resource").ready).toBe(true);
    expect(g.playerTwo.at(weapon, "accessory").attachedTo).toBeDefined();
  },
);
it("respects Safeguard on the attacking Clash", () => {
  const target: AcClashCard = {
    ...attacker,
    id: "sky-safeguard",
    keywords: ["flight", "safeguard"],
  };
  const g = fixture(target);
  g.playerOne.attack(target, g.playerTwo.contender());
  expect(g.playerTwo.respondFail(sky, g.playerOne.at(target, "clash"))).toBeTruthy();
});
it("does not remove other keywords", () => {
  const target: AcClashCard = {
    ...attacker,
    id: "sky-other-keyword",
    keywords: ["flight", "close-combat"],
  };
  const g = fixture(target);
  start(g, target);
  settle(g);
  choose(g);
  expect(keywords(g, target)).toContain("close-combat");
  expect(keywords(g, target)).not.toContain("flight");
});
it("requires red payment and cannot activate on its set turn", () => {
  for (const g of [fixture(attacker, true, false, 1, 0), fixture(attacker, true, false, 3)]) {
    g.playerOne.attack(attacker, g.playerTwo.contender());
    expect(g.playerTwo.respondFail(sky, g.playerOne.at(attacker, "clash"))).toBeTruthy();
    expect(g.playerTwo.at(weapon, "accessory").attachedTo).toBeDefined();
  }
});
it("prevents later Flight grants until turn end, then restores printed Flight", () => {
  const g = fixture();
  start(g);
  settle(g);
  choose(g);
  g.clashToDamage();
  expect(g.state.clash).toBeNull();
  expect(keywords(g)).not.toContain("flight");
  g.playerOne.play(flight, g.playerOne.at(attacker, "clash"));
  settle(g);
  expect(keywords(g)).not.toContain("flight");
  g.playerOne.endTurn();
  settle(g);
  expect(keywords(g)).toContain("flight");
});
it("removes Flight in time for a non-flying Clash to obstruct", () => {
  const g = fixture();
  start(g);
  settle(g);
  choose(g);
  g.playerTwo.obstruct([g.playerTwo.at(body, "clash")]);
  expect(g.state.clash?.obstructors).toContain(g.playerTwo.at(body, "clash").instanceId);
});
it("does not apply the old prohibition to a fresh returned object", () => {
  const g = fixture();
  start(g);
  settle(g);
  choose(g);
  g.clashToDamage();
  const remove: AcActionCard = {
    ...red,
    id: "sky-return",
    effects: [
      { type: "returnToHand", target: chosen },
      {
        type: "tutor",
        controller: "friendly",
        target: { type: "card", zones: ["hand"], exactNames: ["Attacker"] },
        destination: "clash",
      },
    ],
  };
  const state = structuredClone(g.state);
  state.definitions[remove.id] = remove;
  const old = Object.values(state.cards).find(
    (c) => c.controller === "player-one" && c.zone === "hand",
  )!;
  state.cards[old.instanceId] = { ...old, definitionId: remove.id };
  const restored = Spec.fromState(state);
  restored.playerOne.play(remove, restored.playerOne.at(attacker, "clash"));
  settle(restored);
  expect(keywords(restored)).toContain("flight");
});
it("overrides a continuous static Flight grant", () => {
  const target: AcClashCard = {
    ...attacker,
    id: "sky-static-flight",
    keywords: [],
    abilities: [
      {
        kind: "static",
        text: "This card gets Flight.",
        grantKeyword: { target: { type: "self" }, keyword: "flight" },
      },
    ],
  };
  const g = fixture(target);
  expect(keywords(g, target)).toContain("flight");
  start(g, target);
  settle(g);
  choose(g);
  expect(keywords(g, target)).not.toContain("flight");
  g.clashToDamage();
  g.playerOne.endTurn();
  settle(g);
  expect(keywords(g, target)).toContain("flight");
});

it("Dominion preserves existing Flight while Skypiercer still prohibits gaining it", () => {
  const protectedAttacker: AcClashCard = { ...attacker, affiliation: "discarded" };
  const g = fixture(protectedAttacker, true, false, 1, 1, true);
  start(g, protectedAttacker);
  settle(g);
  choose(g);
  const card = g.playerOne.at(protectedAttacker, "clash");
  expect(card.phaseDamage).toBe(2);
  const lossLog = g.state.moveLog.find((entry) => entry.type === "effect.stripKeyword");
  expect(lossLog?.message).toContain("can't gain flight");
  expect(lossLog?.message).not.toContain("loses flight");
  expect(effectiveKeywords(g.state, card.instanceId)).toContain("flight");
  expect(card.temporaryMods.some((mod) => mod.prohibitKeyword === "flight")).toBe(true);
  expect(card.temporaryMods.some((mod) => mod.stripKeyword === "flight")).toBe(false);
});

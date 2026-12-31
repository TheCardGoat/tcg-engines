import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const out = getCard("ac-ac5-024");
const hero: AcContenderCard = {
  id: "out-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const black: AcActionCard = {
  id: "out-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const attacker: AcClashCard = {
  id: "out-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 4,
  defense: 8,
};
const host: AcClashCard = { ...attacker, id: "out-host", name: "Host", attack: 1 };
const other: AcClashCard = { ...host, id: "out-other", name: "Other" };
const weapon: AcAccessoryCard = {
  id: "out-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const enemyWeapon: AcAccessoryCard = { ...weapon, id: "out-enemy-weapon", name: "Enemy Weapon" };
const unattached: AcAccessoryCard = { ...weapon, id: "out-unattached", name: "Unattached" };
const protection: AcActionCard = {
  ...black,
  id: "out-protection",
  effects: [
    {
      type: "preventSendingToOblivion",
      target: { type: "card", cardTypes: ["accessory"], chosen: true },
      duration: "endOfTurn",
    },
  ],
};
const bounce: AcActionCard = {
  ...black,
  id: "out-bounce",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "accessory"], chosen: true } },
  ],
};
const negate: AcActionCard = { ...bounce, id: "out-negate", effects: [{ type: "negate" }] };
const transfer: AcActionCard = {
  ...bounce,
  id: "out-transfer",
  effects: [
    {
      type: "takeControl",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
};
const localShield: AcActionCard = {
  ...black,
  id: "out-local-shield",
  effects: [
    {
      type: "preventNextDamage",
      amount: 3,
      damageType: "clash",
      duration: "endOfTurn",
      target: { type: "contender", controller: "any", chosen: true },
    },
  ],
};
function fixture(body = attacker, defender = host, resources = 1, setTurn = 1) {
  const g = Spec.fromFixture({
    turnNumber: 2,
    activePlayer: "player-two",
    definitions: [
      hero,
      black,
      body,
      defender,
      other,
      weapon,
      enemyWeapon,
      unattached,
      protection,
      bounce,
      negate,
      transfer,
      localShield,
    ],
    playerOne: {
      contender: hero,
      clash: [body],
      accessory: [enemyWeapon],
      hand: [protection, bounce, negate, transfer, localShield],
      deck: [black, black],
    },
    playerTwo: {
      contender: hero,
      clash: [defender, { card: other, ready: false }],
      accessory: [weapon, unattached, { card: out, faceDown: true, setOnTurn: setTurn }],
      resource: Array.from({ length: resources }, () => black),
      deck: [black, black],
    },
  });
  g.playerTwo.attach(weapon, g.playerTwo.at(defender, "clash"));
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.attach(enemyWeapon, g.playerOne.at(body, "clash"));
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function attack(g: Spec, body = attacker) {
  g.playerOne.attack(body, g.playerTwo.contender());
}
function respond(g: Spec, target = g.playerTwo.at(other, "clash")) {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(out, "accessory").instanceId,
    targetId: g.playerTwo.at(weapon, "clash").instanceId,
    targetIds: target ? [target.instanceId] : [],
  });
  settle(g);
}
function answer(g: Spec, optionId = "yes") {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
it("matches the verified Trap text, opposing-Clash restriction, and one black resource cost", () => {
  if (out.cardType !== "accessory" || out.subtype !== "trap") throw new Error("Expected Trap");
  expect(out.name).toBe("I'm Out!");
  expect(out.cost).toEqual({ total: 1, pips: { black: 1 } });
  expect(out.counterTags).toEqual(["counter-attack"]);
  expect(out.text).toContain("from a Clash card you don't control");
  expect(out.text).toContain("Then you may ready target Clash card after this Clash.");
});
it("sends the declared attached Weapon and readies the chosen card only after the Clash", () => {
  const g = fixture();
  attack(g);
  respond(g);
  answer(g);
  const target = g.playerTwo.at(other, "clash");
  expect(target.ready).toBe(false);
  expect(target.readyAfterClash).toHaveLength(1);
  expect(g.playerTwo.at(weapon, "oblivion")).toBeDefined();
  expect(g.state.sharedDamageBarriers).toMatchObject([
    { remaining: 2, source: { cardTypes: ["clash"], controller: "opponent" } },
  ]);
  g.clashToDamage();
  expect(target.ready).toBe(true);
  expect(target.readyAfterClash).toBeUndefined();
  expect(g.playerTwo.health()).toBe(28);
});
it("can decline delayed readiness without declining the prevention", () => {
  const g = fixture();
  attack(g);
  respond(g);
  answer(g, "no");
  g.clashToDamage();
  expect(g.playerTwo.at(other, "clash").ready).toBe(false);
  expect(g.playerTwo.health()).toBe(28);
});
it("can omit the optional ready target at declaration", () => {
  const g = fixture();
  attack(g);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(out, "accessory").instanceId,
    targetId: g.playerTwo.at(weapon, "clash").instanceId,
  });
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(28);
  expect(g.playerTwo.at(other, "clash").ready).toBe(false);
});
it("rejects a Weapon on the opposing host and an unattached Weapon before payment", () => {
  const g = fixture();
  attack(g);
  const before = structuredClone(g.state);
  for (const card of [
    g.playerOne.at(enemyWeapon, "clash"),
    g.playerTwo.at(unattached, "accessory"),
  ]) {
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(out, "accessory").instanceId,
      targetId: card.instanceId,
    });
    expect(g.state).toEqual(before);
  }
});
it("a guarded send creates no prevention while the independent ready instruction remains available", () => {
  const g = fixture();
  g.playerOne.play(protection, g.playerTwo.at(weapon, "clash"));
  settle(g);
  attack(g);
  respond(g);
  answer(g);
  g.clashToDamage();
  expect(g.playerTwo.at(weapon, "clash")).toBeDefined();
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  expect(g.playerTwo.health()).toBe(26);
  expect(g.playerTwo.at(other, "clash").ready).toBe(true);
});
it("the optional ready target can be the attacking opponent's Clash card", () => {
  const g = fixture();
  attack(g);
  const target = g.playerOne.at(attacker, "clash");
  respond(g, target);
  answer(g);
  expect(target.ready).toBe(false);
  g.clashToDamage();
  expect(target.ready).toBe(true);
  g.playerOne.attack(target, g.playerTwo.contender());
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(24);
});
it("the chosen opposing card can die before its delayed ready instruction", () => {
  const body = { ...attacker, defense: 2 };
  const defender = { ...host, attack: 4 };
  const g = fixture(body, defender);
  attack(g, body);
  const target = g.playerOne.at(body, "clash");
  respond(g, target);
  answer(g);
  g.playerTwo.obstruct([defender]);
  g.clashToDamage();
  expect(target.zone).toBe("oblivion");
  expect(target.ready).toBe(false);
  expect(target.readyAfterClash).toBeUndefined();
});
it("Necrotic cleanup removes the target before after-Clash readiness", () => {
  const defender: AcClashCard = { ...host, keywords: ["necrotic"] };
  const g = fixture(attacker, defender);
  attack(g);
  const target = g.playerOne.at(attacker, "clash");
  respond(g, target);
  answer(g);
  g.playerTwo.obstruct([defender]);
  g.clashToDamage();
  expect(target.zone).toBe("oblivion");
  expect(target.ready).toBe(false);
});
it("negation stops the send, prevention, and optional readiness", () => {
  const g = fixture();
  attack(g);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(out, "accessory").instanceId,
    targetId: g.playerTwo.at(weapon, "clash").instanceId,
    targetIds: [g.playerTwo.at(other, "clash").instanceId],
  });
  g.playerOne.respond(negate);
  settle(g);
  g.clashToDamage();
  expect(g.playerTwo.at(weapon, "clash")).toBeDefined();
  expect(g.playerTwo.at(other, "clash").ready).toBe(false);
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  expect(g.playerTwo.health()).toBe(26);
});
it("saved optional readiness and its delayed scheduling survive loading", () => {
  const original = fixture();
  attack(original);
  respond(original);
  const g = Spec.fromState(structuredClone(original.state));
  answer(g);
  const loaded = Spec.fromState(structuredClone(g.state));
  loaded.clashToDamage();
  expect(loaded.playerTwo.at(other, "clash").ready).toBe(true);
  expect(loaded.playerTwo.health()).toBe(28);
  expect(original.playerTwo.at(other, "clash").ready).toBe(false);
  expect(g.playerTwo.at(other, "clash").ready).toBe(false);
});
it("requires a black resource to activate", () => {
  const g = fixture(attacker, host, 0);
  attack(g);
  const before = structuredClone(g.state);
  g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(out, "accessory").instanceId,
    targetId: g.playerTwo.at(weapon, "clash").instanceId,
  });
  expect(g.state).toEqual(before);
});
it("logs the scheduled and actual readiness separately from prevention", () => {
  const g = fixture();
  attack(g);
  respond(g);
  const first = g.state.moveLog.length;
  answer(g);
  g.clashToDamage();
  expect(
    g.state.moveLog.slice(first).filter((e) => e.type === "effect.readyAfterClash"),
  ).toMatchObject([{ public: true, message: "Other will ready after this clash." }]);
  expect(g.state.moveLog.slice(first).filter((e) => e.type === "effect.ready")).toMatchObject([
    { public: true, message: "Other readies after the clash." },
  ]);
  expect(g.state.moveLog.slice(first).filter((e) => e.type === "effect.prevent")).toMatchObject([
    { public: true, message: "I'm Out! prevents 2 clash damage to Hero." },
  ]);
});

function beforeDamage(g: Spec) {
  for (let i = 0; i < 12 && g.state.clash && g.state.clash.step !== "beforeDamage"; i++) {
    const c = g.state.clash;
    const actor =
      g.state.responseWindow?.openFor ?? (c.step === "attackerBuff" ? "player-one" : "player-two");
    g.asPlayer(actor).passRound();
  }
  expect(g.state.clash?.step).toBe("beforeDamage");
}
const caster: AcClashCard = {
  ...attacker,
  abilities: [
    {
      kind: "activated",
      text: "Return target Clash card to hand.",
      effects: [
        {
          type: "returnToHand",
          target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
        },
      ],
    },
    {
      kind: "activated",
      text: "Put an opposing hand Clash into play engaged.",
      effects: [
        {
          type: "tutor",
          controller: "opponent",
          target: {
            type: "card",
            zones: ["hand"],
            cardTypes: ["clash"],
            controller: "opponent",
            chosen: true,
          },
          destination: "clash",
          enterEngaged: true,
        },
      ],
    },
    {
      kind: "activated",
      text: "Take control of a Clash card.",
      effects: [
        {
          type: "takeControl",
          target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
        },
      ],
    },
    {
      kind: "activated",
      text: "Deal four non-clash damage.",
      effects: [
        {
          type: "dealDamage",
          target: { type: "contender", controller: "any", chosen: true },
          amount: 4,
          damageType: "non-clash",
        },
      ],
    },
  ],
};
it("a departed and returned ready target is a new object and does not inherit the delay", () => {
  const g = fixture(caster);
  attack(g, caster);
  respond(g);
  answer(g);
  beforeDamage(g);
  const target = g.playerTwo.at(other, "clash");
  g.playerOne.activate(caster, 0, target);
  settle(g);
  expect(target.zone).toBe("hand");
  expect(target.readyAfterClash).toBeUndefined();
  g.playerOne.activate(caster, 1, target);
  settle(g);
  expect(target.zone).toBe("clash");
  expect(target.ready).toBe(false);
  g.clashToDamage();
  expect(target.ready).toBe(false);
});
it("delayed readiness follows the target through a control change", () => {
  const g = fixture(caster);
  attack(g, caster);
  respond(g);
  answer(g);
  beforeDamage(g);
  const target = g.playerTwo.at(other, "clash");
  g.playerOne.activate(caster, 2, target);
  settle(g);
  expect(target.controller).toBe("player-one");
  expect(target.ready).toBe(false);
  g.clashToDamage();
  expect(target.ready).toBe(true);
});
it("ending the Clash early still executes after-Clash readiness", () => {
  const g = fixture(caster);
  attack(g, caster);
  respond(g);
  answer(g);
  beforeDamage(g);
  g.playerOne.activate(caster, 0, g.playerOne.at(caster, "clash"));
  settle(g);
  expect(g.state.clash).toBeNull();
  expect(g.playerTwo.at(other, "clash").ready).toBe(true);
  expect(g.playerTwo.health()).toBe(30);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(2);
});
it("non-clash damage does not use the printed Clash-only prevention", () => {
  const g = fixture(caster);
  attack(g, caster);
  respond(g);
  answer(g);
  beforeDamage(g);
  g.playerOne.activate(caster, 3, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.health()).toBe(26);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(2);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(24);
});
it("an illegal Weapon on resolution does not stop an independently legal ready target", () => {
  const g = fixture();
  attack(g);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(out, "accessory").instanceId,
    targetId: g.playerTwo.at(weapon, "clash").instanceId,
    targetIds: [g.playerTwo.at(other, "clash").instanceId],
  });
  g.playerOne.respond(bounce, g.playerTwo.at(weapon, "clash"));
  settle(g);
  answer(g);
  g.clashToDamage();
  expect(g.playerTwo.at(weapon, "hand")).toBeDefined();
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  expect(g.playerTwo.at(other, "clash").ready).toBe(true);
  expect(g.playerTwo.health()).toBe(26);
});
it("an illegal ready target on resolution does not stop the legal Weapon send", () => {
  const g = fixture();
  attack(g);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(out, "accessory").instanceId,
    targetId: g.playerTwo.at(weapon, "clash").instanceId,
    targetIds: [g.playerTwo.at(other, "clash").instanceId],
  });
  g.playerOne.respond(bounce, g.playerTwo.at(other, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  g.clashToDamage();
  expect(g.playerTwo.at(weapon, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(other, "hand").readyAfterClash).toBeUndefined();
  expect(g.playerTwo.health()).toBe(28);
});
it("rejects a Contender as the optional Clash ready target before payment", () => {
  const g = fixture();
  attack(g);
  const before = structuredClone(g.state);
  g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(out, "accessory").instanceId,
    targetId: g.playerTwo.at(weapon, "clash").instanceId,
    targetIds: [g.playerTwo.contender().instanceId],
  });
  expect(g.state).toEqual(before);
});
it("cannot activate on its set turn", () => {
  const g = fixture(attacker, host, 1, 3);
  attack(g);
  g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(out, "accessory").instanceId,
    targetId: g.playerTwo.at(weapon, "clash").instanceId,
  });
});
it("a Weapon's own controller can differ from the controller of its qualifying host", () => {
  const steal: AcClashCard = {
    ...attacker,
    abilities: [
      {
        kind: "activated",
        text: "Take a Weapon.",
        effects: [
          {
            type: "takeControl",
            target: { type: "card", cardTypes: ["accessory"], subtypes: ["weapon"], chosen: true },
          },
        ],
      },
    ],
  };
  const g = fixture(steal);
  const target = g.playerTwo.at(weapon, "clash");
  g.playerOne.activate(steal, 0, target);
  settle(g);
  expect(target.controller).toBe("player-one");
  attack(g, steal);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(out, "accessory").instanceId,
    targetId: target.instanceId,
  });
  settle(g);
  expect(target.zone).toBe("oblivion");
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(2);
});
it("Clash damage from an opposing Contender does not consume the restricted pool", () => {
  const hitter: AcContenderCard = { ...hero, id: "out-hitter", attack: 4 };
  const g = Spec.fromFixture({
    turnNumber: 2,
    activePlayer: "player-two",
    definitions: [hero, hitter, black, host, weapon],
    playerOne: { contender: hitter, deck: [black, black] },
    playerTwo: {
      contender: hero,
      clash: [host],
      accessory: [weapon, { card: out, faceDown: true, setOnTurn: 1 }],
      resource: [black],
      deck: [black, black],
    },
  });
  g.playerTwo.attach(weapon, g.playerTwo.at(host, "clash"));
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.attack(hitter, g.playerTwo.contender());
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(out, "accessory").instanceId,
    targetId: g.playerTwo.at(weapon, "clash").instanceId,
  });
  settle(g);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(26);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(2);
});

it("rechecks the Weapon host's controller when the Trap resolves", () => {
  const g = fixture();
  attack(g);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(out, "accessory").instanceId,
    targetId: g.playerTwo.at(weapon, "clash").instanceId,
    targetIds: [g.playerTwo.at(other, "clash").instanceId],
  });
  g.playerOne.respond(transfer, g.playerTwo.at(host, "clash"));
  settle(g);
  answer(g);
  g.clashToDamage();
  expect(g.playerOne.at(host, "clash").controller).toBe("player-one");
  expect(g.playerTwo.at(weapon, "clash")).toBeDefined();
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  expect(g.playerTwo.at(other, "clash").ready).toBe(true);
  expect(g.playerTwo.health()).toBe(26);
});

it.each(["local", "shared"] as const)(
  "I'm Out!'s printed pool participates in Clash barrier ordering: %s first",
  (first) => {
    const g = fixture();
    g.playerOne.play(localShield, g.playerTwo.contender());
    settle(g);
    attack(g);
    g.run({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(out, "accessory").instanceId,
      targetId: g.playerTwo.at(weapon, "clash").instanceId,
    });
    settle(g);
    g.clashToDamage();
    const c = g.state.pendingChoices[0];
    expect(c).toMatchObject({ kind: "option", playerId: "player-two" });
    g.run({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: first });
    expect(g.state.clash).toBeNull();
    expect(g.playerTwo.health()).toBe(30);
    expect(g.state.sharedDamageBarriers[0].remaining).toBe(first === "local" ? 1 : 0);
    expect(
      g.playerTwo.contender().temporaryMods.find((mod) => mod.damageBarrier)?.damageBarrier
        ?.remaining,
    ).toBe(first === "local" ? 0 : 1);
  },
);

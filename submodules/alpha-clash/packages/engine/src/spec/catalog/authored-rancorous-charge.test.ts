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

const charge = getCard("ac-ac6-006");
const hero: AcContenderCard = {
  id: "charge-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["red"],
  health: 30,
  attack: 3,
  defense: 4,
};
const black: AcActionCard = {
  id: "charge-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const drawn = { ...black, id: "charge-drawn", name: "Drawn" };
const weak: AcClashCard = {
  id: "charge-weak",
  name: "Weak",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 1,
};
const body: AcClashCard = { ...weak, id: "charge-body", name: "Body", attack: 1, defense: 8 };
const weapon: AcAccessoryCard = {
  id: "charge-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "charge-contender-weapon",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const equipment: AcAccessoryCard = {
  cardType: "accessory",
  colors: [],
  cost: { total: 0 },
  id: "charge-equipment",
  name: "Equipment",
  subtype: "relic",
};
const trap: AcAccessoryCard = {
  id: "charge-trap",
  name: "Trap",
  cardType: "accessory",
  colors: [],
  cost: { total: 0 },
  subtype: "trap",
  counterTags: ["counter-play"],
  effects: [],
};
const guarded: AcAccessoryCard = {
  ...weapon,
  id: "charge-guarded",
  name: "Guarded Weapon",
  keywords: ["safeguard"],
};
const negate: AcActionCard = {
  ...black,
  id: "charge-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const remove: AcActionCard = {
  ...negate,
  id: "charge-remove",
  effects: [{ type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const kill: AcActionCard = {
  ...black,
  id: "charge-kill",
  effects: [{ type: "defeat", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const makeToken: AcActionCard = {
  ...black,
  id: "charge-make-token",
  effects: [
    {
      type: "createTokens",
      controller: "friendly",
      amount: 1,
      token: { name: "Token Weapon", cardType: "accessory", subtype: "weapon", attachCost: {} },
    },
  ],
};
function fixture(friendly = 0, opposing = 2, held: AcAccessoryCard = weapon, resourceCount = 1) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      black,
      drawn,
      weak,
      body,
      weapon,
      contenderWeapon,
      equipment,
      trap,
      guarded,
      negate,
      remove,
      kill,
      makeToken,
    ],
    playerOne: {
      contender: hero,
      hand: [charge, kill, makeToken],
      clash: Array.from({ length: friendly }, () => body),
      accessory: [weapon, contenderWeapon],
      resource: Array.from({ length: resourceCount }, () => black),
      deck: [drawn, black],
    },
    playerTwo: {
      contender: hero,
      clash: opposing ? [weak, ...Array.from({ length: opposing - 1 }, () => body)] : [],
      accessory: [held, contenderWeapon, equipment, trap],
      hand: [negate, remove],
      deck: [black, black],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec, obstruct = true) {
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  g.playerTwo.passRound();
  if (obstruct) g.playerTwo.obstruct([weak]);
  else g.playerTwo.passRound();
}
function play(g: Spec) {
  g.playerOne.play(charge, g.playerOne.contender());
  settle(g);
}
function win(g: Spec) {
  start(g);
  play(g);
  g.clashToDamage();
  settle(g);
}
function answer(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
function stats(g: Spec) {
  const id = g.playerOne.contender().instanceId;
  return [effectiveAttack(g.state, id), effectiveDefense(g.state, id)];
}
it("uses the printed one-black Clash Buff with a separate draw", () => {
  expect(charge).toMatchObject({
    cardType: "action",
    subtype: "clash-buff",
    cost: { total: 1, pips: { black: 1 } },
  });
  expect(charge.text).toContain("Trigger - Victory");
  expect(charge.text).toContain("Draw a card");
});
it("gives the attacking Contender +2/+2 and draws without a Sentinel play gate", () => {
  const g = fixture();
  start(g);
  play(g);
  expect(stats(g)).toEqual([5, 6]);
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
  expect(g.playerOne.at(charge, "oblivion")).toBeDefined();
});
it("the separate draw resolves from saved Standby without a legal attacker", () => {
  const g = fixture();
  start(g);
  g.playerOne.play(charge, g.playerOne.contender());
  const state = structuredClone(g.state);
  state.clash = null;
  const saved = Spec.fromState(state);
  settle(saved);
  expect(stats(saved)).toEqual([3, 4]);
  expect(saved.playerOne.at(drawn, "hand")).toBeDefined();
});
it("negation prevents buff, draw, and Victory grant", () => {
  const g = fixture();
  start(g);
  g.playerOne.play(charge, g.playerOne.contender());
  g.playerTwo.respond(negate);
  settle(g);
  expect(stats(g)).toEqual([3, 4]);
  expect(g.playerOne.at(drawn, "deck")).toBeDefined();
  g.clashToDamage();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each(["friendly", "opposing"] as const)(
  "Victory can send an unattached %s Weapon chosen only after the win",
  (side) => {
    const g = fixture();
    win(g);
    expect(g.playerTwo.at(weak, "oblivion")).toBeDefined();
    expect(g.state.pendingChoices[0].kind).toBe("option");
    answer(g, "yes");
    const id = (side === "friendly" ? g.playerOne : g.playerTwo).at(weapon, "accessory").instanceId;
    answer(g, id);
    expect(g.state.cards[id].zone).toBe("oblivion");
  },
);
it("Victory can send a Contender Weapon", () => {
  const g = fixture();
  win(g);
  answer(g, "yes");
  const id = g.playerTwo.at(contenderWeapon, "accessory").instanceId;
  answer(g, id);
  expect(g.state.cards[id].zone).toBe("oblivion");
});
it("Victory may be declined", () => {
  const g = fixture();
  win(g);
  answer(g, "no");
  expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([
  { friendly: 0, opposing: 1 },
  { friendly: 1, opposing: 2 },
  { friendly: 2, opposing: 2 },
])(
  "compares counts after defeat: $friendly friendly, $opposing before defeat",
  ({ friendly, opposing }) => {
    const g = fixture(friendly, opposing);
    win(g);
    expect(g.playerTwo.at(weak, "oblivion")).toBeDefined();
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it("does not grant Victory merely for dealing damage to a Contender", () => {
  const g = fixture();
  start(g, false);
  play(g);
  g.clashToDamage();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a non-clash defeat does not trigger the granted Victory", () => {
  const g = fixture();
  start(g, false);
  play(g);
  g.clashToDamage();
  settle(g);
  g.playerOne.play(kill, g.playerTwo.at(weak, "clash"));
  settle(g);
  expect(g.playerTwo.at(weak, "oblivion")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("stats and Victory expire at turn end", () => {
  const g = fixture();
  start(g, false);
  play(g);
  g.clashToDamage();
  settle(g);
  expect(stats(g)).toEqual([5, 6]);
  g.playerOne.endTurn();
  settle(g);
  expect(stats(g)).toEqual([3, 4]);
  expect(
    g.state.cards[g.playerOne.contender().instanceId].temporaryMods.some(
      (m) => m.grantedAbility?.kind === "triggered",
    ),
  ).toBe(false);
});
it("saved Standby resolution retains buff and draw", () => {
  const g = fixture();
  start(g);
  g.playerOne.play(charge, g.playerOne.contender());
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(stats(saved)).toEqual([5, 6]);
  expect(saved.playerOne.at(drawn, "hand")).toBeDefined();
});
it("saved Victory choice retains the correct actor and Weapon candidates", () => {
  const g = fixture();
  win(g);
  answer(g, "yes");
  const saved = Spec.fromState(structuredClone(g.state));
  const c = saved.state.pendingChoices[0];
  const id = saved.playerTwo.at(weapon, "accessory").instanceId;
  expect(
    saved.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: id }),
  ).toBeTruthy();
  answer(saved, id);
  expect(saved.state.cards[id].zone).toBe("oblivion");
});
it("does not target Relics, Traps, Clashes, Contenders, or opposing Safeguard Weapons", () => {
  const g = fixture(0, 2, guarded);
  win(g);
  answer(g, "yes");
  const c = g.state.pendingChoices[0];
  for (const card of [
    g.playerTwo.at(equipment, "accessory"),
    g.playerTwo.at(trap, "accessory"),
    g.playerTwo.at(body, "clash"),
    g.playerTwo.contender(),
    g.playerTwo.at(guarded, "accessory"),
  ])
    expect(
      g.fail({
        type: "resolveChoice",
        playerId: c.playerId,
        choiceId: c.id,
        optionId: card.instanceId,
      }),
    ).toBeTruthy();
  answer(g, g.playerOne.at(weapon, "accessory").instanceId);
});
it.each(["defender", "clash", "missing"] as const)("rejects %s before payment or draw", (kind) => {
  const g = fixture();
  start(g);
  const target =
    kind === "defender"
      ? g.playerTwo.contender()
      : kind === "clash"
        ? g.playerTwo.at(body, "clash")
        : undefined;
  expect(g.playerOne.playFail(charge, target)).toBeTruthy();
  expect(g.playerOne.at(black, "resource").ready).toBe(true);
  expect(g.playerOne.at(drawn, "deck")).toBeDefined();
  play(g);
  expect(stats(g)).toEqual([5, 6]);
});
it("cannot play outside the Clash Buff step", () => {
  const g = fixture();
  expect(g.playerOne.playFail(charge, g.playerOne.contender())).toBeTruthy();
});
it("requires the black resource", () => {
  const g = fixture(0, 2, weapon, 0);
  start(g);
  expect(g.playerOne.playFail(charge, g.playerOne.contender())).toBeTruthy();
});

it("Victory sends an attached normal Weapon from the Clash Zone", () => {
  const g = fixture(1, 3);
  g.playerOne.attach(weapon, g.playerOne.at(body, "clash"));
  const id = g.playerOne.at(weapon, "clash").instanceId;
  win(g);
  answer(g, "yes");
  answer(g, id);
  expect(g.state.cards[id].zone).toBe("oblivion");
  expect(g.state.cards[id].attachedTo).toBeUndefined();
  expect(g.playerOne.at(body, "clash")).toBeDefined();
});
it("Victory sends an attached Contender Weapon", () => {
  const g = fixture();
  g.playerOne.attach(contenderWeapon, g.playerOne.contender());
  const id = g.playerOne.at(contenderWeapon, "accessory").instanceId;
  win(g);
  answer(g, "yes");
  answer(g, id);
  expect(g.state.cards[id].zone).toBe("oblivion");
  expect(g.state.cards[id].attachedTo).toBeUndefined();
});
it("Victory targets Weapon tokens", () => {
  const g = fixture();
  g.playerOne.play(makeToken);
  settle(g);
  const token = Object.values(g.state.cards).find((c) => c.isToken && c.zone === "accessory");
  if (!token) throw new Error("Missing Weapon token");
  win(g);
  answer(g, "yes");
  answer(g, token.instanceId);
  expect(g.state.cards[token.instanceId]?.zone).not.toBe("accessory");
  expect(
    g.state.moveLog.some(
      (e) => e.message.includes("Token Weapon") && e.message.includes("Oblivion"),
    ),
  ).toBe(true);
});
it("a response that reduces the defending Clash count changes the later Victory result", () => {
  const g = fixture();
  start(g);
  g.playerOne.play(charge, g.playerOne.contender());
  g.playerTwo.respond(remove, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(stats(g)).toEqual([5, 6]);
  g.clashToDamage();
  settle(g);
  expect(g.playerTwo.at(weak, "oblivion")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});

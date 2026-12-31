import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const energy = getCard("ac-ac1-114"),
  torque = getCard("ac-ac1-109");
const hero: AcContenderCard = {
  id: "absorb-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "absorb-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
};
const resource: AcActionCard = {
  id: "absorb-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const target = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
const damage: AcActionCard = {
  ...resource,
  id: "absorb-damage",
  name: "Damage",
  effects: [
    {
      type: "dealDamage",
      target,
      amount: 3,
      damageType: "non-clash",
      thenIfDealt: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
    },
    { type: "gainHealth", controller: "friendly", amount: 1 },
  ],
};
const zero: AcActionCard = {
  ...damage,
  id: "absorb-zero",
  name: "Zero",
  effects: [{ type: "dealDamage", target, amount: 0, damageType: "non-clash" }],
};
const negate: AcActionCard = {
  ...resource,
  id: "absorb-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...negate,
  id: "absorb-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target }],
};
function game(opposingTorque = false) {
  return Spec.fromFixture({
    turnNumber: 2,
    definitions: [hero, body, resource, damage, zero, negate, bounce],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [body],
      hand: [energy, energy, damage, damage, zero, resource],
      resource: [resource, resource, resource, resource],
    },
    playerTwo: {
      contender: hero,
      health: 20,
      clash: [{ card: opposingTorque ? torque : body, ready: false }],
      hand: [negate, bounce],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, player: "player-one" | "player-two", option: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice || choice.kind !== "modal") throw new Error("Expected prevention choice");
  g.run({ type: "resolveChoice", playerId: player, choiceId: choice.id, optionId: option });
}
it.each(["friendly", "opponent"] as const)(
  "Energy Absorption prevents damage and grants +3/+3 to a %s target",
  (side) => {
    const g = game();
    const card = (side === "friendly" ? g.playerOne : g.playerTwo).at(body, "clash");
    g.playerOne.playAndResolve(energy, card);
    g.playerOne.playAndResolve(damage, card);
    expect(g.atk(card)).toBe(5);
    expect(g.dfn(card)).toBe(13);
    expect(card.phaseDamage).toBe(0);
    expect(g.playerOne.health()).toBe(21);
    expect(g.state.nonClashDamageDealtByPlayer["player-one"]).toBe(0);
    expect(
      g.state.moveLog.some((e) => e.public && e.message.includes("prevents 3 non-clash damage")),
    ).toBe(true);
  },
);
it("Absorption persists for repeated events, and both prevention and pumps expire at turn end", () => {
  const g = game();
  const card = g.playerOne.at(body, "clash");
  g.playerOne.playAndResolve(energy, card);
  g.playerOne.playAndResolve(damage, card);
  g.playerOne.playAndResolve(damage, card);
  expect(g.atk(card)).toBe(8);
  expect(g.dfn(card)).toBe(16);
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  expect(g.atk(card)).toBe(2);
  expect(g.dfn(card)).toBe(10);
  expect(card.temporaryMods).toHaveLength(0);
});
it("Zero damage does not grant stats or open a choice", () => {
  const g = game();
  const card = g.playerOne.at(body, "clash");
  g.playerOne.playAndResolve(energy, card);
  g.playerOne.playAndResolve(energy, card);
  g.playerOne.playAndResolve(zero, card);
  expect(g.atk(card)).toBe(2);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([0, 1])("Two Absorptions require one choice and grant only one pump, mode %i", (option) => {
  const g = game();
  const card = g.playerOne.at(body, "clash");
  g.playerOne.playAndResolve(energy, card);
  g.playerOne.playAndResolve(energy, card);
  g.playerOne.playAndResolve(damage, card);
  expect(g.atk(card)).toBe(2);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
  choose(g, "player-one", String(option));
  expect(g.atk(card)).toBe(5);
  expect(g.dfn(card)).toBe(13);
  expect(g.playerOne.health()).toBe(21);
});
it.each([0, 1])(
  "The affected opponent chooses Absorption or Torque prevention, mode %i",
  (option) => {
    const g = game(true);
    const card = g.playerTwo.at(torque, "clash");
    const before = g.atk(card);
    g.playerOne.playAndResolve(energy, card);
    g.playerOne.playAndResolve(damage, card);
    expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
    const state = structuredClone(g.state);
    const choice = g.state.pendingChoices[0];
    g.fail({
      type: "resolveChoice",
      playerId: "player-one",
      choiceId: choice.id,
      optionId: String(option),
    });
    expect(g.state).toEqual(state);
    choose(g, "player-two", String(option));
    expect(g.atk(card)).toBe(before + (option === 0 ? 3 : 0));
    expect(card.phaseDamage).toBe(0);
    expect(g.playerOne.health()).toBe(21);
    expect(g.playerTwo.health()).toBe(20);
  },
);
it("A saved prevention choice keeps original damage ownership and its continuation", () => {
  const g = game(true);
  const card = g.playerTwo.at(torque, "clash");
  g.playerOne.playAndResolve(energy, card);
  g.playerOne.playAndResolve(damage, card);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, "player-two", "0");
  expect(copy.atk(card)).toBe(g.atk(card) + 3);
  expect(copy.playerOne.health()).toBe(21);
  expect(copy.playerTwo.health()).toBe(20);
  expect(g.state.pendingChoices).toHaveLength(1);
});
it("A copied active Absorption continues to prevent damage", () => {
  const g = game();
  const card = g.playerOne.at(body, "clash");
  g.playerOne.playAndResolve(energy, card);
  const copy = Spec.fromState(structuredClone(g.state));
  copy.playerOne.playAndResolve(damage, card);
  expect(copy.atk(card)).toBe(5);
  expect(g.atk(card)).toBe(2);
});
it("A bounced target receives no prevention when the Action resolves", () => {
  const g = game();
  const card = g.playerTwo.at(body, "clash");
  g.playerOne.play(energy, card);
  g.playerTwo.respond(bounce, card);
  settle(g);
  expect(g.zone(card)).toBe("hand");
  expect(card.temporaryMods).toHaveLength(0);
});
it("Negating Energy Absorption grants no prevention", () => {
  const g = game();
  const card = g.playerOne.at(body, "clash");
  g.playerOne.play(energy, card);
  g.playerTwo.respond(negate);
  settle(g);
  g.playerOne.playAndResolve(damage, card);
  expect(card.phaseDamage).toBe(3);
  expect(g.atk(card)).toBe(2);
  expect(g.playerOne.health()).toBe(26);
});
it.each(["missing", "contender", "hand"])(
  "An invalid %s target rejects before payment",
  (invalid) => {
    const g = game();
    const before = structuredClone(g.state);
    g.playerOne.playFail(
      energy,
      invalid === "missing"
        ? undefined
        : invalid === "contender"
          ? g.playerOne.contender()
          : g.playerOne.at(resource, "hand"),
    );
    expect(g.state).toEqual(before);
  },
);
it("Absorption does not prevent actual Clash damage", () => {
  const g = game();
  const card = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(energy, card);
  g.playerOne.attack(body, card);
  for (let n = 0; g.state.clash && n < 20; n++) {
    if (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
    else {
      const c = g.state.clash;
      g.asPlayer(
        c.step === "attackerBuff" || (c.step === "beforeDamage" && !c.attackerPassedBeforeDamage)
          ? "player-one"
          : "player-two",
      ).passRound();
    }
  }
  expect(g.state.clash).toBeNull();
  expect(
    g.state.moveLog.some(
      (e) => e.type === "effect.damage" && e.message.includes("takes 2 clash damage"),
    ),
  ).toBe(true);
  expect(g.atk(card)).toBe(2);
});
it.each(["player-one", "player-two"] as const)(
  "Broadcast prevention choices use APNAP order with active %s",
  (active) => {
    const area: AcActionCard = {
      ...damage,
      id: "absorb-area",
      name: "Area",
      effects: [
        {
          type: "dealDamage",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
          amount: 3,
          damageType: "non-clash",
        },
        { type: "gainHealth", controller: "friendly", amount: 1 },
      ],
    };
    const caster = {
      contender: hero,
      health: 20,
      clash: [body],
      hand: [energy, energy, energy, energy, area],
      resource: Array.from({ length: 8 }, () => resource),
    };
    const other = { contender: hero, health: 20, clash: [body] };
    const g = Spec.fromFixture({
      activePlayer: active,
      turnNumber: 2,
      definitions: [hero, body, resource, area],
      playerOne: active === "player-one" ? caster : other,
      playerTwo: active === "player-two" ? caster : other,
    });
    const player = g.asPlayer(active),
      opposing = g.asPlayer(active === "player-one" ? "player-two" : "player-one");
    const own = player.at(body, "clash"),
      victim = opposing.at(body, "clash");
    for (const card of [own, own, victim, victim]) player.playAndResolve(energy, card);
    player.playAndResolve(area);
    expect(g.state.pendingChoices[0]?.playerId).toBe(active);
    choose(g, active, "0");
    expect(g.atk(own)).toBe(2);
    choose(g, active === "player-one" ? "player-two" : "player-one", "1");
    expect(g.atk(own)).toBe(5);
    expect(g.atk(victim)).toBe(5);
    expect(player.health()).toBe(21);
    expect(opposing.health()).toBe(20);
  },
);

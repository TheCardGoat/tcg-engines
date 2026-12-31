import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard, AcEffect } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const bad = getCard("ac-ac6-119");
const hunter = getCard("ac-ac6-120");
const senses = getCard("ac-ac6-121");
const hero: AcContenderCard = {
  id: "shadow-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 2,
  defense: 0,
  abilities: [
    {
      kind: "activated",
      text: "Deal two non-clash damage",
      effects: [
        {
          type: "dealDamage",
          target: { type: "contender", controller: "opponent" },
          amount: 2,
          damageType: "non-clash",
        },
      ],
    },
  ],
};
const victim: AcContenderCard = { ...hero, id: "shadow-victim", attack: 0, abilities: [] };
const body: AcClashCard = {
  id: "shadow-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
};
const other: AcClashCard = { ...body, id: "shadow-other", name: "Other" };
const selected = {
  type: "card",
  zones: ["clash", "resource", "accessory", "contender"],
  chosen: true,
} as const;
function action(id: string, effects: readonly AcEffect[]): AcActionCard {
  return {
    id,
    name: id,
    cardType: "action",
    subtype: "basic",
    colors: ["blue"],
    cost: { total: 0 },
    effects,
  };
}
const mark = action("shadow-mark", [
  { type: "addCounters", target: selected, counter: "bounty", amount: 1 },
]);
const remove = action("shadow-remove", [
  { type: "removeCounters", target: selected, counter: "bounty", amount: 1 },
]);
const send = action("shadow-send", [{ type: "sendToOblivion", target: selected }]);
const steal = action("shadow-steal", [{ type: "takeControl", target: selected }]);
function settle(g: Spec) {
  for (let i = 0; i < 32 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("No choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(g);
}
function payoff(card = hunter) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, victim, body, other, mark, remove, send, steal],
    playerOne: {
      contender: hero,
      clash: [card],
      hand: [mark, mark, mark, mark, remove, send, steal],
      deck: [mark, mark],
    },
    playerTwo: { contender: victim, clash: [body, other], resource: [body], deck: [mark, mark] },
  });
}
for (const [counterPlace, bonus] of [
  ["none", 0],
  ["opponent", 1],
  ["friendly", 0],
  ["resource", 0],
  ["contender", 0],
] as const)
  it(`Cyber Hunter's attack bonus with ${counterPlace} Bounty Counters`, () => {
    const g = payoff();
    const card = g.playerOne.at(hunter, "clash");
    if (counterPlace !== "none") {
      const target =
        counterPlace === "opponent"
          ? g.playerTwo.at(body, "clash")
          : counterPlace === "friendly"
            ? card
            : counterPlace === "resource"
              ? g.playerTwo.at(body, "resource")
              : g.playerTwo.contender();
      g.playerOne.play(mark, target);
      settle(g);
    }
    g.playerOne.attack(card, g.playerTwo.contender());
    expect(g.playerOne.atk(card)).toBe(2 + bonus);
    expect(g.playerOne.dfn(card)).toBe(1);
  });
it("Cyber Hunter gets only one attack bonus even with several opposing Bounty Counters", () => {
  const g = payoff();
  for (let i = 0; i < 3; i++) {
    g.playerOne.play(mark, g.playerTwo.at(body, "clash"));
    settle(g);
  }
  const card = g.playerOne.at(hunter, "clash");
  g.playerOne.attack(card, g.playerTwo.contender());
  expect(g.playerOne.atk(card)).toBe(3);
});
it("Cyber Hunter does not gain an attack bonus merely by receiving a Bounty Counter", () => {
  const g = payoff();
  g.playerOne.play(mark, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.playerOne.atk(hunter)).toBe(2);
});
for (const counters of [0, 1, 2, 3, 4])
  it(`Enhanced Senses sums ${counters} counters on one opposing Clash with a maximum of three`, () => {
    const g = payoff(senses);
    for (let i = 0; i < counters; i++) {
      g.playerOne.play(mark, g.playerTwo.at(body, "clash"));
      settle(g);
    }
    expect(g.playerOne.atk(senses)).toBe(1 + Math.min(counters, 3));
    expect(g.playerOne.dfn(senses)).toBe(2);
  });
it("Enhanced Senses sums counters across several cards and updates when counters are removed", () => {
  const g = payoff(senses);
  const a = g.playerTwo.at(body, "clash");
  const b = g.playerTwo.at(other, "clash");
  g.playerOne.play(mark, a);
  settle(g);
  g.playerOne.play(mark, a);
  settle(g);
  g.playerOne.play(mark, b);
  settle(g);
  expect(g.playerOne.atk(senses)).toBe(4);
  g.playerOne.play(remove, a);
  settle(g);
  expect(g.playerOne.atk(senses)).toBe(3);
});
it("Enhanced Senses ignores friendly, Resource-zone, and Contender counters", () => {
  const g = payoff(senses);
  for (const target of [
    g.playerOne.at(senses, "clash"),
    g.playerTwo.at(body, "resource"),
    g.playerTwo.contender(),
  ]) {
    g.playerOne.play(mark, target);
    settle(g);
  }
  expect(g.playerOne.atk(senses)).toBe(1);
});
it("Enhanced Senses reassesses control and cards leaving play", () => {
  const g = payoff(senses);
  const a = g.playerTwo.at(body, "clash");
  g.playerOne.play(mark, a);
  settle(g);
  g.playerOne.play(mark, a);
  settle(g);
  expect(g.playerOne.atk(senses)).toBe(3);
  g.playerOne.play(steal, a);
  settle(g);
  expect(g.playerOne.atk(senses)).toBe(1);
  const b = g.playerTwo.at(other, "clash");
  g.playerOne.play(mark, b);
  settle(g);
  expect(g.playerOne.atk(senses)).toBe(2);
  g.playerOne.play(send, b);
  settle(g);
  expect(g.playerOne.atk(senses)).toBe(1);
});
function entry(ally = senses, resources = 4, targetHero = victim, setCard = bad) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, targetHero, body, mark, ally],
    playerOne: {
      contender: hero,
      health: 20,
      hand: [ally],
      resource: Array.from({ length: resources }, () => mark),
      accessory: [{ card: setCard, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: { contender: targetHero },
  });
}
function hit(g: Spec, damage: "clash" | "non-clash") {
  if (damage === "clash") {
    g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    g.clashToDamage();
    settle(g);
  } else {
    g.playerOne.activate(g.playerOne.contender(), 0);
    settle(g);
  }
}
for (const damage of ["clash", "non-clash"] as const)
  it(`Bad Company offers its paid entry once after Contender ${damage} damage, with a separate optional hand deployment`, () => {
    const g = entry();
    hit(g, damage);
    expect(g.playerTwo.health()).toBe(28);
    expect(g.state.pendingChoices).toHaveLength(1);
    answer(g, "yes");
    expect(g.playerOne.at(bad, "clash").faceDown).toBe(false);
    expect(g.state.pendingChoices).toHaveLength(1);
    expect(g.playerOne.at(senses, "hand").zone).toBe("hand");
    const spent = Object.values(g.state.cards).filter((c) => c.zone === "resource" && !c.ready);
    expect(spent).toHaveLength(4);
    answer(g, "no");
    expect(g.playerOne.at(senses, "hand").zone).toBe("hand");
    expect(g.state.pendingChoices).toHaveLength(0);
  });
it("Bad Company can decline its first payment without deploying either card or spending resources", () => {
  const g = entry();
  hit(g, "non-clash");
  answer(g, "no");
  expect(g.playerOne.at(bad, "accessory").faceDown).toBe(true);
  expect(g.playerOne.at(senses, "hand").zone).toBe("hand");
  expect(Object.values(g.state.cards).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    4,
  );
});
it("Bad Company can accept its second deployment through a saved choice without paying its cost", () => {
  const g = entry();
  hit(g, "non-clash");
  answer(g, "yes");
  const saved = Spec.fromState(structuredClone(g.state));
  answer(saved, "yes");
  expect(saved.playerOne.at(senses, "clash").ready).toBe(true);
  expect(saved.state.clashEnteredThisTurn["player-one"]).toBe(2);
  expect(saved.state.pendingChoices).toHaveLength(0);
});
it("Bad Company cannot enter without four blue resources", () => {
  const g = entry(senses, 3);
  hit(g, "non-clash");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(bad, "accessory").faceDown).toBe(true);
  expect(g.playerOne.at(senses, "hand").zone).toBe("hand");
});
for (const ally of [bad, body])
  it(`Bad Company's hand option excludes ${ally.name}`, () => {
    const g = entry(ally);
    hit(g, "non-clash");
    answer(g, "yes");
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.at(ally, "hand").zone).toBe("hand");
  });
it("fully absorbed Contender damage does not offer Bad Company's entry", () => {
  const armored = { ...victim, id: "shadow-armored", defense: 2 };
  const g = entry(senses, 4, armored);
  hit(g, "non-clash");
  expect(g.playerTwo.health()).toBe(30);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Cyber Hunter does not use its paid entry after non-clash Contender damage", () => {
  const g = entry(senses, 4, victim, hunter);
  hit(g, "non-clash");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(hunter, "accessory").faceDown).toBe(true);
});
it("Cyber Hunter's bonus ends with its clash and does not stack across attacks in one turn", () => {
  const ready = action("shadow-ready", [{ type: "ready", target: selected }]);
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, victim, body, mark, ready],
    playerOne: { contender: hero, clash: [hunter], hand: [mark, ready] },
    playerTwo: { contender: victim, clash: [body] },
  });
  const card = g.playerOne.at(hunter, "clash");
  g.playerOne.play(mark, g.playerTwo.at(body, "clash"));
  settle(g);
  g.playerOne.attack(card, g.playerTwo.contender());
  expect(g.playerOne.atk(card)).toBe(3);
  g.clashToDamage();
  settle(g);
  expect(g.playerOne.atk(card)).toBe(2);
  g.playerOne.play(ready, card);
  settle(g);
  g.playerOne.attack(card, g.playerTwo.contender());
  expect(g.playerOne.atk(card)).toBe(3);
});
it("a Clash card's non-clash damage does not enable Bad Company's Contender entry", () => {
  const dealer: AcClashCard = {
    ...body,
    id: "shadow-clash-dealer",
    abilities: [
      {
        kind: "activated",
        text: "Deal two",
        effects: [
          {
            type: "dealDamage",
            target: { type: "contender", controller: "opponent" },
            amount: 2,
            damageType: "non-clash",
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, victim, dealer, mark],
    playerOne: {
      contender: hero,
      clash: [dealer],
      resource: [mark, mark, mark, mark],
      accessory: [{ card: bad, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: { contender: victim },
  });
  g.playerOne.activate(dealer);
  settle(g);
  expect(g.playerTwo.health()).toBe(28);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(bad, "accessory").faceDown).toBe(true);
});
it("a Contender dealing damage to its own Contender does not enable Bad Company", () => {
  const own: AcContenderCard = {
    ...hero,
    id: "shadow-self-damage",
    abilities: [
      {
        kind: "activated",
        text: "Deal two to self",
        effects: [
          {
            type: "dealDamage",
            target: { type: "contender", controller: "friendly" },
            amount: 2,
            damageType: "non-clash",
          },
        ],
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [own, victim, mark],
    playerOne: {
      contender: own,
      resource: [mark, mark, mark, mark],
      accessory: [{ card: bad, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: { contender: victim },
  });
  g.playerOne.activate(g.playerOne.contender());
  settle(g);
  expect(g.playerOne.health()).toBe(28);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("an opposing Contender dealing damage does not enable the owner's set Bad Company", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 3,
    definitions: [hero, victim, mark],
    playerOne: {
      contender: victim,
      resource: [mark, mark, mark, mark],
      accessory: [{ card: bad, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: { contender: hero },
  });
  g.playerTwo.activate(g.playerTwo.contender());
  settle(g);
  expect(g.playerOne.health()).toBe(28);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(bad, "accessory").faceDown).toBe(true);
});
for (const cost of [3, 4])
  it(`Bad Company's second deployment respects a Shadowblade initial cost of ${cost}`, () => {
    const ally: AcClashCard = {
      ...body,
      id: `shadow-cost-${cost}`,
      name: "Shadowblade, Cost Boundary",
      cost: { total: cost },
      abilities: [
        {
          kind: "triggered",
          text: "Enter gain one",
          trigger: { event: "enterPlay" },
          effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
        },
      ],
    };
    const g = entry(ally);
    hit(g, "non-clash");
    answer(g, "yes");
    if (cost === 3) {
      expect(g.state.pendingChoices).toHaveLength(1);
      answer(g, "yes");
      expect(g.playerOne.at(ally, "clash").ready).toBe(true);
      expect(g.playerOne.health()).toBe(21);
    } else {
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.playerOne.at(ally, "hand").zone).toBe("hand");
    }
  });

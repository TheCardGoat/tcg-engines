import { blue } from "./nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const punishment = getCard("ac-ac2-046");
const body: AcClashCard = {
  id: "buff-window-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
};
const other: AcClashCard = { ...body, id: "buff-window-other", name: "Other" };
const resource: AcActionCard = {
  id: "buff-window-resource",
  name: "Resource",
  cardType: "action",
  colors: ["green"],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
};
const buff: AcActionCard = {
  ...resource,
  id: "buff-window-buff",
  name: "Buff",
  subtype: "clash-buff",
  cost: { total: 1 },
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        controller: "friendly",
        zones: ["clash"],
        chosen: true,
      },
      attack: 2,
      defense: 2,
      duration: "endOfTurn",
    },
  ],
};
const negate: AcActionCard = {
  ...resource,
  id: "buff-window-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...negate,
  id: "buff-window-bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const optional: AcActionCard = {
  ...buff,
  id: "buff-window-optional",
  name: "Optional Buff",
  effects: [
    ...buff.effects,
    {
      type: "optional",
      prompt: "Draw?",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
function setup(card = buff) {
  const game = Spec.fromFixture({
    definitions: [body, other, resource, buff, optional, negate, bounce],
    playerOne: {
      clash: [body, other],
      hand: [card, negate, punishment],
      resource: [resource, resource],
      deck: [resource, resource],
    },
    playerTwo: {
      clash: [other],
      hand: [buff, negate, bounce, punishment],
      resource: [resource, resource],
      deck: [resource, resource],
    },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  return game;
}
function settle(game: Spec) {
  for (let n = 0; n < 30 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function answer(game: Spec, optionId: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(game);
}
it("an attacker buff enters Standby and opens Counter - Play without applying its effect", () => {
  const game = setup();
  game.playerOne.play(buff, game.playerOne.at(body, "clash"));
  expect(game.playerOne.at(buff, "standby").zone).toBe("standby");
  expect(game.playerOne.atk(body)).toBe(2);
  expect(game.state.clash?.step).toBe("attackerBuff");
  expect(game.state.responseWindow).toEqual({ openFor: "player-two", kind: "counter-play" });
  expect(game.playerTwo.playFail(buff, game.playerTwo.at(other, "clash"))).toBeTruthy();
  settle(game);
  expect(game.playerOne.atk(body)).toBe(4);
  expect(game.playerOne.at(buff, "oblivion").zone).toBe("oblivion");
  expect(game.state.clash?.step).toBe("defenderBuff");
});
it("a defender buff opens Counter - Play for the attacker and advances to C6 after resolution", () => {
  const game = setup();
  game.playerOne.passRound();
  game.playerTwo.play(buff, game.playerTwo.at(other, "clash"));
  expect(game.state.clash?.step).toBe("defenderBuff");
  expect(game.state.responseWindow?.openFor).toBe("player-one");
  expect(game.playerTwo.atk(other)).toBe(2);
  settle(game);
  expect(game.playerTwo.atk(other)).toBe(4);
  expect(game.state.clash?.step).toBe("beforeDamage");
});
it("negating a buff cancels its effects but consumes its play and target allowance", () => {
  const game = setup();
  game.playerOne.play(buff, game.playerOne.at(other, "clash"));
  game.playerTwo.respond(negate);
  settle(game);
  expect(game.playerOne.atk(other)).toBe(2);
  expect(game.playerOne.at(buff, "oblivion").zone).toBe("oblivion");
  expect(game.state.clash?.step).toBe("defenderBuff");
  expect(game.state.buffedTargetsThisTurn[game.playerOne.at(other, "clash").instanceId]).toBe(true);
  expect(game.state.cardsPlayedThisTurn["player-one"].action).toBe(1);
});
it("a copied buff in Standby keeps its target and current Clash step", () => {
  const original = setup();
  original.playerOne.play(buff, original.playerOne.at(other, "clash"));
  const copy = Spec.fromState(structuredClone(original.state));
  settle(copy);
  expect(copy.playerOne.atk(other)).toBe(4);
  expect(copy.state.clash?.step).toBe("defenderBuff");
  expect(original.playerOne.atk(other)).toBe(2);
  expect(original.state.clash?.step).toBe("attackerBuff");
});
it("a response can make the buff's chosen target illegal before it resolves", () => {
  const game = setup();
  game.playerOne.play(buff, game.playerOne.at(other, "clash"));
  game.playerTwo.respond(bounce, game.playerOne.at(other, "clash"));
  settle(game);
  expect(game.playerOne.hand(other).temporaryMods).toHaveLength(0);
  expect(game.playerOne.at(buff, "oblivion").zone).toBe("oblivion");
  expect(game.state.clash?.step).toBe("defenderBuff");
});
it.each(["yes", "no"])(
  "a buff's %s optional choice finishes before it leaves Standby or C4",
  (choice) => {
    const game = setup(optional);
    game.playerOne.play(optional, game.playerOne.at(body, "clash"));
    settle(game);
    expect(game.playerOne.atk(body)).toBe(4);
    expect(game.playerOne.at(optional, "standby").zone).toBe("standby");
    expect(game.state.clash?.step).toBe("attackerBuff");
    const before = game.playerOne.handCount();
    answer(game, choice);
    expect(game.playerOne.handCount()).toBe(before + (choice === "yes" ? 1 : 0));
    expect(game.playerOne.at(optional, "oblivion").zone).toBe("oblivion");
    expect(game.state.clash?.step).toBe("defenderBuff");
  },
);
it("a copied pending buff choice advances the step exactly once", () => {
  const original = setup(optional);
  original.playerOne.play(optional, original.playerOne.at(body, "clash"));
  settle(original);
  const copy = Spec.fromState(structuredClone(original.state));
  answer(copy, "no");
  expect(copy.state.clash?.step).toBe("defenderBuff");
  expect(original.state.clash?.step).toBe("attackerBuff");
  copy.playerTwo.passRound();
  expect(copy.state.clash?.step).toBe("beforeDamage");
});
it("Punishment responds to an attacking player's buff and affects a nonattacking Clash", () => {
  const game = setup();
  game.playerOne.play(buff, game.playerOne.at(body, "clash"));
  game.playerTwo.respond(punishment, game.playerOne.at(other, "clash"));
  settle(game);
  expect(game.playerOne.atk(other)).toBe(-1);
  expect(game.playerOne.dfn(other)).toBe(5);
  expect(game.playerOne.atk(body)).toBe(4);
  expect(game.state.clash?.step).toBe("defenderBuff");
});
it("Punishment rejects the attacker or a Contender without paying its cost", () => {
  const game = setup();
  game.playerOne.play(buff, game.playerOne.at(body, "clash"));
  const before = structuredClone(game.state);
  for (const target of [game.playerOne.at(body, "clash"), game.playerOne.contender()]) {
    expect(game.playerTwo.respondFail(punishment, target)).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it("Punishment cannot answer a defender's buff during the attacker's turn", () => {
  const game = setup();
  game.playerOne.passRound();
  game.playerTwo.play(buff, game.playerTwo.at(other, "clash"));
  const before = structuredClone(game.state);
  expect(game.playerOne.respondFail(punishment, game.playerTwo.at(other, "clash"))).toContain(
    "condition",
  );
  expect(game.state).toEqual(before);
});
it("Punishment cannot answer a Basic Action or a Counter - Play Quick Action", () => {
  const game = setup();
  game.playerOne.play(buff, game.playerOne.at(body, "clash"));
  game.playerTwo.respond(negate);
  const before = structuredClone(game.state);
  expect(game.playerOne.respondFail(punishment, game.playerTwo.at(other, "clash"))).toContain(
    "condition",
  );
  expect(game.state).toEqual(before);
  const basic = Spec.fromFixture({
    definitions: [body, resource],
    playerOne: { hand: [resource] },
    playerTwo: { hand: [punishment], resource: [resource], clash: [body] },
  });
  basic.playerOne.play(resource);
  expect(basic.playerTwo.respondFail(punishment, basic.playerTwo.at(body, "clash"))).toContain(
    "condition",
  );
});
it("Punishment expires at end of turn and can be negated without changing its target", () => {
  const game = setup();
  game.playerOne.play(buff, game.playerOne.at(body, "clash"));
  game.playerTwo.respond(punishment, game.playerOne.at(other, "clash"));
  game.playerOne.respond(negate);
  settle(game);
  expect(game.playerOne.dfn(other)).toBe(8);
  game.clashToDamage();
  game.playerOne.endTurn();
  expect(game.playerOne.dfn(other)).toBe(8);
});
it("Punishment's reduction expires at end of turn", () => {
  const game = setup();
  game.playerOne.play(buff, game.playerOne.at(body, "clash"));
  game.playerTwo.respond(punishment, game.playerOne.at(other, "clash"));
  settle(game);
  game.clashToDamage();
  game.playerOne.endTurn();
  expect(game.playerOne.atk(other)).toBe(2);
  expect(game.playerOne.dfn(other)).toBe(8);
});
it.each([
  { id: "ac-ac2-028", color: "green" as const },
  { id: "ac-ac2-078", color: "blue" as const },
  { id: "ac-ac1-120", color: "red" as const },
  { id: "ac-ac1-093", color: "blue" as const },
  { id: "ac-ac1-039", color: "green" as const },
  { id: "ac-ac1-066", color: "white" as const },
])(
  "$id does not draw or discard when its compound buff target becomes illegal",
  ({ id, color }) => {
    const card = getCard(id);
    const hero: import("@tcg/alpha-clash-types").AcContenderCard = {
      id: `buff-window-hero-${color}`,
      name: "Haven, Test",
      cardType: "contender",
      colors: [color],
      affiliation: "harbinger",
      symbols: ["alpha", "rogue", "harbinger"],
      health: 30,
      attack: 0,
      defense: 0,
    };
    const game = Spec.fromFixture({
      definitions: [body, other, resource, bounce, negate, hero],
      playerOne: {
        contender: hero,
        clash: [body, other],
        hand: [card],
        resource: [blue, resource],
        deck: [resource, resource, resource],
      },
      playerTwo: { hand: [bounce, resource, negate] },
    });
    game.playerOne.attack(body, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.passRound();
    game.playerOne.play(card, game.playerOne.at(other, "clash"));
    game.playerTwo.respond(bounce, game.playerOne.at(other, "clash"));
    settle(game);
    expect(game.state.pendingChoices).toHaveLength(0);
    expect(game.playerOne.handCount()).toBe(1);
    expect(game.playerTwo.handCount()).toBe(2);
    expect(game.playerOne.hand(other).temporaryMods).toHaveLength(0);
    expect(game.playerOne.at(card, "oblivion").zone).toBe("oblivion");
    expect(game.state.clash?.step).toBe("defenderBuff");
  },
);
it("Clash Buff declarations apply static play-cost reductions before payment", () => {
  const reducer: AcClashCard = {
    ...other,
    id: "buff-window-reducer",
    name: "Reducer",
    abilities: [
      {
        kind: "static",
        text: "Friendly Clash Buffs cost one less.",
        playCostReduction: {
          amount: 1,
          target: {
            type: "card",
            cardTypes: ["action"],
            subtypes: ["clash-buff"],
            controller: "friendly",
          },
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [body, reducer, buff],
    playerOne: { clash: [body, reducer], hand: [buff] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  game.playerOne.play(buff, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.atk(body)).toBe(4);
});
it("a successful buff declaration consumes its one-shot cost reduction", () => {
  const discount: AcActionCard = {
    ...resource,
    id: "buff-window-discount",
    name: "Discount",
    effects: [
      { type: "nextCostReduction", controller: "friendly", amount: 1, cardTypes: ["action"] },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [body, other, discount, buff],
    playerOne: { clash: [body, other], hand: [discount, buff] },
  });
  game.playerOne.play(discount);
  settle(game);
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  game.playerOne.play(buff, game.playerOne.at(body, "clash"));
  expect(game.state.nextReduction["player-one"]).toEqual([]);
  settle(game);
  expect(game.playerOne.atk(body)).toBe(4);
});
it("a static Action play limit blocks a buff before payment", () => {
  const limiter: AcClashCard = {
    ...other,
    id: "buff-window-limiter",
    name: "Limiter",
    abilities: [
      {
        kind: "static",
        text: "Actions cannot be played.",
        playLimit: { amount: 0, cardTypes: ["action"] },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [body, limiter, buff, resource],
    playerOne: { clash: [body, limiter], hand: [buff], resource: [resource] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(buff, game.playerOne.at(body, "clash"))).toContain("play limit");
  expect(game.state).toEqual(before);
});
it("a buff resolving after the attacker leaves cannot retain a modifier for an ended Clash", () => {
  const card = getCard("ac-ac2-078");
  const hero: import("@tcg/alpha-clash-types").AcContenderCard = {
    id: "buff-window-ended-hero",
    name: "Haven, Test",
    cardType: "contender",
    colors: ["blue"],
    health: 30,
    attack: 0,
    defense: 0,
  };
  const game = Spec.fromFixture({
    definitions: [body, other, resource, bounce, hero],
    playerOne: {
      contender: hero,
      clash: [body, other],
      hand: [card],
      resource: [blue],
      deck: [resource, resource],
    },
    playerTwo: { hand: [bounce] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  game.playerOne.play(card, game.playerOne.at(other, "clash"));
  game.playerTwo.respond(bounce, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.state.clash).toBeNull();
  expect(game.playerOne.dfn(other)).toBe(8);
  expect(game.playerOne.at(other, "clash").temporaryMods).toHaveLength(0);
  expect(game.playerOne.handCount()).toBe(3);
  expect(game.playerOne.at(card, "oblivion").zone).toBe("oblivion");
});
const nextBuff: AcActionCard = {
  ...resource,
  id: "buff-window-next",
  name: "Next Buff",
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
      attack: 1,
      defense: 1,
      duration: "endOfNextClashThisTurn",
    },
  ],
};
it("a next-Clash effect created in Primary expires at the end of the first Clash", () => {
  const game = Spec.fromFixture({
    definitions: [body, nextBuff],
    playerOne: { clash: [body], hand: [nextBuff] },
  });
  game.playerOne.play(nextBuff, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.atk(body)).toBe(3);
  game.playerOne.attack(body, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerOne.atk(body)).toBe(2);
  expect(game.playerOne.dfn(body)).toBe(8);
});
it("a next-Clash effect created during a Clash skips the current one, including in copied state", () => {
  const next: AcActionCard = {
    ...nextBuff,
    id: "buff-window-next-clash-buff",
    subtype: "clash-buff",
  };
  const game = Spec.fromFixture({
    definitions: [body, other, next],
    playerOne: { clash: [body, other], hand: [next] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  game.playerOne.play(next, game.playerOne.at(body, "clash"));
  settle(game);
  const copy = Spec.fromState(structuredClone(game.state));
  copy.clashToDamage();
  expect(copy.playerOne.atk(body)).toBe(3);
  copy.playerOne.attack(other, copy.playerTwo.contender());
  copy.clashToDamage();
  expect(copy.playerOne.atk(body)).toBe(2);
  expect(game.playerOne.atk(body)).toBe(3);
});
it("a next-Clash-this-turn effect expires at end of turn when no Clash occurs", () => {
  const game = Spec.fromFixture({
    definitions: [body, nextBuff, resource],
    playerOne: { clash: [body], hand: [nextBuff] },
    playerTwo: { deck: [resource] },
  });
  game.playerOne.play(nextBuff, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.atk(body)).toBe(3);
  game.playerOne.endTurn();
  expect(game.playerOne.atk(body)).toBe(2);
});
it.each([false, true])(
  "Clash Buff payment respects an independently declined colored discount (%s)",
  (decline) => {
    const discounted: AcActionCard = {
      ...buff,
      id: "buff-independent-discount",
      name: "Independent discount",
      cost: { total: 2, pips: { green: 1 } },
      selfCostReduction: {
        optional: true,
        conditionalPips: [
          {
            condition: {
              type: "cardCount",
              target: { type: "card", controller: "friendly", zones: ["clash"] },
              comparison: { operator: "gte", value: 1 },
            },
            pips: { green: 1 },
          },
        ],
      },
    };
    const g = Spec.fromFixture({
      definitions: [discounted, body, resource],
      playerOne: { clash: [body], hand: [discounted], resource: [resource, resource] },
    });
    g.playerOne.attack(body, g.playerTwo.contender());
    g.playerTwo.passRound();
    g.playerTwo.passRound();
    g.run({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(discounted, "hand").instanceId,
      targetId: g.playerOne.at(body, "clash").instanceId,
      declinedConditionalDiscounts: decline ? [0] : [],
    });
    settle(g);
    expect(
      g.playerOne.instances(resource).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(decline ? 0 : 1);
    expect(g.playerOne.atk(body)).toBe(4);
  },
);

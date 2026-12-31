import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcCardDefinition,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const destructive = getCard("ac-ac1-040");
const identity = getCard("ac-ac1-065");
const luck = getCard("ac-ac1-085");
const lefty = getCard("ac-ac1-088");
const blow = getCard("ac-ac1-092");
const power = getCard("ac-ac1-039");
const morale = getCard("ac-ac1-066");
const resource: AcActionCard = {
  id: "counter-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green", "white", "blue", "black"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "counter-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["green"],
  symbols: ["alpha"],
  health: 30,
  attack: 0,
  defense: 0,
};
const clash: AcClashCard = {
  id: "counter-clash",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 3 },
  attack: 2,
  defense: 9,
};
const other: AcClashCard = { ...clash, id: "counter-other", name: "Other" };
const plus: AcActionCard = {
  ...resource,
  id: "counter-plus",
  name: "Plus",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", controller: "friendly", cardTypes: ["clash"], chosen: true },
      attack: 2,
      duration: "endOfTurn",
    },
  ],
};
const minus: AcActionCard = {
  ...plus,
  id: "counter-minus",
  name: "Minus",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", controller: "friendly", cardTypes: ["clash"], chosen: true },
      attack: -2,
      duration: "endOfTurn",
    },
  ],
};
function settle(game: Spec) {
  for (let n = 0; n < 20 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function answer(game: Spec, optionId: string) {
  game.resolveTriggerTargets();
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing draw choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(game);
}
function counter(
  card: AcCardDefinition,
  body: AcClashCard = clash,
  cards: readonly AcActionCard[] = [],
) {
  return Spec.fromFixture({
    definitions: [hero, resource, body, other, ...cards],
    playerOne: { contender: hero, clash: [body, other], hand: cards },
    playerTwo: {
      contender: { ...hero, id: "counter-rival", name: "Rival" },
      hand: card.cardType === "action" ? [card] : [],
      accessory: card.cardType === "accessory" ? [{ card, faceDown: true, setOnTurn: 1 }] : [],
      resource: [resource, resource, resource],
    },
  });
}
it("Destructive Arrival immediately sends an attacker with current attack two", () => {
  const game = counter(destructive);
  game.playerOne.attack(clash, game.playerTwo.contender());
  game.playerTwo.respond(destructive, game.playerOne.at(clash, "clash"));
  settle(game);
  expect(game.playerOne.at(clash, "oblivion")).toBeDefined();
  expect(game.playerTwo.health()).toBe(30);
  expect(game.state.sentToOblivionThisTurn["player-one"]).toBe(1);
  expect(game.state.defeatedThisTurn).toHaveLength(0);
});
it("Destructive Arrival accepts a printed-four attacker reduced to two", () => {
  const body = { ...clash, attack: 4 };
  const game = counter(destructive, body, [minus]);
  game.playerOne.play(minus, game.playerOne.at(body, "clash"));
  settle(game);
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.respond(destructive, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.at(body, "oblivion")).toBeDefined();
});
it("Destructive Arrival rejects a printed-two attacker buffed to four atomically", () => {
  const game = counter(destructive, clash, [plus]);
  game.playerOne.play(plus, game.playerOne.at(clash, "clash"));
  settle(game);
  game.playerOne.attack(clash, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(destructive, game.playerOne.at(clash, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Destructive Arrival rechecks current attack after a response buff", () => {
  const quick: AcActionCard = {
    ...plus,
    id: "counter-quick",
    name: "Quick Buff",
    subtype: "quick",
    counterTags: ["counter-play"],
  };
  const game = counter(destructive, clash, [quick]);
  game.playerOne.attack(clash, game.playerTwo.contender());
  game.playerTwo.respond(destructive, game.playerOne.at(clash, "clash"));
  game.playerOne.respond(quick, game.playerOne.at(clash, "clash"));
  settle(game);
  expect(game.playerOne.at(clash, "clash")).toBeDefined();
  expect(game.playerOne.atk(clash)).toBe(4);
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(26);
});
it("Destructive Arrival also accepts a negative current attack", () => {
  const game = counter(destructive, { ...clash, attack: -1 });
  game.playerOne.attack(clash, game.playerTwo.contender());
  game.playerTwo.respond(destructive, game.playerOne.at(clash, "clash"));
  settle(game);
  expect(game.playerOne.at(clash, "oblivion")).toBeDefined();
});
it.each([destructive, identity, luck, blow])("$name rejects a non-attacking Clash", (card) => {
  const game = counter(card);
  game.playerOne.attack(clash, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(card, game.playerOne.at(other, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it.each([
  [luck, -3, -3],
  [blow, -2, -1],
] as const)("%s applies its printed reduction through end of turn", (card, a, d) => {
  const body = { ...clash, attack: 5 };
  const game = counter(card, body);
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.respond(card, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.atk(body)).toBe(5 + a);
  expect(game.playerOne.dfn(body)).toBe(9 + d);
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(30 - (5 + a));
  expect(game.playerOne.atk(body)).toBe(5 + a);
  game.playerOne.endTurn();
  expect(game.playerOne.atk(body)).toBe(5);
  expect(game.playerOne.dfn(body)).toBe(9);
});
it.each(["yes", "no"])(
  "Is This Who You Are reduces a cost-three attacker and chooses draw %s",
  (option) => {
    const game = counter(identity, { ...clash, attack: 5 });
    game.playerOne.attack(clash, game.playerTwo.contender());
    game.playerTwo.respond(identity, game.playerOne.at(clash, "clash"));
    settle(game);
    expect(game.playerOne.atk(clash)).toBe(1);
    expect(game.playerOne.dfn(clash)).toBe(9);
    const hand = game.playerTwo.handCount();
    answer(game, option);
    expect(game.playerTwo.handCount()).toBe(hand + (option === "yes" ? 1 : 0));
    game.clashToDamage();
    expect(game.playerTwo.health()).toBe(29);
  },
);
it("Is This Who You Are rejects a cost-two attacker despite current attack", () => {
  const game = counter(identity, { ...clash, cost: { total: 2 }, attack: 10 });
  game.playerOne.attack(clash, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(identity, game.playerOne.at(clash, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Lefty puts a Streak Counter on a chosen friendly Clash", () => {
  const game = Spec.fromFixture({
    definitions: [hero, resource, clash, other],
    playerOne: { contender: hero, hand: [lefty], clash: [clash, other], resource: [resource] },
  });
  game.playerOne.play(lefty, game.playerOne.at(clash, "clash"));
  settle(game);
  expect(game.playerOne.at(clash, "clash").counters.streak).toBe(1);
  expect(game.playerOne.at(other, "clash").counters.streak ?? 0).toBe(0);
  expect(game.playerOne.at(lefty, "oblivion")).toBeDefined();
});
it("Lefty rejects opposing Clash and friendly Contender targets", () => {
  const game = Spec.fromFixture({
    definitions: [hero, resource, clash, other],
    playerOne: { contender: hero, hand: [lefty], resource: [resource] },
    playerTwo: { clash: [clash] },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(lefty, game.playerTwo.at(clash, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
  expect(game.playerOne.playFail(lefty, game.playerOne.contender())).toBeTruthy();
  expect(game.state).toEqual(before);
});
function buff(card: AcCardDefinition, contender: AcContenderCard) {
  const game = Spec.fromFixture({
    definitions: [contender, resource, clash, other],
    playerOne: { contender, hand: [card], clash: [clash] },
    playerTwo: { clash: [other] },
  });
  game.playerOne.attack(clash, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  return game;
}
it.each([
  [power, "green", "alpha"],
  [morale, "white", "rogue"],
] as const)("%s checks its Contender and offers the draw", (card, color, symbol) => {
  const game = buff(card, { ...hero, colors: [color], symbols: [symbol] });
  game.playerOne.playAndResolve(card, game.playerOne.at(clash, "clash"));
  expect(game.playerOne.atk(clash)).toBe(4);
  expect(game.playerOne.dfn(clash)).toBe(11);
  const copied = Spec.fromState(structuredClone(game.state));
  answer(copied, "yes");
  expect(copied.playerOne.handCount()).toBe(1);
  answer(game, "no");
  expect(game.playerOne.handCount()).toBe(0);
  game.clashToDamage();
  game.playerOne.endTurn();
  expect(game.playerOne.atk(clash)).toBe(2);
});
it.each([
  [power, "green", "alpha"],
  [morale, "white", "rogue"],
] as const)("%s rejects wrong color or symbol and opposing targets", (card, color, symbol) => {
  for (const contender of [
    { ...hero, colors: [color], symbols: [] },
    { ...hero, colors: ["black"] as const, symbols: [symbol] },
  ]) {
    const game = buff(card, contender);
    const before = structuredClone(game.state);
    expect(game.playerOne.playFail(card, game.playerOne.at(clash, "clash"))).toBeTruthy();
    expect(game.state).toEqual(before);
  }
  const game = buff(card, { ...hero, colors: [color], symbols: [symbol] });
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(card, game.playerTwo.at(other, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});

const specter = getCard("ac-ac2-012");
it.each([
  { attack: 4, modifier: minus, valid: true },
  { attack: 2, modifier: plus, valid: false },
  { attack: -1, modifier: undefined, valid: true },
])(
  "Death checks current attack $attack with modifier $modifier.name",
  ({ attack, modifier, valid }) => {
    const body = { ...clash, attack };
    const game = Spec.fromFixture({
      definitions: [hero, resource, body, plus, minus],
      playerOne: {
        contender: hero,
        clash: [body],
        hand: [specter, ...(modifier ? [modifier] : [])],
        resource: [resource, resource, resource, resource, resource, resource],
      },
    });
    if (modifier) {
      game.playerOne.play(modifier, game.playerOne.at(body, "clash"));
      settle(game);
    }
    if (!valid) {
      game.playerOne.play(specter);
      settle(game);
      const choice = game.state.pendingChoices[0];
      if (choice?.kind === "target") {
        expect(choice.candidates).not.toContain(game.playerOne.at(body, "clash").instanceId);
        const before = structuredClone(game.state);
        expect(
          game.fail({
            type: "resolveChoice",
            playerId: choice.playerId,
            choiceId: choice.id,
            optionId: game.playerOne.at(body, "clash").instanceId,
          }),
        ).toBeTruthy();
        expect(game.state).toEqual(before);
        answer(game, "no");
      }
      expect(game.playerOne.zone(body)).toBe("clash");
      return;
    }
    game.playerOne.play(specter, game.playerOne.at(body, "clash"));
    settle(game);
    answer(game, "yes");
    expect(game.playerOne.at(body, "oblivion")).toBeDefined();
  },
);
const assassin = getCard("ac-ac4-068");
it.each([
  { attack: 3, modifier: plus, valid: true },
  { attack: 5, modifier: minus, valid: false },
])(
  "Clarity checks current attack $attack with modifier $modifier.name",
  ({ attack, modifier, valid }) => {
    const body = { ...clash, attack };
    const game = Spec.fromFixture({
      definitions: [hero, resource, body, plus, minus],
      playerOne: {
        contender: hero,
        clash: [{ card: body, ready: false }],
        hand: [assassin, modifier],
        resource: [resource, resource, resource, resource, resource, resource],
      },
    });
    game.playerOne.play(modifier, game.playerOne.at(body, "clash"));
    settle(game);
    game.playerOne.play(assassin, game.playerOne.at(body, "clash"));
    settle(game);
    if (valid) answer(game, "yes");
    else expect(game.state.pendingChoices).toHaveLength(0);
    expect(game.playerOne.at(body, valid ? "oblivion" : "clash")).toBeDefined();
    expect(game.playerOne.at(assassin, "clash").ready).toBe(!valid);
  },
);

import { black } from "../nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const depths = getCard("ac-ac2-021"),
  infestation = getCard("ac-ac2-028"),
  age = getCard("ac-ac2-041");
const hero: AcContenderCard = {
  id: "depths-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["green"],
  affiliation: "harbinger",
  health: 30,
  attack: 1,
  defense: 0,
};
const body: AcClashCard = {
  id: "depths-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 4,
  defense: 3,
};
const large: AcClashCard = { ...body, id: "depths-large", name: "Large", defense: 6 };
const alpha: AcClashCard = {
  ...body,
  id: "depths-alpha",
  name: "Alpha",
  affiliation: "alpha",
  defense: 2,
};
const hunter: AcClashCard = {
  ...large,
  id: "depths-hunter",
  name: "Hunter",
  affiliation: "alpha-hunter",
  keywords: ["safeguard"],
};
const resource: AcActionCard = {
  id: "depths-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const grow: AcActionCard = {
  ...resource,
  id: "depths-grow",
  name: "Grow",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      attack: 0,
      defense: 1,
      duration: "endOfTurn",
    },
  ],
};
const shrink: AcActionCard = {
  ...resource,
  id: "depths-shrink",
  name: "Shrink",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      attack: 0,
      defense: -3,
      duration: "endOfTurn",
    },
  ],
};
const damage: AcActionCard = {
  ...shrink,
  id: "depths-damage",
  name: "Damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 3,
      damageType: "non-clash",
    },
  ],
};
function setup(card = depths, contender = hero, hand = [resource, grow]) {
  return Spec.fromFixture({
    definitions: [contender, body, large, alpha, hunter, resource, grow, shrink, damage],
    playerOne: {
      contender,
      clash: [body, large, alpha],
      hand: [card, shrink, damage],
      resource: [black, black, resource, resource, resource, resource],
      deck: [resource],
    },
    playerTwo: { contender: hero, clash: [body, large, alpha, hunter], hand, deck: [resource] },
  });
}
function settle(game: Spec) {
  for (let n = 0; n < 20 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
it.each(["friendly", "opposing"])(
  "To the Depths sends a %s defense-three Clash without defeating it",
  (side) => {
    const game = setup();
    const player = side === "friendly" ? game.playerOne : game.playerTwo;
    game.playerOne.play(depths, player.at(body, "clash"));
    settle(game);
    expect(player.at(body, "oblivion").zone).toBe("oblivion");
    expect(game.state.defeatedThisTurn).toHaveLength(0);
  },
);
it("To the Depths rejects defense above three and Contenders atomically", () => {
  const game = setup();
  const before = structuredClone(game.state);
  for (const target of [game.playerTwo.at(large, "clash"), game.playerTwo.contender()]) {
    expect(game.playerOne.playFail(depths, target)).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it.each([shrink, damage])("To the Depths reads current defense after $name", (effect) => {
  const game = setup();
  game.playerOne.play(effect, game.playerTwo.at(large, "clash"));
  settle(game);
  expect(game.playerTwo.dfn(large)).toBe(3);
  game.playerOne.play(depths, game.playerTwo.at(large, "clash"));
  settle(game);
  expect(game.playerTwo.at(large, "oblivion").zone).toBe("oblivion");
});
it("To the Depths rechecks defense after a response raises it", () => {
  const game = setup();
  game.playerOne.play(depths, game.playerTwo.at(body, "clash"));
  game.playerTwo.respond(grow, game.playerTwo.at(body, "clash"));
  settle(game);
  expect(game.playerTwo.dfn(body)).toBe(4);
  expect(game.playerOne.at(depths, "oblivion").zone).toBe("oblivion");
});
it("To the Depths retains its target restriction in a copied Standby", () => {
  const original = setup();
  original.playerOne.play(depths, original.playerTwo.at(body, "clash"));
  const copy = Spec.fromState(structuredClone(original.state));
  settle(copy);
  expect(copy.playerTwo.at(body, "oblivion").zone).toBe("oblivion");
  expect(original.playerTwo.at(body, "clash").zone).toBe("clash");
});
it("Age affects both players, excludes Alpha, and includes Alpha Hunters with Safeguard", () => {
  const game = setup(age);
  game.playerOne.play(age);
  settle(game);
  for (const player of [game.playerOne, game.playerTwo]) {
    expect(player.atk(large)).toBe(2);
    expect(player.dfn(large)).toBe(4);
    expect(player.dfn(alpha)).toBe(2);
    expect(player.atk(alpha)).toBe(4);
    expect(player.atk(body)).toBe(2);
    expect(player.dfn(body)).toBe(1);
    expect(player.atk(player.contender())).toBe(1);
  }
  expect(game.playerTwo.atk(hunter)).toBe(2);
  expect(game.playerTwo.dfn(hunter)).toBe(4);
});
it("Age defeats non-Alpha cards with two defense and its modifiers expire", () => {
  const fragile: AcClashCard = { ...body, defense: 2 };
  const game = Spec.fromFixture({
    definitions: [fragile, alpha, large, resource],
    playerOne: {
      hand: [age],
      clash: [fragile, alpha, large],
      resource: Array.from({ length: 5 }, () => resource),
      deck: [resource],
    },
    playerTwo: { deck: [resource] },
  });
  game.playerOne.play(age);
  settle(game);
  expect(game.playerOne.at(fragile, "oblivion").zone).toBe("oblivion");
  expect(game.playerOne.dfn(alpha)).toBe(2);
  game.playerOne.endTurn();
  expect(game.playerOne.dfn(large)).toBe(6);
  expect(game.playerOne.atk(large)).toBe(4);
});
function buff(contender = hero, hand = [resource, grow]) {
  const game = setup(infestation, contender, hand);
  game.playerOne.attack(large, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  return game;
}
it.each(["contender", "clash"])(
  "Infestation buffs a friendly %s before the opponent chooses a discard",
  (kind) => {
    const game = buff();
    const target =
      kind === "contender" ? game.playerOne.contender() : game.playerOne.at(large, "clash");
    const before = game.playerOne.atk(target);
    game.playerOne.playAndResolve(infestation, target);
    expect(game.playerOne.atk(target)).toBe(before + 3);
    const choice = game.state.pendingChoices[0];
    expect(choice.playerId).toBe("player-two");
    expect(choice.kind).toBe("target");
    const selected = game.playerTwo.hand(grow).instanceId;
    const snapshot = structuredClone(game.state);
    expect(
      game.fail({
        type: "resolveChoice",
        playerId: "player-one",
        choiceId: choice.id,
        optionId: selected,
      }),
    ).toBeTruthy();
    expect(game.state).toEqual(snapshot);
    expect(
      game.fail({
        type: "resolveChoice",
        playerId: "player-two",
        choiceId: choice.id,
        optionId: target.instanceId,
      }),
    ).toBeTruthy();
    expect(game.state).toEqual(snapshot);
    game.run({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: choice.id,
      optionId: selected,
    });
    settle(game);
    expect(game.playerTwo.at(grow, "oblivion").zone).toBe("oblivion");
    expect(game.playerTwo.hand(resource).zone).toBe("hand");
  },
);
it.each([
  { ...hero, colors: ["blue"] as const },
  { ...hero, affiliation: "alpha" as const },
])("Infestation rejects a Contender without the required color and affiliation", (contender) => {
  const game = buff(contender);
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(infestation, game.playerOne.at(large, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Infestation rejects opposing targets", () => {
  const game = buff();
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(infestation, game.playerTwo.at(large, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it.each([{ hand: [] }, { hand: [resource] }])(
  "Infestation resolves with zero or one opposing hand card",
  ({ hand }) => {
    const game = buff(hero, hand);
    game.playerOne.playAndResolve(infestation, game.playerOne.at(large, "clash"));
    settle(game);
    expect(game.playerOne.atk(large)).toBe(7);
    expect(game.playerTwo.handCount()).toBe(0);
    expect(game.state.pendingChoices).toHaveLength(0);
  },
);
it("a copied forced discard preserves Infestation's buff and completes once", () => {
  const original = buff();
  original.playerOne.playAndResolve(infestation, original.playerOne.at(large, "clash"));
  const copy = Spec.fromState(structuredClone(original.state));
  const choice = copy.state.pendingChoices[0];
  copy.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: copy.playerTwo.hand(resource).instanceId,
  });
  settle(copy);
  expect(copy.playerOne.atk(large)).toBe(7);
  expect(copy.playerTwo.handCount()).toBe(1);
  expect(original.playerTwo.handCount()).toBe(2);
  copy.clashToDamage();
  copy.playerOne.endTurn();
  expect(copy.playerOne.atk(large)).toBe(4);
});

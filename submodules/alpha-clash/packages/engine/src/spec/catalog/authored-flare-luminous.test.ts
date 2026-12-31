import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcAccessoryCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const flare = getCard("ac-ac3-117");
const hero: AcContenderCard = {
  id: "luminous-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "luminous-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 0,
  defense: 8,
};
const safe: AcClashCard = { ...body, id: "luminous-safe", name: "Safe", keywords: ["safeguard"] };
const resource: AcActionCard = {
  id: "luminous-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const blue: AcActionCard = { ...resource, id: "luminous-blue", name: "Blue", colors: ["blue"] };
const create: AcActionCard = {
  ...resource,
  id: "luminous-create",
  name: "Create",
  effects: [
    {
      type: "createTokens",
      token: { name: "Nova", cardType: "accessory", colors: ["red"] },
      amount: 2,
    },
  ],
};
const nonNova: AcActionCard = {
  ...create,
  id: "luminous-other",
  name: "Create Other",
  effects: [
    {
      type: "createTokens",
      token: { name: "Other Relic", cardType: "accessory", colors: ["red"] },
      amount: 1,
    },
  ],
};
const fake: AcAccessoryCard = {
  id: "luminous-fake",
  name: "Nova",
  cardType: "accessory",
  subtype: "relic",
  colors: ["red"],
  cost: { total: 0 },
};
function setup(red = true) {
  return Spec.fromFixture({
    definitions: [hero, body, safe, resource, blue, create, nonNova, fake],
    playerOne: {
      contender: hero,
      clash: [flare, body],
      hand: [create, nonNova],
      accessory: [fake],
      resource: [red ? resource : blue, red ? resource : blue],
      deck: [resource, resource],
    },
    playerTwo: { contender: hero, clash: [body, safe], hand: [create], deck: [resource, resource] },
  });
}
function tokens(game: Spec, playerId = game.playerOne.playerId) {
  return Object.values(game.state.cards).filter(
    (c) =>
      c.controller === playerId &&
      c.isToken &&
      c.zone === "accessory" &&
      game.state.definitions[c.definitionId].name === "Nova",
  );
}
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function activate(game: Spec, target = game.playerTwo.contender(), payment = tokens(game)[0]) {
  game.playerOne.activate(flare, 1, target, undefined, undefined, [payment]);
}
function failed(game: Spec, payments: readonly string[], targetId?: string) {
  const before = structuredClone(game.state);
  const error = game.fail({
    type: "activateAbility",
    playerId: game.playerOne.playerId,
    cardId: game.playerOne.at(flare, "clash").instanceId,
    abilityIndex: 1,
    targetId,
    sendCostCardIds: payments,
  });
  expect(error).toBeTruthy();
  expect(game.state).toEqual(before);
  return error;
}
it("Flare's Attack may pay one red resource to create a red Nova Relic token", () => {
  const game = setup();
  game.playerOne.attack(flare, game.playerTwo.contender());
  answer(game, "yes");
  const nova = tokens(game);
  expect(nova).toHaveLength(1);
  const definition = game.state.definitions[nova[0].definitionId];
  expect(definition.cardType).toBe("accessory");
  if (definition.cardType !== "accessory") throw new Error("Expected Accessory");
  expect(definition.subtype).toBe("relic");
  expect(definition.colors).toEqual(["red"]);
  expect(
    game.playerOne.instances(resource).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(1);
});
it("Flare's Attack token creation may be declined", () => {
  const game = setup();
  game.playerOne.attack(flare, game.playerTwo.contender());
  answer(game, "no");
  expect(tokens(game)).toHaveLength(0);
  expect(
    game.playerOne.instances(resource).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(2);
});
it("A wrong-color resource cannot pay Flare's Attack trigger", () => {
  const game = setup(false);
  game.playerOne.attack(flare, game.playerTwo.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(tokens(game)).toHaveLength(0);
  expect(
    game.playerOne.instances(blue).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(2);
});
it("Another Clash attacking does not create a Flare token choice", () => {
  const game = setup();
  game.playerOne.attack(game.playerOne.at(body, "clash"), game.playerTwo.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Flare pays R and one Nova token, then deals one to its own Contender and two to the declared Contender", () => {
  const game = setup();
  game.playerOne.playAndResolve(create);
  const nova = tokens(game);
  activate(game, game.playerTwo.contender(), nova[1]);
  expect(tokens(game)).toHaveLength(1);
  expect(tokens(game)[0].instanceId).toBe(nova[0].instanceId);
  expect(game.playerOne.health()).toBe(29);
  expect(game.playerTwo.health()).toBe(28);
  expect(
    game.playerOne.instances(resource).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(1);
});
it("Flare can deal two non-clash damage to an opposing Clash", () => {
  const game = setup();
  game.playerOne.playAndResolve(create);
  activate(game, game.playerTwo.at(body, "clash"));
  expect(game.playerTwo.at(body, "clash").phaseDamage).toBe(2);
  expect(game.playerOne.health()).toBe(29);
});
it("Flare can choose a friendly Contender as its declared damage target", () => {
  const game = setup();
  game.playerOne.playAndResolve(create);
  activate(game, game.playerOne.contender());
  expect(game.playerOne.health()).toBe(27);
  expect(game.playerTwo.health()).toBe(30);
});
it("Missing a declared damage target consumes neither cost", () => {
  const game = setup();
  game.playerOne.playAndResolve(create);
  failed(game, [tokens(game)[0].instanceId]);
});
it("An opposing Safeguard Clash is illegal before payment", () => {
  const game = setup();
  game.playerOne.playAndResolve(create);
  failed(game, [tokens(game)[0].instanceId], game.playerTwo.at(safe, "clash").instanceId);
});
it.each([0, 2])("Flare requires exactly one declared Nova payment, not %s", (count) => {
  const game = setup();
  game.playerOne.playAndResolve(create);
  failed(
    game,
    tokens(game)
      .slice(0, count)
      .map((c) => c.instanceId),
    game.playerTwo.contender().instanceId,
  );
});
it("A duplicate payment card cannot pay Flare's send cost", () => {
  const game = setup();
  game.playerOne.playAndResolve(create);
  const id = tokens(game)[0].instanceId;
  failed(game, [id, id], game.playerTwo.contender().instanceId);
});
it("A nontoken Nova Relic cannot pay the token cost", () => {
  const game = setup();
  failed(
    game,
    [game.playerOne.at(fake, "accessory").instanceId],
    game.playerTwo.contender().instanceId,
  );
});
it("A different token name cannot pay the Nova cost", () => {
  const game = setup();
  game.playerOne.playAndResolve(nonNova);
  const other = Object.values(game.state.cards).find((c) => c.isToken);
  if (!other) throw new Error("Missing token");
  failed(game, [other.instanceId], game.playerTwo.contender().instanceId);
});
it("Unavailable red resources leave the declared Nova untouched", () => {
  const game = setup(false);
  game.playerOne.playAndResolve(create);
  failed(game, [tokens(game)[0].instanceId], game.playerTwo.contender().instanceId);
  expect(tokens(game)).toHaveLength(2);
});
it("A second Flare activation in the same turn leaves all costs untouched", () => {
  const game = setup();
  game.playerOne.playAndResolve(create);
  activate(game);
  expect(
    failed(game, [tokens(game)[0].instanceId], game.playerTwo.contender().instanceId),
  ).toContain("already");
});
it("The once-per-turn activation resets on Flare's next turn", () => {
  const game = setup();
  game.playerOne.playAndResolve(create);
  activate(game);
  game.playerOne.endTurn();
  game.playerTwo.passRound();
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  activate(game);
  expect(tokens(game)).toHaveLength(0);
  expect(game.playerOne.health()).toBe(28);
  expect(game.playerTwo.health()).toBe(26);
});
it("Flare's activation is illegal during a Clash even with all costs available", () => {
  const game = setup();
  game.playerOne.playAndResolve(create);
  game.playerOne.attack(flare, game.playerTwo.contender());
  answer(game, "no");
  failed(game, [tokens(game)[0].instanceId], game.playerTwo.contender().instanceId);
});
it("Copied state retains Flare's token payment identities", () => {
  const game = setup();
  game.playerOne.playAndResolve(create);
  const copy = Spec.fromState(structuredClone(game.state));
  activate(game);
  activate(copy);
  expect(copy.state).toEqual(game.state);
});
it("An opposing Nova token cannot pay Flare's activation cost", () => {
  const game = setup();
  game.playerOne.endTurn();
  game.playerTwo.passRound();
  game.playerTwo.playAndResolve(create);
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  failed(
    game,
    [tokens(game, game.playerTwo.playerId)[0].instanceId],
    game.playerTwo.contender().instanceId,
  );
});
it("An unknown payment card is rejected without mutation", () => {
  const game = setup();
  failed(game, ["missing-nova"], game.playerTwo.contender().instanceId);
});

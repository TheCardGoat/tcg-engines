import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcColor,
  AcAffiliation,
} from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const decimation = getCard("ac-ac2-102"),
  grasp = getCard("ac-ac2-119"),
  aerial = getCard("ac-ac3-054"),
  sphere = getCard("ac-ac3-082"),
  mark = getCard("ac-ac3-106");
const power = getCard("ac-ks-ac1-039"),
  morale = getCard("ac-ks-ac1-066"),
  casualty = getCard("ac-db1-172"),
  clarify = getCard("ac-ks-ac1-121");
const resource: AcActionCard = {
  id: "action-batch-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white", "green", "black", "red", "blue"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "action-batch-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 5,
  defense: 8,
};
const alpha: AcClashCard = {
  ...body,
  id: "action-batch-alpha",
  name: "Alpha",
  affiliation: "alpha",
};
const flying: AcClashCard = {
  ...body,
  id: "action-batch-flying",
  name: "Flying",
  keywords: ["flight"],
};
const ping: AcActionCard = {
  ...resource,
  id: "action-batch-ping",
  name: "Ping",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 3,
      damageType: "non-clash",
    },
  ],
};
const bounce: AcActionCard = {
  ...resource,
  id: "action-batch-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
function hero(color: AcColor, affiliation: AcAffiliation): AcContenderCard {
  return {
    id: `action-batch-hero-${color}-${affiliation}`,
    name: "Hero",
    cardType: "contender",
    colors: [color],
    affiliation,
    attack: 1,
    defense: 0,
    health: 30,
  };
}
function settle(game: Spec) {
  for (let i = 0; i < 20 && game.state.responseWindow && !game.state.pendingChoices.length; i++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(game);
}
function buffGame(card = decimation, contender = hero("red", "harbinger")) {
  const game = Spec.fromFixture({
    definitions: [resource, body, contender, bounce],
    playerOne: {
      contender,
      clash: [body],
      hand: [card],
      resource: Array.from({ length: 8 }, () => resource),
      deck: [resource, resource, resource],
    },
    playerTwo: { clash: [body], hand: [bounce], deck: [resource, resource, resource] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  return game;
}
it("Decimation grants +3/+1 and Breakthrough through turn end", () => {
  const game = buffGame();
  game.playerOne.playAndResolve(decimation, game.playerOne.at(body, "clash"));
  expect(game.playerOne.atk(body)).toBe(8);
  expect(game.playerOne.dfn(body)).toBe(9);
  expect(effectiveKeywords(game.state, game.playerOne.at(body, "clash").instanceId)).toContain(
    "breakthrough",
  );
  game.clashToDamage();
  expect(game.playerOne.atk(body)).toBe(8);
  game.playerOne.endTurn();
  expect(game.playerOne.atk(body)).toBe(5);
  expect(effectiveKeywords(game.state, game.playerOne.at(body, "clash").instanceId)).not.toContain(
    "breakthrough",
  );
});
it.each([
  ["white", "harbinger"],
  ["red", "alpha"],
] satisfies [AcColor, AcAffiliation][])(
  "Decimation rejects a %s %s Contender",
  (color, affiliation) => {
    const game = buffGame(decimation, hero(color, affiliation));
    const before = structuredClone(game.state);
    expect(game.playerOne.playFail(decimation, game.playerOne.at(body, "clash"))).toContain(
      "Contender",
    );
    expect(game.state).toEqual(before);
  },
);
it("Decimation accepts a red Contender with a printed Harbinger symbol", () => {
  const contender: AcContenderCard = { ...hero("red", "alpha"), symbols: ["harbinger"] };
  const game = buffGame(decimation, contender);
  game.playerOne.playAndResolve(decimation, game.playerOne.at(body, "clash"));
  expect(game.playerOne.atk(body)).toBe(8);
});
for (const [card, color, affiliation] of [
  [power, "green", "alpha"],
  [morale, "white", "rogue"],
] satisfies [typeof power, AcColor, AcAffiliation][]) {
  it(`${card.name} grants +2/+2 and its optional draw`, () => {
    const game = buffGame(card, hero(color, affiliation));
    game.playerOne.playAndResolve(card, game.playerOne.at(body, "clash"));
    expect(game.playerOne.atk(body)).toBe(7);
    expect(game.playerOne.dfn(body)).toBe(10);
    const count = game.playerOne.handCount();
    answer(game, "yes");
    expect(game.playerOne.handCount()).toBe(count + 1);
    game.clashToDamage();
    game.playerOne.endTurn();
    expect(game.playerOne.atk(body)).toBe(5);
  });
  it(`${card.name} permits declining the draw`, () => {
    const game = buffGame(card, hero(color, affiliation));
    game.playerOne.playAndResolve(card, game.playerOne.at(body, "clash"));
    const count = game.playerOne.handCount();
    answer(game, "no");
    expect(game.playerOne.handCount()).toBe(count);
  });
  it(`${card.name} rejects a Contender with the wrong symbol`, () => {
    const game = buffGame(card, hero(color, "discarded"));
    const before = structuredClone(game.state);
    expect(game.playerOne.playFail(card, game.playerOne.at(body, "clash"))).toContain("Contender");
    expect(game.state).toEqual(before);
  });
  it(`${card.name} has no optional draw when its target leaves during Standby`, () => {
    const game = buffGame(card, hero(color, affiliation));
    game.playerOne.play(card, game.playerOne.at(body, "clash"));
    game.playerTwo.respond(bounce, game.playerOne.at(body, "clash"));
    settle(game);
    expect(game.state.pendingChoices).toHaveLength(0);
    expect(game.playerOne.at(body, "hand").temporaryMods).toHaveLength(0);
  });
}
function quickGame(card: typeof grasp, attacker = flying, friendly = alpha) {
  return Spec.fromFixture({
    definitions: [resource, body, alpha, attacker, friendly, bounce, ping],
    playerOne: { clash: [attacker], hand: [bounce, ping], deck: [resource, resource, resource] },
    playerTwo: {
      clash: [friendly],
      hand: [card],
      resource: Array.from({ length: 8 }, () => resource),
      deck: [resource, resource, resource],
    },
  });
}
it("Grasp of War deals five non-clash damage to the flying attacker", () => {
  const game = quickGame(grasp);
  game.playerOne.attack(flying, game.playerTwo.contender());
  game.playerTwo.respond(grasp, game.playerOne.at(flying, "clash"));
  settle(game);
  expect(game.playerOne.at(flying, "clash").phaseDamage).toBe(5);
  expect(game.playerOne.at(flying, "clash").clashDamage).toBe(0);
});
it("Grasp of War rejects an attacker without Flight", () => {
  const game = quickGame(grasp, body);
  game.playerOne.attack(body, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(grasp, game.playerOne.at(body, "clash"))).toContain(
    "legal target",
  );
  expect(game.state).toEqual(before);
});
it("Grasp of War rejects a flying card that is not attacking", () => {
  const game = quickGame(grasp, body, flying);
  game.playerOne.attack(body, game.playerTwo.contender());
  expect(game.playerTwo.respondFail(grasp, game.playerTwo.at(flying, "clash"))).toContain(
    "legal target",
  );
});
it("Aerial Ambush buffs a friendly Alpha and grants Flight until turn end", () => {
  const game = quickGame(aerial, body);
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.respond(aerial, game.playerTwo.at(alpha, "clash"));
  settle(game);
  expect(game.playerTwo.atk(alpha)).toBe(6);
  expect(effectiveKeywords(game.state, game.playerTwo.at(alpha, "clash").instanceId)).toContain(
    "flight",
  );
  game.clashToDamage();
  game.playerOne.endTurn();
  expect(game.playerTwo.atk(alpha)).toBe(5);
  expect(effectiveKeywords(game.state, game.playerTwo.at(alpha, "clash").instanceId)).not.toContain(
    "flight",
  );
});
it("Aerial Ambush rejects a friendly non-Alpha and an opposing Alpha", () => {
  const game = quickGame(aerial, alpha, body);
  game.playerOne.attack(alpha, game.playerTwo.contender());
  for (const target of [game.playerTwo.at(body, "clash"), game.playerOne.at(alpha, "clash")]) {
    const before = structuredClone(game.state);
    expect(game.playerTwo.respondFail(aerial, target)).toContain("legal target");
    expect(game.state).toEqual(before);
  }
});
function sphereGame() {
  const small: AcClashCard = {
    ...body,
    id: "action-batch-small",
    name: "Small",
    defense: 2,
    attack: 1,
  };
  const game = Spec.fromFixture({
    definitions: [resource, body, small, ping],
    playerOne: { clash: [body], hand: [resource, ping], deck: [resource, resource] },
    playerTwo: {
      clash: [{ card: small, ready: false }],
      hand: [sphere, ping],
      resource: [resource],
      deck: [resource, resource],
    },
  });
  game.playerOne.play(resource);
  return { game, small };
}
it("Sphere of Protection requires a declared friendly Clash target", () => {
  const { game } = sphereGame();
  for (const target of [undefined, game.playerOne.at(body, "clash"), game.playerTwo.contender()]) {
    const before = structuredClone(game.state);
    expect(game.playerTwo.respondFail(sphere, target)).toContain("legal target");
    expect(game.state).toEqual(before);
  }
});
it("Sphere of Protection prevents both non-clash and clash damage until turn end", () => {
  const { game, small } = sphereGame();
  game.playerTwo.respond(sphere, game.playerTwo.at(small, "clash"));
  settle(game);
  game.playerOne.playAndResolve(ping, game.playerTwo.at(small, "clash"));
  expect(game.playerTwo.at(small, "clash").phaseDamage).toBe(0);
  game.playerOne.attack(body, game.playerTwo.at(small, "clash"));
  game.clashToDamage();
  expect(game.playerTwo.at(small, "clash").zone).toBe("clash");
  game.playerOne.endTurn();
  game.playerTwo.passRound();
  game.playerTwo.playAndResolve(ping, game.playerTwo.at(small, "clash"));
  expect(game.playerTwo.at(small, "oblivion").zone).toBe("oblivion");
});
it("Mark of the Hunted puts a Bounty Counter on the opposing Clash card", () => {
  const game = Spec.fromFixture({
    definitions: [resource, body],
    playerOne: { hand: [mark], resource: [resource] },
    playerTwo: { clash: [body] },
  });
  game.playerOne.playAndResolve(mark, game.playerTwo.at(body, "clash"));
  expect(game.playerTwo.at(body, "clash").counters.bounty).toBe(1);
});
it("Mark of the Hunted rejects friendly Clash cards and Contenders", () => {
  const game = Spec.fromFixture({
    definitions: [resource, body],
    playerOne: { hand: [mark], resource: [resource], clash: [body] },
  });
  for (const target of [game.playerOne.at(body, "clash"), game.playerTwo.contender()]) {
    const before = structuredClone(game.state);
    expect(game.playerOne.playFail(mark, target)).toContain("legal target");
    expect(game.state).toEqual(before);
  }
});
it("Casualty of War's regular definition sends, draws two, and activates the Portal", () => {
  const game = Spec.fromFixture({
    definitions: [resource, body],
    playerOne: {
      hand: [casualty],
      clash: [body],
      resource: Array.from({ length: 5 }, () => resource),
      deck: [resource, resource, resource],
    },
  });
  game.playerOne.playAndResolve(casualty, game.playerOne.at(body, "clash"));
  expect(game.playerOne.at(body, "oblivion").zone).toBe("oblivion");
  expect(game.playerOne.handCount()).toBe(2);
  expect(game.state.portalOpen).toBe(true);
});
it("Clarify's Ambassador definition takes control and readies the opposing Alpha", () => {
  const game = Spec.fromFixture({
    definitions: [resource, alpha],
    playerOne: { hand: [clarify], resource: Array.from({ length: 8 }, () => resource) },
    playerTwo: { clash: [{ card: alpha, ready: false }] },
  });
  const target = game.playerTwo.at(alpha, "clash");
  game.playerOne.playAndResolve(clarify, target);
  expect(target.controller).toBe(game.playerOne.playerId);
  expect(target.owner).toBe(game.playerTwo.playerId);
  expect(target.ready).toBe(true);
});

it("Decimation rejects an opposing Clash without paying or consuming its buff slot", () => {
  const game = buffGame();
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(decimation, game.playerTwo.at(body, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
  game.playerOne.playAndResolve(decimation, game.playerOne.at(body, "clash"));
  expect(game.playerOne.atk(body)).toBe(8);
});

it("Decimation cannot affect a target that leaves during Standby, including after JSON restore", () => {
  const game = buffGame();
  game.playerOne.play(decimation, game.playerOne.at(body, "clash"));
  game.playerTwo.respond(bounce, game.playerOne.at(body, "clash"));
  const saved = Spec.fromState(JSON.parse(JSON.stringify(game.state)));
  settle(saved);
  expect(saved.playerOne.at(body, "hand").temporaryMods).toHaveLength(0);
  expect(saved.playerOne.zone(decimation)).toBe("oblivion");
  expect(saved.playerTwo.atk(body)).toBe(5);
  expect(saved.state.pendingChoices).toHaveLength(0);
});

it("Decimation cannot be played outside a Clash Buff step", () => {
  const contender = hero("red", "harbinger");
  const game = Spec.fromFixture({
    definitions: [contender, body, resource],
    playerOne: { contender, clash: [body], hand: [decimation], resource: [resource] },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(decimation, game.playerOne.at(body, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});

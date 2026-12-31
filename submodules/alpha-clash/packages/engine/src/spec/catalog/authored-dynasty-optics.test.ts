import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const blade = getCard("ac-ac3-076"),
  optics = getCard("ac-ac3-105");
const hero: AcContenderCard = {
  id: "dynasty-hero",
  name: "Cao Ling, Test",
  cardType: "contender",
  colors: ["white", "blue"],
  health: 30,
  attack: 1,
  defense: 1,
};
const body: AcClashCard = {
  id: "dynasty-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 3,
};
const cao: AcClashCard = { ...body, id: "dynasty-cao", name: "Cao Ling, Test" };
const zhao: AcClashCard = { ...body, id: "dynasty-zhao", name: "Zhao Li, Test" };
const resource: AcActionCard = {
  id: "dynasty-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white", "blue"],
  cost: { total: 0 },
  effects: [],
};
const next: AcActionCard = { ...resource, id: "dynasty-next", name: "Next" };
const guard: AcAccessoryCard = {
  id: "dynasty-guard",
  name: "Guard",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Weapons cannot leave",
      moveGuard: {
        target: { type: "card", cardTypes: ["accessory"], subtypes: ["weapon"] },
        destinations: ["oblivion"],
      },
    },
  ],
};
const engage: AcActionCard = {
  ...resource,
  id: "dynasty-engage",
  name: "Engage",
  effects: [
    {
      type: "engage",
      target: { type: "card", controller: "friendly", cardTypes: ["accessory"], chosen: true },
    },
  ],
};
function setup(
  card = blade,
  attached = true,
  activePlayer: "player-one" | "player-two" = "player-one",
  guarded = false,
) {
  // Attach during P1's Primary Phase, then transfer the turn if requested.
  const game = Spec.fromFixture({
    definitions: [hero, body, cao, zhao, resource, next, guard, engage],
    playerOne: {
      contender: hero,
      health: 20,
      accessory: guarded ? [card, guard] : [card],
      hand: [engage],
      resource: [resource],
      clash: [body, { card: cao, ready: false }, { card: zhao, ready: false }],
      deck: [resource, next],
    },
    playerTwo: { contender: hero, clash: [{ card: body, ready: false }], deck: [next, resource] },
  });
  if (attached)
    game.playerOne.attach(
      card,
      card === blade ? game.playerOne.contender() : game.playerOne.at(body, "clash"),
    );
  if (activePlayer === "player-two") {
    game.playerOne.endTurn();
    if (game.state.pendingChoices.length) answer(game, "no");
    game.playerTwo.passRound();
  }
  return game;
}
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function option(game: Spec, label: string) {
  const c = game.state.pendingChoices[0];
  if (c?.kind !== "modal") throw new Error("Expected modal");
  const o = c.options.find((o) => o.label.includes(label));
  if (!o) throw new Error(`Missing ${label}`);
  answer(game, o.id);
}
it("Dynasty Blade only attaches to Cao Ling Contenders", () => {
  const game = setup(blade, false);
  expect(game.playerOne.attachFail(blade, cao)).toContain("Contender");
  game.playerOne.attach(blade, game.playerOne.contender());
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(2);
  expect(game.playerOne.dfn(game.playerOne.contender())).toBe(2);
});
it("Unattached Dynasty Blade grants no stats or turn-end ability", () => {
  const game = setup(blade, false);
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(1);
  game.playerOne.endTurn();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.zone(blade)).toBe("accessory");
});
it("Dynasty Blade doubles host clash damage to a Clash without an affiliation", () => {
  const game = setup();
  const victim = game.playerTwo.at(body, "clash");
  game.playerOne.attack(game.playerOne.contender(), victim);
  game.clashToDamage();
  expect(game.zone(victim)).toBe("oblivion");
});
it("Dynasty Blade does not double damage to Contenders", () => {
  const game = setup();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(29);
});
it("Dynasty Blade does not double another friendly card's damage", () => {
  const game = setup();
  game.playerOne.attack(game.playerOne.at(body, "clash"), game.playerTwo.at(body, "clash"));
  game.clashToDamage();
  expect(game.playerTwo.zone(body)).toBe("clash");
});
it("Dynasty Blade can decline its send without healing or readying", () => {
  const game = setup();
  game.playerOne.endTurn();
  answer(game, "no");
  expect(game.playerOne.health()).toBe(20);
  expect(game.playerOne.zone(blade)).toBe("accessory");
  expect(game.playerOne.at(cao, "clash").ready).toBe(false);
});
it("Dynasty Blade sends itself, heals, and readies one of each named Clash", () => {
  const game = setup();
  game.playerOne.endTurn();
  answer(game, "yes");
  expect(game.playerOne.zone(blade)).toBe("oblivion");
  expect(game.playerOne.health()).toBe(24);
  answer(game, "yes");
  answer(game, game.playerOne.at(cao, "clash").instanceId);
  answer(game, "yes");
  answer(game, game.playerOne.at(zhao, "clash").instanceId);
  expect(game.playerOne.at(cao, "clash").ready).toBe(true);
  expect(game.playerOne.at(zhao, "clash").ready).toBe(true);
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(1);
});
it("Dynasty Blade may decline both ready choices after healing", () => {
  const game = setup();
  game.playerOne.endTurn();
  answer(game, "yes");
  answer(game, "no");
  answer(game, "no");
  expect(game.playerOne.health()).toBe(24);
  expect(game.playerOne.at(cao, "clash").ready).toBe(false);
  expect(game.playerOne.at(zhao, "clash").ready).toBe(false);
});
it("Dynasty Blade does not trigger at opponent turn end", () => {
  const game = setup(blade, true, "player-two");
  game.playerTwo.endTurn();
  expect(game.state.pendingChoices).toHaveLength(0);
});
function targetPlayer(game: Spec, id: "player-one" | "player-two") {
  const c = game.state.pendingChoices[0];
  if (c?.kind !== "target" || !c.triggerTarget)
    throw new Error("Expected player target declaration");
  answer(game, id);
}
function attackOptics(game: Spec, attacker = game.playerOne.at(body, "clash")) {
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.clashToDamage();
}
it.each(["You diminish one", "Opponent diminishes one"])(
  "Cyber Optics lets its controller choose %s",
  (label) => {
    const game = setup(optics);
    attackOptics(game);
    option(game, "Target player");
    targetPlayer(game, label === "You diminish one" ? "player-one" : "player-two");
    expect(game.playerOne.at(optics, "clash").ready).toBe(true);
    answer(game, "yes");
    expect(game.playerOne.at(optics, "clash").ready).toBe(false);
    expect(
      label === "You diminish one"
        ? game.zone(game.playerOne.at(resource, "oblivion"))
        : game.playerTwo.zone(next),
    ).toBe("oblivion");
  },
);
it.each(["top", "bottom"])(
  "Cyber Optics inspects opponent deck and puts the card on %s",
  (destination) => {
    const game = setup(optics);
    const ownOrder = [...game.state.deckOrder["player-one"]];
    const foeOrder = [...game.state.deckOrder["player-two"]];
    attackOptics(game);
    option(game, "Inspect");
    targetPlayer(game, "player-two");
    answer(game, "yes");
    const c = game.state.pendingChoices[0];
    expect(c.playerId).toBe("player-one");
    option(game, `${destination} of deck`);
    expect(game.state.deckOrder["player-one"]).toEqual(ownOrder);
    expect(game.state.deckOrder["player-two"]).toEqual(
      destination === "top" ? foeOrder : [foeOrder[1], foeOrder[0]],
    );
  },
);
it("Cyber Optics declares its mode before declining without payment", () => {
  const game = setup(optics);
  attackOptics(game);
  option(game, "Inspect");
  targetPlayer(game, "player-two");
  answer(game, "no");
  expect(game.playerOne.at(optics, "clash").ready).toBe(true);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Unattached Cyber Optics does not watch friendly attacks", () => {
  const game = setup(optics, false);
  attackOptics(game);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Cyber Optics does not watch another friendly Clash's attack", () => {
  const game = setup(optics);
  // A separate ready fixture avoids bypassing the engine's ready rules.
  game.playerOne.endTurn();
  game.playerTwo.passRound();
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  attackOptics(game, game.playerOne.at(cao, "clash"));
  expect(game.state.pendingChoices).toHaveLength(0);
});

it("Dynasty Blade cannot heal or ready cards when its send is prevented", () => {
  const game = setup(blade, true, "player-one", true);
  game.playerOne.endTurn();
  answer(game, "yes");
  expect(game.playerOne.health()).toBe(20);
  expect(game.playerOne.zone(blade)).toBe("accessory");
  expect(game.playerOne.at(cao, "clash").ready).toBe(false);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("An engaged Cyber Optics cannot pay its trigger cost", () => {
  const game = setup(optics);
  game.playerOne.playAndResolve(engage, game.playerOne.at(optics, "clash"));
  attackOptics(game);
  if (game.state.pendingChoices.length) {
    option(game, "Inspect");
    targetPlayer(game, "player-two");
    // 605.2b: the engaged accessory cannot offer its optional payment.
  }
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.state.deckOrder["player-two"]).toHaveLength(2);
});
it("Copied Cyber Optics inspection retains the deck owner and decision player", () => {
  const game = setup(optics);
  attackOptics(game);
  option(game, "Inspect");
  targetPlayer(game, "player-two");
  answer(game, "yes");
  const copy = Spec.fromState(structuredClone(game.state));
  option(game, "bottom of deck");
  option(copy, "bottom of deck");
  expect(copy.state).toEqual(game.state);
});
it("Cyber Optics inspection rejects a friendly player before paying", () => {
  const game = setup(optics);
  attackOptics(game);
  option(game, "Inspect");
  const c = game.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.candidates).toEqual(["player-two"]);
  const before = structuredClone(game.state);
  expect(
    game.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: "player-one",
    }),
  ).toBeTruthy();
  expect(game.state).toEqual(before);
  targetPlayer(game, "player-two");
  answer(game, "no");
  expect(game.playerOne.at(optics, "clash").ready).toBe(true);
});
it("Cyber Optics player target rejects card IDs and a wrong actor without mutation", () => {
  const game = setup(optics);
  attackOptics(game);
  option(game, "Target player");
  const c = game.state.pendingChoices[0];
  const before = structuredClone(game.state);
  expect(
    game.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: game.playerTwo.contender().instanceId,
    }),
  ).toBeTruthy();
  expect(
    game.fail({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: c.id,
      optionId: "player-two",
    }),
  ).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("a saved Cyber Optics target keeps player declaration separate from payment", () => {
  const game = setup(optics);
  attackOptics(game);
  option(game, "Target player");
  const saved = Spec.fromState(structuredClone(game.state));
  targetPlayer(saved, "player-one");
  expect(saved.playerOne.at(optics, "clash").ready).toBe(true);
  answer(saved, "yes");
  expect(saved.state.deckOrder["player-one"]).toHaveLength(1);
  expect(game.state.deckOrder["player-one"]).toHaveLength(2);
});

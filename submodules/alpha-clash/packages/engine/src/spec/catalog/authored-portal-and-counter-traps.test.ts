import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcCardDefinition,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const darkness = getCard("ac-ac2-017");
const flee = getCard("ac-ac2-039");
const abatement = getCard("ac-ac2-064");
const maneuver = getCard("ac-ac2-043");
const time = getCard("ac-ac2-048");
const hero: AcContenderCard = {
  id: "counter2-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "counter2-body",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 6,
  defense: 9,
  keywords: ["recover"],
  keywordValues: { recover: 2 },
};
const other: AcClashCard = { ...body, id: "counter2-other", name: "Other" };
const resource: AcActionCard = {
  id: "counter2-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green", "black", "white"],
  cost: { total: 0 },
  effects: [],
};
const negate: AcActionCard = {
  ...resource,
  id: "counter2-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap", "counter-play"],
  effects: [{ type: "negate" }],
};
function settle(game: Spec) {
  for (let n = 0; n < 20 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function setup(card: AcCardDefinition, open = false, clash = body) {
  return Spec.fromFixture({
    portalOpen: open,
    definitions: [hero, clash, other, resource, negate],
    playerOne: { contender: hero, health: 20, clash: [clash, other], hand: [resource, negate] },
    playerTwo: {
      contender: hero,
      health: 20,
      hand: card.cardType === "action" ? [card] : [],
      accessory: card.cardType === "accessory" ? [{ card, faceDown: true, setOnTurn: 1 }] : [],
      resource: [resource, resource, resource, resource],
      deck: [resource, resource],
    },
  });
}
function attack(game: Spec, clash = body) {
  game.playerOne.attack(clash, game.playerTwo.contender());
}
function respond(game: Spec, card: AcCardDefinition, clash = body) {
  attack(game, clash);
  game.playerTwo.respond(card, game.playerOne.at(clash, "clash"));
  settle(game);
}
it("Piercing Darkness reduces only its attacker and expires at turn end", () => {
  const game = setup(darkness);
  respond(game, darkness);
  expect(game.playerOne.atk(body)).toBe(3);
  expect(game.playerOne.dfn(body)).toBe(9);
  expect(game.playerOne.atk(other)).toBe(6);
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(17);
  game.playerOne.endTurn();
  expect(game.playerOne.atk(body)).toBe(6);
});
it("Fight Another Day returns the attacker without Send or Defeat", () => {
  const game = setup(flee);
  respond(game, flee);
  expect(game.playerOne.hand(body).zone).toBe("hand");
  expect(game.state.clash).toBeNull();
  expect(game.state.sentToOblivionThisTurn["player-one"]).toBe(0);
  expect(game.state.defeatedThisTurn).toHaveLength(0);
  expect(game.playerTwo.health()).toBe(20);
});
it.each([darkness, flee, abatement])(
  "$name rejects non-attacking Clash and Contender targets atomically",
  (card) => {
    const game = setup(card);
    attack(game);
    const before = structuredClone(game.state);
    expect(game.playerTwo.respondFail(card, game.playerOne.at(other, "clash"))).toBeTruthy();
    expect(game.state).toEqual(before);
    expect(game.playerTwo.respondFail(card, game.playerTwo.contender())).toBeTruthy();
    expect(game.state).toEqual(before);
  },
);
it.each([true, false])(
  "Abatement checks Portal state %s and suppresses Recover only while closed",
  (open) => {
    const game = setup(abatement, open);
    respond(game, abatement);
    expect(game.playerOne.atk(body)).toBe(2);
    expect(game.playerOne.dfn(body)).toBe(5);
    game.clashToDamage();
    expect(game.playerTwo.health()).toBe(18);
    expect(game.playerOne.health()).toBe(open ? 22 : 20);
    game.playerOne.endTurn();
    expect(game.playerOne.atk(body)).toBe(6);
    expect(game.playerOne.at(body, "clash").temporaryMods).toHaveLength(0);
  },
);
it("Abatement can defeat an attacker with defense four", () => {
  const clash = { ...body, defense: 4 };
  const game = setup(abatement, false, clash);
  respond(game, abatement, clash);
  expect(game.playerOne.at(clash, "oblivion").zone).toBe("oblivion");
  expect(game.state.defeatedThisTurn).toHaveLength(1);
  expect(game.state.clash).toBeNull();
});
it("negating Abatement prevents both its stat loss and suppression", () => {
  const game = setup(abatement);
  attack(game);
  game.playerTwo.respond(abatement, game.playerOne.at(body, "clash"));
  game.playerOne.respond(negate);
  settle(game);
  expect(game.playerOne.atk(body)).toBe(6);
  game.clashToDamage();
  expect(game.playerOne.health()).toBe(22);
  expect(game.playerTwo.health()).toBe(14);
});
function answer(game: Spec, value: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing Portal choice");
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: value,
  });
  settle(game);
}
function playResponse(game: Spec, card: AcCardDefinition) {
  game.playerOne.play(resource);
  game.playerTwo.respond(card);
  settle(game);
}
it.each([time, maneuver])("$name offers activation and permits decline", (card) => {
  const game = setup(card);
  playResponse(game, card);
  expect(game.state.portalOpen).toBe(false);
  expect(game.playerTwo.handCount()).toBe(card === maneuver ? 1 : 0);
  answer(game, "no");
  expect(game.state.portalOpen).toBe(false);
  expect(game.playerTwo.at(card, "oblivion").zone).toBe("oblivion");
});
it.each([true, false])(
  "Maneuver draws first and can toggle Portal state %s without another resource payment",
  (open) => {
    const game = setup(maneuver, open);
    playResponse(game, maneuver);
    expect(game.playerTwo.handCount()).toBe(1);
    const copy = Spec.fromState(structuredClone(game.state));
    answer(copy, "yes");
    expect(copy.state.portalOpen).toBe(!open);
    expect(game.state.portalOpen).toBe(open);
    answer(game, "no");
    expect(game.state.portalOpen).toBe(open);
  },
);
it("Time to Go activates a closed Portal", () => {
  const game = setup(time);
  playResponse(game, time);
  answer(game, "yes");
  expect(game.state.portalOpen).toBe(true);
  expect(game.state.moveLog.filter((entry) => entry.type === "effect.portal")).toHaveLength(1);
});
it("a Portal lock prevents card-effect activation and its activation trigger", () => {
  const locker: AcClashCard = {
    ...body,
    id: "counter2-locker",
    name: "Locker",
    abilities: [
      {
        kind: "activated",
        text: "Lock the Portal.",
        effects: [{ type: "lockPortal", duration: "endOfTurn" }],
      },
      {
        kind: "triggered",
        text: "When the Portal activates, draw.",
        trigger: { event: "portalActivated" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [hero, locker, resource],
    playerOne: { contender: hero, clash: [locker], hand: [resource], deck: [resource] },
    playerTwo: { contender: hero, hand: [time], resource: [resource] },
  });
  game.playerOne.activate(locker, 0);
  playResponse(game, time);
  // Rule 605.2b excludes an impossible option, even on an otherwise legal response.
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.zone(time)).toBe("oblivion");
  expect(game.state.portalOpen).toBe(false);
  expect(game.state.moveLog.filter((entry) => entry.type === "effect.portal")).toHaveLength(0);
  expect(game.playerOne.handCount()).toBe(0);
});
it("Abatement suppresses printed numbered Brutal as well as Recover", () => {
  const clash: AcClashCard = {
    ...body,
    keywords: ["recover", "brutal"],
    keywordValues: { recover: 2, brutal: 3 },
  };
  const game = setup(abatement, false, clash);
  respond(game, abatement, clash);
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(18);
  expect(game.playerOne.health()).toBe(20);
});
it.each([true, false])(
  "numbered values declare Recover without a repeated keyword label, with Portal %s",
  (open) => {
    const clash: AcClashCard = { ...body, keywords: undefined, keywordValues: { recover: 2 } };
    const game = setup(abatement, open, clash);
    respond(game, abatement, clash);
    game.clashToDamage();
    expect(game.playerOne.health()).toBe(open ? 22 : 20);
  },
);
it("losing a numbered keyword removes the value-only Recover effect", () => {
  const clash: AcClashCard = { ...body, keywords: undefined, keywordValues: { recover: 2 } };
  const strip: AcContenderCard = {
    ...hero,
    id: "counter2-strip",
    abilities: [
      {
        kind: "static",
        text: "Opposing Clash cards lose Recover.",
        stripKeyword: {
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "opponent" },
          keyword: "recover",
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [hero, clash, strip],
    playerOne: { contender: hero, health: 20, clash: [clash] },
    playerTwo: { contender: strip },
  });
  game.playerOne.attack(clash, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerOne.health()).toBe(20);
  expect(game.playerTwo.health()).toBe(24);
});

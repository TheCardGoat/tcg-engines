import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcAccessoryCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const basic: AcActionCard = {
  id: "events-basic",
  name: "Basic Action",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const quick: AcActionCard = {
  ...basic,
  id: "events-quick",
  name: "Quick Action",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const negate: AcActionCard = {
  ...quick,
  id: "events-negate",
  name: "Negate",
  counterTags: ["counter-play", "counter-trap"],
  effects: [{ type: "negate" }],
};
const trap: Extract<AcAccessoryCard, { subtype: "trap" }> = {
  id: "events-trap",
  name: "Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: [],
  cost: { total: 0 },
  counterTags: ["counter-play", "counter-trap"],
  effects: [],
};
const optionalTrap: Extract<AcAccessoryCard, { subtype: "trap" }> = {
  ...trap,
  id: "events-optional-trap",
  name: "Optional Trap",
  effects: [
    {
      type: "optional",
      prompt: "Draw a card?",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const ambush: AcClashCard = {
  id: "events-ambush",
  name: "Ambush",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 1,
  keywords: ["ambush"],
  counterTags: ["counter-play"],
};
const eldralore = getCard("ac-ac6-073");
const codex = getCard("ac-ac7-161");
const native: AcClashCard = {
  id: "events-native",
  name: "Eldralore native",
  cardType: "clash",
  planet: "Eldralore",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 2,
};
const foreign: AcClashCard = {
  ...native,
  id: "events-foreign",
  name: "Other native",
  planet: "Earth",
};

it("Eldralore buffs both players' native Clash cards at declaration, only once per turn", () => {
  const game = Spec.fromFixture({
    definitions: [basic, quick, native, foreign],
    playerOne: {
      hand: [basic, basic, basic, basic],
      clashground: [eldralore],
      clash: [native, foreign],
    },
    playerTwo: { clash: [native], hand: [quick] },
  });
  const { playerOne: p1, playerTwo: p2 } = game;
  p1.play(basic);
  p2.respond(quick);
  p1.passRound();
  p2.passRound();
  expect(p1.atk(native)).toBe(2);
  p1.play(basic);
  expect(p1.atk(native)).toBe(2);
  expect(p2.atk(native)).toBe(2);
  expect(p1.atk(foreign)).toBe(1);
  p2.passRound();
  p1.play(basic);
  p2.passRound();
  expect(p1.atk(native)).toBe(2);
  p1.endTurn();
  expect(p1.atk(native)).toBe(1);
});

it("a countered Basic Action still consumes the first-play event, and a later one does not buff again", () => {
  const game = Spec.fromFixture({
    definitions: [basic, negate, native],
    playerOne: { hand: [basic, basic], clashground: [eldralore], clash: [native] },
    playerTwo: { hand: [negate] },
  });
  const { playerOne: p1, playerTwo: p2 } = game;
  const first = p1.play(basic);
  p2.respond(negate);
  p1.passRound();
  expect(game.zone(first)).toBe("oblivion");
  expect(p1.atk(native)).toBe(2);
  p1.play(basic);
  p2.passRound();
  expect(p1.atk(native)).toBe(2);
  expect(game.state.cardsPlayedThisTurn["player-one"].action).toBe(2);
  expect(game.state.cardsPlayedThisTurn["player-two"].action).toBe(1);
});

it("opponent Basic Actions do not fire Eldralore", () => {
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [basic, native],
    playerOne: { clashground: [eldralore], clash: [native] },
    playerTwo: { hand: [basic] },
  });
  game.playerTwo.play(basic);
  game.playerOne.passRound();
  game.resolveTriggerOrder();
  expect(game.playerOne.atk(native)).toBe(1);
});

it("Eldralore's white discount is not consumed by an Accessory or a Quick response", () => {
  const zephyrion = getCard("ac-ac6-080");
  const white: AcActionCard = {
    ...basic,
    id: "events-white-basic",
    colors: ["white"],
    cost: { total: 1, pips: { white: 1 } },
  };
  const relic: AcAccessoryCard = {
    id: "events-relic",
    name: "Relic",
    cardType: "accessory",
    subtype: "relic",
    colors: [],
    cost: { total: 0 },
  };
  const game = Spec.fromFixture({
    definitions: [white, relic, quick],
    playerOne: { clashground: [eldralore], clash: [zephyrion], hand: [white, relic, quick] },
    playerTwo: { hand: [quick] },
  });
  const p1 = game.playerOne;
  p1.activate(eldralore, 1);
  p1.play(relic);
  game.playerTwo.respond(quick);
  p1.respond(quick);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  p1.passRound();
  game.playerTwo.passRound();
  game.resolveTriggerOrder();

  p1.play(white);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(p1.zone(white)).toBe("oblivion");
});

it.each([false, true])(
  "Clockwork Codex resolves a friendly Trap and can choose either Contender: opponent=%s",
  (opponent) => {
    const game = Spec.fromFixture({
      activePlayer: "player-two",
      definitions: [basic, trap],
      playerOne: { accessory: [codex, { card: trap, faceDown: true, setOnTurn: 1 }], health: 10 },
      playerTwo: { hand: [basic], health: 10 },
    });
    const { playerOne: p1, playerTwo: p2 } = game;
    p2.play(basic);
    p1.respond(trap);
    expect(p1.ready(codex)).toBe(true);
    p2.passRound();
    expect(p1.ready(codex)).toBe(false);
    const choice = game.state.pendingChoices[0];
    if (!choice || choice.kind !== "target") throw new Error("Missing Contender choice");
    game.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: (opponent ? p2 : p1).contender().instanceId,
    });
    expect(p1.health()).toBe(opponent ? 10 : 11);
    expect(p2.health()).toBe(opponent ? 11 : 10);
  },
);

it("Clockwork Codex waits for the Trap's own choices to finish", () => {
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [basic, optionalTrap],
    playerOne: {
      accessory: [codex, { card: optionalTrap, faceDown: true, setOnTurn: 1 }],
      health: 10,
    },
    playerTwo: { hand: [basic] },
  });
  game.playerTwo.play(basic);
  game.playerOne.respond(optionalTrap);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(game.playerOne.ready(codex)).toBe(true);
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing Trap choice");
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: "no",
  });
  expect(game.playerOne.ready(codex)).toBe(false);
  const healChoice = game.state.pendingChoices[0];
  if (!healChoice) throw new Error("Missing heal choice");
  game.run({
    type: "resolveChoice",
    playerId: healChoice.playerId,
    choiceId: healChoice.id,
    optionId: game.playerOne.contender().instanceId,
  });
  expect(game.playerOne.health()).toBe(11);
});

it.each(["countered", "ambush", "opponent", "engaged"])(
  "Clockwork Codex does not heal for %s",
  (kind) => {
    const game = Spec.fromFixture({
      activePlayer: "player-two",
      definitions: [basic, trap, ambush, negate],
      playerOne: {
        accessory: [
          { card: codex, ready: kind !== "engaged" },
          { card: kind === "ambush" ? ambush : trap, faceDown: true, setOnTurn: 1 },
        ],
        health: 10,
      },
      playerTwo: {
        hand: [basic, negate],
        accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
      },
    });
    if (kind === "opponent") {
      // A player can respond only to the other player's window, so P1 first
      // responds with its own Trap and P2 activates its Trap against that.
      game.playerTwo.play(basic);
      game.playerOne.respond(trap);
      game.playerTwo.respond(trap);
      game.playerOne.passRound();
      game.resolveTriggerOrder();
      // The second Trap belongs to P2 and gives Codex no choice.
      expect(game.playerOne.ready(codex)).toBe(true);
      expect(game.state.pendingChoices).toHaveLength(0);
    } else {
      game.playerTwo.play(basic);
      game.playerOne.respond(kind === "ambush" ? ambush : trap);
      if (kind === "countered") {
        game.playerTwo.respond(negate);
        game.playerOne.passRound();
        game.resolveTriggerOrder();
      } else game.playerTwo.passRound();
      expect(game.playerOne.health()).toBe(10);
      expect(game.state.pendingChoices).toHaveLength(0);
    }
  },
);

it("Kheprius's one-shot blue discount reduces a matching blue pip", () => {
  const kheprius = getCard("ac-ac7-118");
  const blueRelic: AcAccessoryCard = {
    id: "events-blue-relic",
    name: "Blue Relic",
    cardType: "accessory",
    subtype: "relic",
    colors: ["blue"],
    cost: { total: 1, pips: { blue: 1 } },
  };
  const game = Spec.fromFixture({
    definitions: [blueRelic],
    playerOne: {
      hand: [kheprius, blueRelic],
      clashground: [eldralore],
      resource: [kheprius, kheprius, kheprius],
    },
  });
  game.playerOne.play(kheprius);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.zone === "resource" && card.ready,
  ).length;
  game.playerOne.play(blueRelic);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  expect(
    Object.values(game.state.cards).filter((card) => card.zone === "resource" && card.ready),
  ).toHaveLength(readyBefore);
});

it("Trap completion observes a Codex that entered during a nested choice, and the choice survives copying", () => {
  const summonTrap: Extract<AcAccessoryCard, { subtype: "trap" }> = {
    ...trap,
    id: "events-summon-trap",
    name: "Summon Trap",
    effects: [
      {
        type: "optional",
        prompt: "Put Codex into play?",
        effects: [
          {
            type: "optional",
            prompt: "Confirm entry?",
            effects: [
              {
                type: "tutor",
                controller: "friendly",
                target: {
                  type: "card",
                  controller: "friendly",
                  zones: ["hand"],
                  cardTypes: ["accessory"],
                  nameIncludes: "Clockwork Codex",
                },
                destination: "accessoryZone",
                amount: 1,
              },
            ],
          },
        ],
      },
    ],
  };
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [basic, summonTrap],
    playerOne: {
      hand: [codex],
      accessory: [{ card: summonTrap, faceDown: true, setOnTurn: 1 }],
      health: 10,
    },
    playerTwo: { hand: [basic] },
  });
  game.playerTwo.play(basic);
  game.playerOne.respond(summonTrap);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  const copy = Spec.fromState(structuredClone(game.state));
  for (let n = 0; n < 2; n++) {
    const choice = copy.state.pendingChoices[0];
    if (!choice) throw new Error("Missing entry choice");
    copy.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "yes",
    });
  }
  copy.resolveTriggerOrder();
  expect(copy.playerOne.zone(codex)).toBe("accessory");
  expect(copy.playerOne.ready(codex)).toBe(false);
  const healChoice = copy.state.pendingChoices[0];
  if (!healChoice || healChoice.kind !== "target") throw new Error("Missing heal choice");
  copy.run({
    type: "resolveChoice",
    playerId: healChoice.playerId,
    choiceId: healChoice.id,
    optionId: copy.playerOne.contender().instanceId,
  });
  expect(copy.playerOne.health()).toBe(11);
  expect(game.playerOne.zone(codex)).toBe("hand");
  expect(game.playerOne.health()).toBe(10);
});

it("Eldralore's unused white reduction expires when the turn ends", () => {
  const zephyrion = getCard("ac-ac6-080");
  const white: AcActionCard = {
    ...basic,
    id: "events-expiring-white",
    colors: ["white"],
    cost: { total: 1, pips: { white: 1 } },
  };
  const game = Spec.fromFixture({
    definitions: [white],
    playerOne: { clashground: [eldralore], clash: [zephyrion], hand: [white] },
  });
  const { playerOne: p1, playerTwo: p2 } = game;
  p1.activate(eldralore, 1);
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn();
  p1.turn("skip");
  expect(p1.playFail(white)).toContain("enough ready resources");
});

it("Clockwork Codex's payable Discover can be declined without engaging resources", () => {
  const mill: AcActionCard = {
    ...basic,
    id: "events-mill",
    effects: [{ type: "diminish", controller: "friendly", amount: 1 }],
  };
  const game = Spec.fromFixture({
    definitions: [mill, basic],
    playerOne: { hand: [mill], deck: [codex, basic], resource: [codex] },
  });
  const resource = game.playerOne.at(codex, "resource");
  game.playerOne.play(mill);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  const choice = game.state.pendingChoices[0];
  if (!choice || choice.kind !== "option") throw new Error("Missing Discover choice");
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: "no",
  });
  expect(game.playerOne.at(codex, "oblivion").zone).toBe("oblivion");
  expect(resource.ready).toBe(true);
});

it("Zhao Li draws on activation even if the Trap is later negated; Codex only watches resolution", () => {
  const zhao = getCard("ac-ac6-188");
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [basic, trap, negate],
    playerOne: {
      clash: [zhao],
      accessory: [codex, { card: trap, faceDown: true, setOnTurn: 1 }],
      health: 10,
    },
    playerTwo: { hand: [basic, negate] },
  });
  const { playerOne: p1, playerTwo: p2 } = game;
  p2.play(basic);
  p1.respond(trap);
  expect(p1.at(trap, "accessory").faceDown).toBe(false);
  expect(p1.handCount()).toBe(1);
  expect(game.state.cardsPlayedThisTurn["player-one"].accessory).toBeUndefined();
  p2.respond(negate);
  p1.passRound();
  expect(p1.ready(codex)).toBe(true);
  expect(p1.health()).toBe(10);
  expect(p1.handCount()).toBe(1);
});

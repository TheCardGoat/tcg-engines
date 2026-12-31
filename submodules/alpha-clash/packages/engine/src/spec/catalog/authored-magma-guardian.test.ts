import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const guardian = getCard("ac-ac4-011");
const contender: AcContenderCard = {
  id: "guardian-contender",
  name: "Kilimanjaro, Test Contender",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const otherContender: AcContenderCard = {
  ...contender,
  id: "guardian-other-contender",
  name: "Other Contender",
};
const cheap: AcActionCard = {
  id: "guardian-cheap",
  name: "Cheap card",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 3 },
  effects: [],
};
const costly: AcActionCard = {
  ...cheap,
  id: "guardian-costly",
  name: "Costly card",
  cost: { total: 4 },
};
const zero: AcActionCard = { ...cheap, id: "guardian-zero", name: "Zero card", cost: { total: 0 } };
const helper: AcClashCard = {
  id: "guardian-helper",
  name: "Helper",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 5,
  abilities: [
    {
      kind: "activated",
      text: "Banish a friendly Oblivion card",
      effects: [
        {
          type: "banish",
          target: { type: "card", controller: "friendly", zones: ["oblivion"], chosen: true },
        },
      ],
    },
    {
      kind: "activated",
      text: "Return a friendly Clash card",
      effects: [
        {
          type: "returnToHand",
          target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
        },
      ],
    },
    {
      kind: "activated",
      text: "Suppress a friendly Clash card",
      effects: [
        {
          type: "suppressAbilities",
          target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
        },
      ],
    },
    {
      kind: "activated",
      text: "Take control of a Clash card",
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          destination: "clash",
          target: {
            type: "card",
            controller: "opponent",
            zones: ["oblivion"],
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
  ],
};
const magnitude: AcClashCard = {
  ...helper,
  id: "guardian-magnitude",
  name: "Magnitude card",
  abilities: [
    {
      kind: "static",
      text: "Magnitude 2: +2/+0",
      condition: { type: "magnitudeAtLeast", value: 2 },
      statMod: { target: { type: "self" }, attack: 2 },
    },
  ],
};
function answer(game: Spec, optionId: string): void {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
function startGame(cards: readonly AcActionCard[] = [cheap, costly]): Spec {
  return Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [contender, cheap, costly, zero],
    playerOne: { contender, clash: [guardian], oblivion: cards },
    playerTwo: { contender: otherContender },
  });
}

it.each([cheap, costly, zero])(
  "Magma Guardian reads the banished card's initial cost and chooses either Contender: %s",
  (payment) => {
    for (const own of [false, true]) {
      const game = startGame([payment]);
      game.playerTwo.endTurn();
      answer(game, "yes");
      const card = game.playerOne.at(payment, "oblivion");
      answer(game, card.instanceId);
      expect(game.zone(card)).toBe("banished");
      expect(game.playerOne.health()).toBe(30);
      expect(game.playerTwo.health()).toBe(30);
      const choice = game.state.pendingChoices[0];
      if (!choice || choice.kind !== "target") throw new Error("Missing Contender choice");
      expect(choice.candidates).toHaveLength(2);
      answer(game, (own ? game.playerOne : game.playerTwo).contender().instanceId);
      expect((own ? game.playerOne : game.playerTwo).health()).toBe(
        30 - (payment.cost.total >= 4 ? 2 : 1),
      );
      expect((own ? game.playerTwo : game.playerOne).health()).toBe(30);
    }
  },
);

it("Declining the Guardian's offer does not banish or lose health", () => {
  const game = startGame();
  game.playerTwo.endTurn();
  answer(game, "no");
  expect(game.playerOne.at(cheap, "oblivion").zone).toBe("oblivion");
  expect(game.playerTwo.health()).toBe(30);
  expect(game.state.pendingChoices).toHaveLength(0);
});

it("An empty Oblivion cannot pay the Guardian's offer", () => {
  const game = startGame([]);
  game.playerTwo.endTurn();
  answer(game, "yes");
  expect(game.playerTwo.health()).toBe(30);
  expect(game.state.pendingChoices).toHaveLength(0);
});

it("Guardian triggers only at the start of its controller's turn", () => {
  const game = Spec.fromFixture({
    definitions: [cheap],
    playerOne: { clash: [guardian], oblivion: [cheap] },
  });
  game.playerOne.endTurn();
  expect(game.state.pendingChoices).toHaveLength(0);
});

it("The cost binding and Contender choice survive copying the match", () => {
  const game = startGame([costly]);
  game.playerTwo.endTurn();
  answer(game, "yes");
  answer(game, game.playerOne.at(costly, "oblivion").instanceId);
  const copy = Spec.fromState(structuredClone(game.state));
  answer(copy, copy.playerOne.contender().instanceId);
  expect(copy.playerOne.health()).toBe(28);
  expect(game.playerOne.health()).toBe(30);
  expect(game.state.pendingChoices).toHaveLength(1);
});

it("A guarded banish cannot pay the health-loss effect", () => {
  const guard: AcClashCard = {
    ...helper,
    id: "guardian-guard",
    abilities: [
      {
        kind: "static",
        text: "Protect Oblivion",
        moveGuard: {
          target: { type: "card", controller: "friendly", zones: ["oblivion"] },
          destinations: ["banished"],
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [costly, guard],
    playerOne: { clash: [guardian, guard], oblivion: [costly] },
  });
  game.playerTwo.endTurn();
  answer(game, "yes");
  answer(game, game.playerOne.at(costly, "oblivion").instanceId);
  expect(game.playerOne.at(costly, "oblivion").zone).toBe("oblivion");
  expect(game.playerTwo.health()).toBe(25);
  expect(game.state.pendingChoices).toHaveLength(0);
});

it.each([true, false])(
  "Banished cards add to all friendly Magnitude with a Kilimanjaro Contender: %s",
  (matching) => {
    const game = Spec.fromFixture({
      definitions: [contender, otherContender, helper, magnitude, cheap, costly],
      playerOne: {
        contender: matching ? contender : otherContender,
        clash: [guardian, helper, magnitude],
        oblivion: [cheap, costly],
      },
      playerTwo: { contender, clash: [magnitude] },
    });
    expect(game.playerOne.atk(magnitude)).toBe(3);
    expect(game.playerTwo.atk(magnitude)).toBe(1);
    game.playerOne.activate(helper, 0, game.playerOne.at(cheap, "oblivion"));
    expect(game.playerOne.atk(magnitude)).toBe(matching ? 3 : 1);
    game.playerOne.activate(helper, 0, game.playerOne.at(costly, "oblivion"));
    expect(game.playerOne.atk(magnitude)).toBe(matching ? 3 : 1);
    expect(game.playerTwo.atk(magnitude)).toBe(1);
  },
);

it.each(["return", "suppress"])("Guardian's Magnitude bonus ends when it is %s", (mode) => {
  const game = Spec.fromFixture({
    definitions: [contender, helper, magnitude, cheap, costly],
    playerOne: { contender, clash: [guardian, helper, magnitude], oblivion: [cheap, costly] },
  });
  game.playerOne.activate(helper, 0, game.playerOne.at(cheap, "oblivion"));
  expect(game.playerOne.atk(magnitude)).toBe(3);
  game.playerOne.activate(helper, mode === "return" ? 1 : 2, game.playerOne.at(guardian, "clash"));
  expect(game.playerOne.atk(magnitude)).toBe(1);
});

it("A borrowed Magnitude card uses its controller's zones, not its owner's Oblivion", () => {
  const game = Spec.fromFixture({
    definitions: [helper, magnitude, cheap],
    playerOne: { clash: [helper] },
    playerTwo: { oblivion: [magnitude, cheap, cheap] },
  });
  const victim = game.playerTwo.at(magnitude, "oblivion");
  game.playerOne.activate(helper, 3, victim);
  expect(game.playerOne.zone(victim)).toBe("clash");
  expect(game.playerOne.atk(victim)).toBe(1);
});

it("Multiple Magnitude modifiers do not count the same Banished card twice", () => {
  const modifier: AcClashCard = {
    ...helper,
    id: "guardian-zone-modifier",
    abilities: [
      {
        kind: "static",
        text: "Banished adds to Magnitude",
        additionalMagnitudeZones: ["banished"],
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [contender, helper, modifier, magnitude, cheap],
    playerOne: { contender, clash: [guardian, modifier, helper, magnitude], oblivion: [cheap] },
  });
  game.playerOne.activate(helper, 0, game.playerOne.at(cheap, "oblivion"));
  expect(game.playerOne.atk(magnitude)).toBe(1);
});

it("Guardian's Enter lets its controller choose a discard, then draws", () => {
  const game = Spec.fromFixture({
    definitions: [cheap, costly, zero],
    playerOne: {
      hand: [guardian, cheap, costly],
      resource: [cheap, cheap, cheap, cheap, cheap],
      deck: [zero],
    },
  });
  game.playerOne.play(guardian);
  game.playerTwo.passRound();
  expect(game.playerOne.at(zero, "deck").zone).toBe("deck");
  answer(game, game.playerOne.at(costly, "hand").instanceId);
  expect(game.playerOne.at(costly, "oblivion").zone).toBe("oblivion");
  expect(game.playerOne.at(cheap, "hand").zone).toBe("hand");
  expect(game.playerOne.at(zero, "hand").zone).toBe("hand");
  expect(game.state.discardedThisTurn["player-one"]).toBe(1);
});

it("Guardian's Enter draws even when no card can be discarded", () => {
  const game = Spec.fromFixture({
    definitions: [cheap, zero],
    playerOne: { hand: [guardian], resource: [cheap, cheap, cheap, cheap, cheap], deck: [zero] },
  });
  game.playerOne.play(guardian);
  game.playerTwo.passRound();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.at(zero, "hand").zone).toBe("hand");
  expect(game.state.discardedThisTurn["player-one"]).toBe(0);
});

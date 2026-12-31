import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcClashgroundCard,
  AcAccessoryCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const plague = getCard("ac-ac7-041");
const pestilence = getCard("ac-ac4-047");
const action: AcActionCard = {
  id: "contagion-action",
  name: "Action",
  cardType: "action",
  colors: ["green"],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "discard", controller: "opponent", amount: 1 }],
};
const ground: AcClashgroundCard = {
  id: "contagion-ground",
  name: "Ground",
  cardType: "clashground",
  colors: ["green"],
  cost: { total: 0 },
};
const ground2: AcClashgroundCard = { ...ground, id: "contagion-ground2", name: "Ground Two" };
const accessory: AcAccessoryCard = {
  id: "contagion-accessory",
  name: "Accessory",
  cardType: "accessory",
  colors: [],
  cost: { total: 0 },
  subtype: "relic",
};
const clash: AcClashCard = {
  id: "contagion-clash",
  name: "Clash",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 5,
};
function answer(game: Spec, optionId: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
function enter(
  card: typeof plague,
  hand: readonly (AcActionCard | AcClashCard | AcClashgroundCard | AcAccessoryCard)[] = [],
) {
  const game = Spec.fromFixture({
    definitions: [action, ground, ground2, accessory, clash],
    playerOne: { hand: [card], resource: [ground, ground, ground, ground, ground] },
    playerTwo: { hand, clash: [clash] },
  });
  game.playerOne.play(card);
  game.playerTwo.passRound();
  return game;
}
it.each([action, accessory, ground, clash])(
  "Pestilence binds health loss only to its chosen discard: %s",
  (payment) => {
    const game = enter(pestilence, [payment, ground2]);
    expect(game.state.pendingChoices[0]?.playerId).toBe("player-two");
    expect(game.playerTwo.health()).toBe(25);
    answer(game, game.playerTwo.at(payment, "hand").instanceId);
    expect(game.playerTwo.health()).toBe(payment.cardType === "clash" ? 25 : 22);
    expect(game.playerTwo.at(payment, "oblivion").zone).toBe("oblivion");
    expect(game.playerTwo.at(ground2, "hand").zone).toBe("hand");
  },
);
it("Pestilence cannot lose health when its opponent has no discard", () => {
  const game = enter(pestilence);
  expect(game.playerTwo.health()).toBe(25);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Pestilence ignores unrelated discards", () => {
  const game = Spec.fromFixture({
    definitions: [action, ground],
    playerOne: { clash: [pestilence], hand: [action] },
    playerTwo: { hand: [ground] },
  });
  game.playerOne.play(action);
  game.playerTwo.passRound();
  expect(game.playerTwo.health()).toBe(25);
});
it.each([true, false])(
  "Pestilence offers its Enter instructions only with an open Portal: %s",
  (open) => {
    const game = Spec.fromFixture({
      activePlayer: "player-two",
      definitions: [action, ground],
      playerOne: { clash: [pestilence] },
      playerTwo: { hand: [action, ground] },
    });
    game.state.portalOpen = open;
    game.playerTwo.endTurn();
    if (!open) {
      expect(game.state.pendingChoices).toHaveLength(0);
      return;
    }
    answer(game, "yes");
    const copy = Spec.fromState(structuredClone(game.state));
    answer(copy, copy.playerTwo.at(action, "hand").instanceId);
    expect(copy.playerTwo.health()).toBe(22);
    expect(game.playerTwo.health()).toBe(25);
    expect(copy.playerOne.zone(pestilence)).toBe("clash");
  },
);
it("Pestilence can decline its Portal offer", () => {
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [action],
    playerOne: { clash: [pestilence] },
    playerTwo: { hand: [action] },
  });
  game.state.portalOpen = true;
  game.playerTwo.endTurn();
  answer(game, "no");
  expect(game.playerTwo.handCount()).toBe(1);
  expect(game.playerTwo.health()).toBe(25);
});
it.each(["oblivion", "opponent turn"])("Pestilence cannot offer its replay in %s", (mode) => {
  const game = Spec.fromFixture({
    activePlayer: mode === "oblivion" ? "player-two" : "player-one",
    playerOne: mode === "oblivion" ? { oblivion: [pestilence] } : { clash: [pestilence] },
  });
  game.state.portalOpen = true;
  (mode === "oblivion" ? game.playerTwo : game.playerOne).endTurn();
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Plagueholme chooses a Clashground discard before a copied target choice", () => {
  const game = Spec.fromFixture({
    definitions: [action, ground, ground2, clash],
    playerOne: { hand: [plague, ground, ground2, action], resource: [ground, ground, ground] },
    playerTwo: { clash: [clash] },
  });
  game.playerOne.play(plague);
  game.playerTwo.passRound();
  answer(game, "yes");
  const choice = game.state.pendingChoices[0];
  if (!choice || choice.kind !== "target") throw new Error("Missing discard");
  expect(choice.candidates).toHaveLength(2);
  expect(choice.candidates).not.toContain(game.playerOne.at(action, "hand").instanceId);
  answer(game, game.playerOne.at(ground2, "hand").instanceId);
  expect(game.playerOne.at(ground, "hand").zone).toBe("hand");
  const copy = Spec.fromState(structuredClone(game.state));
  answer(copy, copy.playerTwo.at(clash, "clash").instanceId);
  expect(copy.playerTwo.atk(clash)).toBe(2);
  expect(copy.playerTwo.dfn(clash)).toBe(4);
  expect(game.playerTwo.atk(clash)).toBe(3);
  copy.playerOne.endTurn();
  expect(copy.playerTwo.atk(clash)).toBe(3);
  expect(copy.playerTwo.dfn(clash)).toBe(5);
});
it.each(["decline", "no ground"])("Plagueholme gives no debuff with %s", (mode) => {
  const game = Spec.fromFixture({
    definitions: [action, ground, clash],
    playerOne: {
      hand: mode === "decline" ? [plague, ground] : [plague, action],
      resource: [ground, ground, ground],
    },
    playerTwo: { clash: [clash] },
  });
  game.playerOne.play(plague);
  game.playerTwo.passRound();
  answer(game, mode === "decline" ? "no" : "yes");
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerTwo.atk(clash)).toBe(3);
});

it("Explicit Oblivion start-of-turn abilities still trigger", () => {
  const trugg = getCard("ac-ac3-016");
  const game = Spec.fromFixture({ activePlayer: "player-two", playerOne: { oblivion: [trugg] } });
  game.playerTwo.endTurn();
  answer(game, "yes");
  expect(game.playerOne.zone(trugg)).toBe("banished");
  expect(game.state.portalOpen).toBe(true);
});

it.each([true, false])(
  "Plagueholme grants the Obstruct trigger to either player's non-token Harbinger: %s",
  (own) => {
    const harbinger: AcClashCard = { ...clash, id: "plague-harbinger", affiliation: "harbinger" };
    const game = Spec.fromFixture({
      activePlayer: own ? "player-two" : "player-one",
      definitions: [harbinger, clash],
      playerOne: { clashground: [plague], clash: [own ? harbinger : clash] },
      playerTwo: { clash: [own ? clash : harbinger] },
    });
    const defender = own ? game.playerOne : game.playerTwo;
    const attacker = own ? game.playerTwo : game.playerOne;
    expect(defender.dfn(harbinger)).toBe(own ? 6 : 5);
    attacker.attack(clash, defender.contender());
    defender.passRound();
    defender.obstruct([harbinger]);
    expect(defender.atk(harbinger)).toBe(4);
    expect(defender.dfn(harbinger)).toBe(own ? 7 : 6);
    game.clashToDamage();
    expect(defender.atk(harbinger)).toBe(3);
  },
);
it("Plagueholme's defense aura includes Harbinger tokens but its Obstruct grant excludes them", () => {
  const maker: AcActionCard = {
    ...action,
    id: "plague-maker",
    effects: [
      {
        type: "createTokens",
        amount: 1,
        token: {
          name: "Harbinger Token",
          cardType: "clash",
          affiliation: "harbinger",
          attack: 3,
          defense: 5,
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [maker, clash],
    playerOne: { hand: [maker], clashground: [plague] },
    playerTwo: { clash: [clash] },
  });
  game.playerOne.play(maker);
  game.playerTwo.passRound();
  const token = Object.values(game.state.cards).find((card) => card.isToken);
  if (!token) throw new Error("Missing token");
  expect(game.playerOne.dfn(token)).toBe(6);
  game.playerOne.endTurn();
  game.playerTwo.passRound();
  game.playerTwo.attack(clash, game.playerOne.contender());
  game.playerOne.passRound();
  game.playerOne.obstruct([token]);
  expect(game.playerOne.atk(token)).toBe(3);
  expect(game.playerOne.dfn(token)).toBe(6);
});

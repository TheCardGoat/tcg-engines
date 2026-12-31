import { blue } from "../nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const mend = getCard("ac-ac2-072"),
  fighting = getCard("ac-ac2-078");
const hero: AcContenderCard = {
  id: "mend-haven",
  name: "Haven, Test",
  cardType: "contender",
  colors: ["blue"],
  health: 30,
  attack: 1,
  defense: 0,
};
const body: AcClashCard = {
  id: "mend-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const resource: AcActionCard = {
  id: "mend-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const drawCard: AcActionCard = { ...resource, id: "mend-draw", name: "Draw Card" };
function setup(contender = hero, card = fighting) {
  return Spec.fromFixture({
    definitions: [contender, hero, body, resource, drawCard],
    playerOne: {
      health: 20,
      contender,
      clash: [body],
      hand: [card],
      resource: [resource, blue],
      deck: [drawCard, resource, resource],
    },
    playerTwo: { health: 20, contender: hero, clash: [body], deck: [resource] },
  });
}
function settle(game: Spec) {
  for (let n = 0; n < 20 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function buff(contender = hero) {
  const game = setup(contender);
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  return game;
}
it.each(["friendly", "opposing"])(
  "Mend gives three health to the %s selected Contender",
  (side) => {
    const game = setup(hero, mend);
    const selected = side === "friendly" ? game.playerOne : game.playerTwo;
    game.playerOne.play(mend, selected.contender());
    settle(game);
    expect(game.state.players[selected.playerId].health).toBe(23);
    expect(game.state.players[side === "friendly" ? "player-two" : "player-one"].health).toBe(20);
  },
);
it("Mend rejects Clash targets and a missing target before payment", () => {
  const game = setup(hero, mend);
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(mend, game.playerOne.at(body, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
  expect(game.playerOne.playFail(mend)).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Mend retains the chosen opposing Contender in a copied Standby", () => {
  const original = setup(hero, mend);
  original.playerOne.play(mend, original.playerTwo.contender());
  const copy = Spec.fromState(structuredClone(original.state));
  settle(copy);
  expect(copy.state.players["player-two"].health).toBe(23);
  expect(original.state.players["player-two"].health).toBe(20);
});
it.each(["contender", "clash"])(
  "No More Fighting protects the friendly %s and draws exactly two cards",
  (kind) => {
    const game = buff();
    const target =
      kind === "contender" ? game.playerOne.contender() : game.playerOne.at(body, "clash");
    const defense = game.playerOne.dfn(target);
    game.playerOne.playAndResolve(fighting, target);
    expect(game.playerOne.dfn(target)).toBe(defense + 3);
    expect(game.playerOne.handCount()).toBe(2);
    expect(game.playerOne.hand(drawCard).zone).toBe("hand");
    expect(
      Object.values(game.state.cards).filter(
        (card) => card.controller === "player-one" && card.zone === "deck",
      ),
    ).toHaveLength(1);
    game.clashToDamage();
    expect(game.playerOne.dfn(target)).toBe(defense);
  },
);
it.each([
  { ...hero, id: "mend-red", colors: ["red"] as const },
  { ...hero, id: "mend-other", name: "Other" },
])("No More Fighting requires both blue color and Haven name", (contender) => {
  const game = buff(contender);
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(fighting, game.playerOne.at(body, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("No More Fighting rejects an opposing target without drawing", () => {
  const game = buff();
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(fighting, game.playerTwo.contender())).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("No More Fighting ends its defense bonus if the Clash is negated", () => {
  const cancel: AcActionCard = {
    ...resource,
    id: "mend-cancel",
    name: "Cancel",
    subtype: "clash-buff",
    effects: [{ type: "negateAttack" }],
  };
  const game = Spec.fromFixture({
    definitions: [hero, body, resource, drawCard, cancel],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [fighting],
      resource: [blue],
      deck: [drawCard, drawCard],
    },
    playerTwo: { hand: [cancel] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  game.playerOne.playAndResolve(fighting, game.playerOne.at(body, "clash"));
  expect(game.state.clash?.step).toBe("defenderBuff");
  game.playerTwo.playAndResolve(cancel);
  settle(game);
  expect(game.state.clash).toBeNull();
  expect(game.playerOne.dfn(body)).toBe(8);
  expect(game.playerOne.handCount()).toBe(2);
});

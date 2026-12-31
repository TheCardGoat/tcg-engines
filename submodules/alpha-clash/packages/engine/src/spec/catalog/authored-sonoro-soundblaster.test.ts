import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const sonoro = getCard("ac-ac4-050");
if (sonoro.cardType !== "clash") throw new Error("Expected Sonoro Clash");
const hero: AcContenderCard = {
  id: "sound-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "sound-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const other: AcClashCard = { ...body, id: "sound-other", name: "Other" };
const engage: AcActionCard = {
  id: "sound-engage",
  name: "Engage",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [{ type: "engage", target: { type: "card", cardTypes: ["clash"], chosen: true } }],
};
const self: AcClashCard = {
  ...sonoro,
  id: "sound-self",
  abilities: [
    ...(sonoro.abilities ?? []),
    {
      kind: "activated",
      text: "Engage itself by effect",
      phase: "primary",
      effects: [{ type: "engage", target: { type: "self" } }],
    },
  ],
};
const cost: AcClashCard = {
  ...sonoro,
  id: "sound-cost",
  abilities: [
    ...(sonoro.abilities ?? []),
    {
      kind: "activated",
      text: "Pay engage cost",
      phase: "primary",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [],
    },
  ],
};
function setup(
  activePlayer: "player-one" | "player-two" = "player-one",
  card = sonoro,
  ready = true,
) {
  return Spec.fromFixture({
    activePlayer,
    definitions: [hero, body, other, engage, self, cost],
    playerOne: {
      contender: hero,
      clash: [{ card, ready }, { card: body, ready: false }, other],
      hand: [engage, engage],
    },
    playerTwo: { contender: hero, clash: [{ card: body, ready: false }], hand: [engage] },
  });
}
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
it("Soundblaster can ready only another friendly Clash after a friendly engage effect", () => {
  const game = setup();
  game.playerOne.playAndResolve(engage, sonoro);
  answer(game, "yes");
  const c = game.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected target");
  expect(c.candidates).not.toContain(game.playerOne.at(sonoro, "clash").instanceId);
  expect(c.candidates).not.toContain(game.playerTwo.at(body, "clash").instanceId);
  const target = game.playerOne.at(body, "clash");
  answer(game, target.instanceId);
  expect(target.ready).toBe(true);
  expect(game.playerOne.at(sonoro, "clash").ready).toBe(false);
});
it("Soundblaster can decline the ready effect", () => {
  const game = setup();
  game.playerOne.playAndResolve(engage, sonoro);
  answer(game, "no");
  expect(game.playerOne.at(body, "clash").ready).toBe(false);
});
it("Opponent's engage effect does not trigger Soundblaster", () => {
  const game = setup("player-two");
  game.playerTwo.playAndResolve(engage, game.playerOne.at(sonoro, "clash"));
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Engaging an already engaged Soundblaster creates no event", () => {
  const game = setup("player-one", sonoro, false);
  game.playerOne.playAndResolve(engage, sonoro);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Engaging another friendly Clash does not trigger Soundblaster", () => {
  const game = setup();
  game.playerOne.playAndResolve(engage, other);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Soundblaster's attack engagement does not trigger its effect", () => {
  const game = setup();
  game.playerOne.attack(sonoro, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.at(body, "clash").ready).toBe(false);
});
it("A Soundblaster self-engage effect is not another card's effect", () => {
  const game = setup("player-one", self);
  game.playerOne.activate(self, 1);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.at(self, "clash").ready).toBe(false);
});
it("A Soundblaster engage cost is not an engage effect", () => {
  const game = setup("player-one", cost);
  game.playerOne.activate(cost, 1);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.at(cost, "clash").ready).toBe(false);
});
it("Copied Soundblaster ready selection preserves its chosen card", () => {
  const game = setup();
  game.playerOne.playAndResolve(engage, sonoro);
  answer(game, "yes");
  const copy = Spec.fromState(structuredClone(game.state));
  const id = game.playerOne.at(body, "clash").instanceId;
  answer(game, id);
  answer(copy, id);
  expect(copy.state).toEqual(game.state);
});

import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../../testing/index.ts";
import { drainChoices, resolveTargetChoice } from "./helpers.ts";

const heal: AcActionCard = {
  id: "test-health-action",
  name: "Healing Action",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [
    {
      type: "gainHealth",
      controller: "friendly",
      target: { type: "contender", controller: "any", chosen: true },
      amount: 3,
    },
  ],
};
const healer: AcClashCard = {
  id: "test-health-clash",
  name: "Healing Clash",
  cardType: "clash",
  colors: ["white"],
  cost: { total: 0 },
  attack: 1,
  defense: 1,
  abilities: [
    {
      kind: "activated",
      text: "Gain three health.",
      effects: [{ type: "gainHealth", controller: "friendly", amount: 3 }],
    },
  ],
};

it("Celestial Restoration: accepts an Action heal, engages, and readies exactly the chosen resource", () => {
  const restoration = getCard("ac-ac7-094");
  const game = Spec.fromFixture({
    definitions: [heal],
    playerOne: {
      health: 20,
      accessory: [restoration],
      hand: [heal],
      resource: [
        { card: restoration, ready: false },
        { card: restoration, ready: false },
      ],
    },
  });
  const { playerOne: p1, playerTwo: p2 } = game;
  const resources = game
    .instances(restoration, p1.playerId)
    .filter((card) => card.zone === "resource");
  p1.play(heal, p1.contender());
  p2.passRound();
  expect(p1.health()).toBe(23);
  drainChoices(game, "yes");
  resolveTargetChoice({ game, p1, p2 }, resources[1]);
  expect(p1.ready(p1.at(restoration, "accessory"))).toBe(false);
  expect(p1.ready(resources[1])).toBe(true);
  expect(p1.ready(resources[0])).toBe(false);
});

it.each(["opponent", "capped"] as const)(
  "Celestial Restoration: ignores an Action heal that is %s",
  (mode) => {
    const restoration = getCard("ac-ac7-094");
    const game = Spec.fromFixture({
      definitions: [heal],
      playerOne: {
        accessory: [restoration],
        hand: [heal],
        resource: [{ card: restoration, ready: false }],
      },
      playerTwo: { health: 20 },
    });
    const p1 = game.playerOne;
    p1.play(heal, mode === "opponent" ? game.playerTwo.contender() : p1.contender());
    game.playerTwo.passRound();
    expect(game.state.pendingChoices).toHaveLength(0);
    expect(p1.ready(p1.at(restoration, "accessory"))).toBe(true);
    expect(p1.ready(p1.at(restoration, "resource"))).toBe(false);
  },
);

it("Celestial Restoration: a Clash ability heal is not an Action heal", () => {
  const restoration = getCard("ac-ac7-094");
  const game = Spec.fromFixture({
    definitions: [healer],
    playerOne: { health: 20, clash: [healer], accessory: [restoration] },
  });
  game.playerOne.activate(healer);
  expect(game.playerOne.health()).toBe(23);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.ready(restoration)).toBe(true);
});

it("Claire's Apartment: an opponent's health gain does not grant its controller a buff", () => {
  const apartment = getCard("ac-ac3-058");
  const game = Spec.fromFixture({
    definitions: [heal, healer],
    playerOne: { hand: [heal], clashground: [apartment], clash: [healer] },
    playerTwo: { health: 20 },
  });
  game.playerOne.play(heal, game.playerTwo.contender());
  game.playerTwo.passRound();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.atk(healer)).toBe(healer.attack);
});

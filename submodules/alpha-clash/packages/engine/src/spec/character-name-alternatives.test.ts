import { expect, it } from "vite-plus/test";
import { action, clashCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const webber = clashCard({
  id: "character-alternatives-webber",
  name: "Different Title",
  characterName: "Webber - Elite",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 6,
});
const edwards = clashCard({
  ...webber,
  affiliation: "alpha",
  id: "character-alternatives-edwards",
  name: "Another Title",
  characterName: "Edwards",
});
const impostor = clashCard({
  ...webber,
  affiliation: "alpha",
  id: "character-alternatives-impostor",
  name: "Webber and Edwards",
  characterName: "Impostor",
});
const buff = action({
  id: "character-alternatives-buff",
  name: "Buff",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        zones: ["clash"],
        controller: "friendly",
        characterNames: ["Webber", "Edwards"],
      },
      attack: 2,
      duration: "endOfTurn",
    },
  ],
});
it("character-name alternatives agree for effects, static recipients, and static counts", () => {
  const source = clashCard({
    ...webber,
    affiliation: "alpha",
    id: "character-alternatives-source",
    name: "Source",
    characterName: "Source",
    abilities: [
      {
        kind: "static",
        text: "Give Webber and Edwards +1 attack",
        statMod: {
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            characterNames: ["Webber", "Edwards"],
          },
          attack: 1,
        },
      },
      {
        kind: "static",
        text: "Gain attack for each Webber or Edwards",
        statMod: {
          target: { type: "self" },
          attack: {
            type: "count",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["clash"],
              characterNames: ["Webber", "Edwards"],
            },
          },
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [source, webber, edwards, impostor, buff],
    playerOne: { clash: [source, webber, edwards, impostor], hand: [buff] },
    playerTwo: { clash: [webber] },
  });
  expect(g.playerOne.atk(source)).toBe(3);
  expect(g.playerOne.atk(webber)).toBe(2);
  expect(g.playerOne.atk(edwards)).toBe(2);
  expect(g.playerOne.atk(impostor)).toBe(1);
  expect(g.playerTwo.atk(webber)).toBe(1);
  g.playerOne.play(buff);
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
  expect(g.playerOne.atk(webber)).toBe(4);
  expect(g.playerOne.atk(edwards)).toBe(4);
  expect(g.playerOne.atk(impostor)).toBe(1);
  expect(g.playerOne.atk(source)).toBe(3);
});

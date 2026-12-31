import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { effectiveKeywords } from "../../state.ts";
const black: AcActionCard = {
  id: "moxie-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const white: AcActionCard = { ...black, id: "moxie-white", name: "White", colors: ["white"] };
const weapon: AcAccessoryCard = {
  id: "moxie-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 2, pips: { black: 1 } },
  attachCost: { green: 2 },
};
const cw: AcAccessoryCard = {
  ...weapon,
  id: "moxie-cw",
  name: "Contender Weapon",
  subtype: "contender-weapon",
  attachCost: {},
};
const trap: AcAccessoryCard = {
  id: "moxie-trap",
  name: "Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: ["black"],
  cost: { total: 1, pips: { black: 1 } },
  counterTags: ["counter-play"],
  effects: [],
};
function answer(game: Spec, id: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
function setup(
  id: string,
  weapons: readonly AcAccessoryCard[] = [weapon, weapon],
  blacks = 4,
  whites = 3,
) {
  const moxie = getCard(id);
  const game = Spec.fromFixture({
    definitions: [black, white, weapon, cw, trap],
    playerOne: {
      hand: [moxie],
      accessory: weapons,
      resource: [
        ...Array.from({ length: blacks }, () => black),
        ...Array.from({ length: whites }, () => white),
      ],
      deck: [black, white],
    },
  });
  return { game, moxie };
}
it.each(["ac-ac1-011", "ac-ac1-012"])(
  "%s reduces one black pip and total cost with two unattached Weapons",
  (id) => {
    const { game, moxie } = setup(id);
    game.playerOne.play(moxie);
    game.playerTwo.passRound();
    answer(game, "no");
    expect(effectiveKeywords(game.state, game.playerOne.at(moxie, "clash").instanceId)).toContain(
      "flight",
    );
    expect(
      Object.values(game.state.cards).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(0);
  },
);
it("One Weapon does not reduce Moxie's cost", () => {
  const { game, moxie } = setup("ac-ac1-011", [weapon]);
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(moxie)).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("The reduced cost still needs four black resources", () => {
  const { game, moxie } = setup("ac-ac1-011", [weapon, weapon], 3, 4);
  expect(game.playerOne.playFail(moxie)).toBeTruthy();
});
it("Unattached Contender Weapons count for the discount", () => {
  const { game, moxie } = setup("ac-ac1-011", [cw, cw]);
  game.playerOne.play(moxie);
  game.playerTwo.passRound();
  answer(game, "no");
  expect(game.playerOne.at(moxie, "clash")).toBeDefined();
});
it("An attached Contender Weapon does not count for the discount", () => {
  const { game, moxie } = setup("ac-ac1-011", [cw, cw]);
  game.playerOne.attach(cw, game.playerOne.contender());
  expect(game.playerOne.playFail(moxie)).toBeTruthy();
});
it.each(["ac-ac1-011", "ac-ac1-012"])(
  "%s chooses a free Weapon attachment after entering play",
  (id) => {
    const { game, moxie } = setup(id);
    game.playerOne.play(moxie);
    game.playerTwo.passRound();
    answer(game, "yes");
    const chosen = game.playerOne.at(weapon, "accessory");
    answer(game, chosen.instanceId);
    expect(chosen.attachedTo).toBe(game.playerOne.at(moxie, "clash").instanceId);
    expect(chosen.zone).toBe("clash");
  },
);
it("Moxie does not offer a Contender Weapon for attachment to her Clash card", () => {
  const { game, moxie } = setup("ac-ac1-011", [cw, weapon]);
  game.playerOne.play(moxie);
  game.playerTwo.passRound();
  answer(game, "yes");
  const choice = game.state.pendingChoices[0];
  if (choice.kind !== "target") throw new Error("Expected targets");
  expect(choice.candidates).not.toContain(game.playerOne.at(cw, "accessory").instanceId);
  answer(game, game.playerOne.at(weapon, "accessory").instanceId);
});
it("Moxie's new attachment choice survives copying", () => {
  const { game, moxie } = setup("ac-ac1-011");
  game.playerOne.play(moxie);
  game.playerTwo.passRound();
  answer(game, "yes");
  const copy = Spec.fromState(structuredClone(game.state));
  const chosen = copy.playerOne.at(weapon, "accessory");
  answer(copy, chosen.instanceId);
  expect(chosen.attachedTo).toBe(copy.playerOne.at(moxie, "clash").instanceId);
});
it("Moxie's Trap discount removes a black activation pip", () => {
  const moxie = getCard("ac-ac1-011");
  const game = Spec.fromFixture({
    definitions: [trap, black],
    activePlayer: "player-two",
    playerOne: { clash: [moxie], accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }] },
    playerTwo: { hand: [black] },
  });
  game.playerTwo.play(black);
  game.playerOne.respond(trap);
  game.playerTwo.passRound();
  expect(game.playerOne.at(trap, "oblivion")).toBeDefined();
});
it("Moxie does not discount a Weapon play", () => {
  const moxie = getCard("ac-ac1-011");
  const game = Spec.fromFixture({
    definitions: [weapon, black],
    playerOne: { clash: [moxie], hand: [weapon], resource: [black] },
  });
  expect(game.playerOne.playFail(weapon)).toBeTruthy();
});

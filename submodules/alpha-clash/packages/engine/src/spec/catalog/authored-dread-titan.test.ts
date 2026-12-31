import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcEffect } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const titan = getCard("ac-ac6-175");
const resource: AcActionCard = {
  id: "titan-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black", "green"],
  cost: { total: 0 },
  effects: [],
};
const helper: AcClashCard = {
  id: "titan-helper",
  name: "Helper",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 5,
};
const thragor = {
  ...helper,
  id: "titan-thragor",
  name: "Thragor, Helper",
  characterName: "Thragor",
};
const cadavros = {
  ...helper,
  id: "titan-cadavros",
  name: "Cadavros, Helper",
  characterName: "Cadavros",
};
const selector = { type: "card", controller: "any", zones: ["oblivion"], chosen: true } as const;
function spell(id: string, effects: readonly AcEffect[]): AcActionCard {
  return { ...resource, id, name: id, effects };
}
function answer(game: Spec, optionId: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
it.each([9, 8])("Dread Titan plays only from Oblivion and must pay its full cost: %s", (count) => {
  const game = Spec.fromFixture({
    definitions: [resource],
    playerOne: { oblivion: [titan], resource: Array.from({ length: count }, () => resource) },
  });
  if (count === 8) {
    const before = structuredClone(game.state);
    expect(game.playerOne.playFromOblivionFail(titan)).toBeTruthy();
    expect(game.state).toEqual(before);
    return;
  }
  const played = game.playerOne.playFromOblivion(titan);
  game.playerTwo.passRound();
  expect(game.zone(played)).toBe("clash");
  expect(game.atk(played)).toBe(2);
  expect(game.dfn(played)).toBe(2);
});
it("Dread Titan rejects hand play before charging resources", () => {
  const game = Spec.fromFixture({
    definitions: [resource],
    playerOne: { hand: [titan], resource: Array.from({ length: 9 }, () => resource) },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(titan)).toContain("hand");
  expect(game.state).toEqual(before);
});
it.each(["both", "one", "opponent", "oblivion"])(
  "Dread Titan's BG discount requires both controlled names in play: %s",
  (mode) => {
    const game = Spec.fromFixture({
      definitions: [resource, thragor, cadavros],
      playerOne: {
        oblivion: mode === "oblivion" ? [titan, thragor, cadavros] : [titan],
        clash: mode === "both" ? [thragor, cadavros] : mode === "one" ? [thragor] : [],
        resource: Array.from({ length: 7 }, () => resource),
      },
      playerTwo: { clash: mode === "opponent" ? [thragor, cadavros] : [] },
    });
    if (mode !== "both") {
      expect(game.playerOne.playFromOblivionFail(titan)).toBeTruthy();
      return;
    }
    game.playerOne.playFromOblivion(titan);
    game.playerTwo.passRound();
    expect(game.playerOne.zone(titan)).toBe("clash");
    expect(
      Object.values(game.state.cards).filter((card) => card.zone === "resource" && !card.ready),
    ).toHaveLength(7);
  },
);
it("The BG discount retains two black and one green required resources", () => {
  const green = { ...resource, id: "titan-green", colors: ["green"] as const };
  const black = { ...resource, id: "titan-black", colors: ["black"] as const };
  for (const enoughBlack of [false, true]) {
    const game = Spec.fromFixture({
      definitions: [green, black, thragor, cadavros],
      playerOne: {
        clash: [thragor, cadavros],
        oblivion: [titan],
        resource: enoughBlack
          ? [black, black, green, green, green, green, green]
          : [black, green, green, green, green, green, green],
      },
    });
    if (enoughBlack) {
      game.playerOne.playFromOblivion(titan);
      game.playerTwo.passRound();
      expect(game.playerOne.zone(titan)).toBe("clash");
    } else expect(game.playerOne.playFromOblivionFail(titan)).toBeTruthy();
  }
});
it("The owner's chosen effects can target its protected Oblivion", () => {
  const banish = spell("titan-own-banish", [{ type: "banish", target: selector }]);
  const game = Spec.fromFixture({
    definitions: [banish, helper],
    playerOne: { hand: [banish], oblivion: [titan, helper] },
  });
  game.playerOne.play(banish, game.playerOne.at(helper, "oblivion"));
  game.playerTwo.passRound();
  expect(game.playerOne.zone(helper)).toBe("banished");
});
it("Opposing declared targets in a protected Oblivion reject atomically", () => {
  const banish = spell("titan-enemy-banish", [{ type: "banish", target: selector }]);
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [banish, helper],
    playerOne: { oblivion: [titan, helper] },
    playerTwo: { hand: [banish] },
  });
  for (const card of [titan, helper]) {
    const before = structuredClone(game.state);
    expect(game.playerTwo.playFail(banish, game.playerOne.at(card, "oblivion"))).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it.each(["oblivion", "hand", "clash"])(
  "Chosen protection is active only with Dread Titan in Oblivion: %s",
  (zone) => {
    const choose = spell("titan-choose", [
      {
        type: "chooseTarget",
        target: { ...selector, chosen: false },
        effects: [{ type: "banish", target: selector }],
      },
    ]);
    const game = Spec.fromFixture({
      activePlayer: "player-two",
      definitions: [choose, helper],
      playerOne: { [zone]: [titan], oblivion: zone === "oblivion" ? [titan, helper] : [helper] },
      playerTwo: { hand: [choose], oblivion: [helper] },
    });
    game.playerTwo.play(choose);
    game.playerOne.passRound();
    const choice = game.state.pendingChoices[0];
    if (!choice || choice.kind !== "target") throw new Error("Missing choice");
    const own = game.playerOne.at(helper, "oblivion");
    expect(choice.candidates.includes(own.instanceId)).toBe(zone !== "oblivion");
    expect(choice.candidates).toContain(game.playerTwo.at(helper, "oblivion").instanceId);
  },
);
it("Untargeted banish can affect protected cards and removes protection", () => {
  const sweep = spell("titan-untargeted", [
    { type: "banish", target: { ...selector, chosen: false, controller: "opponent" } },
  ]);
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [sweep, helper],
    playerOne: { oblivion: [titan, helper] },
    playerTwo: { hand: [sweep] },
  });
  game.playerTwo.play(sweep);
  game.playerOne.passRound();
  expect(game.playerOne.zone(titan)).toBe("banished");
  expect(game.playerOne.zone(helper)).toBe("banished");
});
it.each(["hand", "oblivion", "deck"])("Dread Titan cannot be put into play from %s", (zone) => {
  const put = spell("titan-put", [
    {
      type: "tutor",
      controller: "friendly",
      destination: "clash",
      target: {
        type: "card",
        controller: "friendly",
        zones: [zone as "hand" | "oblivion" | "deck"],
        nameIncludes: "Dread Titan",
      },
    },
  ]);
  const game = Spec.fromFixture({
    definitions: [put],
    playerOne: {
      hand: zone === "hand" ? [titan, put] : [put],
      ...(zone === "oblivion" ? { oblivion: [titan] } : {}),
      ...(zone === "deck" ? { deck: [titan] } : {}),
    },
  });
  const card = game.playerOne.at(titan, zone as "hand" | "oblivion" | "deck");
  const deckBefore = [...game.state.deckOrder["player-one"]];
  game.playerOne.play(put);
  game.playerTwo.passRound();
  expect(game.zone(card)).toBe(zone);
  expect(game.state.deckOrder["player-one"]).toEqual(deckBefore);
});
it("A selected put cannot bypass Dread Titan's restriction", () => {
  const put = spell("titan-selected-put", [
    {
      type: "chooseTarget",
      target: { type: "card", controller: "friendly", zones: ["oblivion"] },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          destination: "clash",
          target: { type: "card", controller: "friendly", zones: ["oblivion"], chosen: true },
        },
      ],
    },
  ]);
  const game = Spec.fromFixture({
    definitions: [put],
    playerOne: { hand: [put], oblivion: [titan] },
  });
  game.playerOne.play(put);
  game.playerTwo.passRound();
  answer(game, game.playerOne.at(titan, "oblivion").instanceId);
  expect(game.playerOne.zone(titan)).toBe("oblivion");
});
it("A reveal puts an eligible Clash into play and leaves Dread Titan in the remainder", () => {
  const put = spell("titan-reveal", [
    {
      type: "revealTop",
      controller: "friendly",
      count: 2,
      pick: { target: { type: "card", cardTypes: ["clash"] }, destination: "clash", amount: 1 },
      remainder: "bottomOfDeck",
    },
  ]);
  const game = Spec.fromFixture({
    definitions: [put, helper],
    playerOne: { hand: [put], deck: [titan, helper] },
  });
  game.playerOne.play(put);
  game.playerTwo.passRound();
  expect(game.playerOne.zone(titan)).toBe("deck");
  expect(game.playerOne.zone(helper)).toBe("clash");
  expect(game.state.deckOrder["player-one"]).toEqual([game.playerOne.at(titan, "deck").instanceId]);
});
it("Normal static buffs do not become active from Oblivion", () => {
  const buff: AcClashCard = {
    ...helper,
    id: "titan-buff",
    abilities: [
      {
        kind: "static",
        text: "Friendly Clash cards get +1/+1",
        statMod: {
          target: { type: "card", cardTypes: ["clash"], controller: "friendly" },
          attack: 1,
          defense: 1,
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [buff, helper],
    playerOne: { oblivion: [titan, buff], clash: [helper] },
  });
  expect(game.playerOne.atk(helper)).toBe(1);
  expect(game.playerOne.dfn(helper)).toBe(5);
});

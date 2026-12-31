import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const juggernaut = getCard("ac-ac7-021");
const helper: AcClashCard = {
  id: "juggernaut-helper",
  name: "Helper",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 5,
};
const other: AcClashCard = { ...helper, id: "juggernaut-other", name: "Other" };
const unrivaled: AcClashCard = {
  ...helper,
  id: "juggernaut-unrivaled",
  name: "Unrivaled",
  keywords: ["unrivaled"],
};
const action: AcActionCard = {
  id: "juggernaut-action",
  name: "Action",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const contender: AcContenderCard = {
  id: "juggernaut-contender",
  name: "Contender",
  cardType: "contender",
  colors: [],
  attack: 0,
  defense: 0,
  health: 30,
};
function answer(game: Spec, optionId: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
function search(symbols: AcContenderCard["symbols"] = ["discarded"]) {
  const hero = { ...contender, id: "juggernaut-hero", symbols };
  const game = Spec.fromFixture({
    definitions: [hero, contender, helper, other, unrivaled, action],
    playerOne: { contender: hero, clash: [juggernaut], deck: [helper, action, unrivaled, other] },
    playerTwo: { contender },
  });
  game.playerOne.attack(juggernaut, game.playerTwo.contender());
  return game;
}
it.each(["sentinel", "discarded"] as const)(
  "Juggernaut searches a chosen non-Unrivaled Clash with %s",
  (symbol) => {
    const game = search([symbol]);
    answer(game, "0");
    const choice = game.state.pendingChoices[0];
    if (!choice || choice.kind !== "target") throw new Error("Missing search");
    expect(choice.candidates).toEqual([
      game.playerOne.at(helper, "deck").instanceId,
      game.playerOne.at(other, "deck").instanceId,
    ]);
    answer(game, game.playerOne.at(other, "deck").instanceId);
    expect(game.playerOne.zone(other)).toBe("oblivion");
    expect(game.playerOne.atk(juggernaut)).toBe(2);
    expect(game.playerOne.zone(unrivaled)).toBe("deck");
    expect(game.playerOne.zone(action)).toBe("deck");
  },
);
it("Juggernaut can fail to find despite an eligible card", () => {
  const game = search();
  const before = [...game.state.deckOrder["player-one"]];
  answer(game, "1");
  expect(game.state.deckOrder["player-one"]).toEqual(before);
  expect(game.playerOne.zone(helper)).toBe("deck");
});
it("A mismatching Contender does not offer the search", () => {
  const game = search([]);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("The search and selected card survive copying", () => {
  const game = search();
  answer(game, "0");
  const copy = Spec.fromState(structuredClone(game.state));
  answer(copy, copy.playerOne.at(helper, "deck").instanceId);
  expect(copy.playerOne.zone(helper)).toBe("oblivion");
  expect(game.playerOne.zone(helper)).toBe("deck");
});
function challenge(defense = 1, cards: readonly AcClashCard[] = [helper, other]) {
  const defending = { ...contender, id: "juggernaut-defending", defense };
  const game = Spec.fromFixture({
    definitions: [helper, other, action, contender, defending],
    playerOne: { contender, clash: [juggernaut], oblivion: [...cards, action] },
    playerTwo: { contender: defending, oblivion: [helper] },
  });
  game.playerOne.attack(juggernaut, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.clashToDamage();
  return game;
}
it("Challenge banishes exactly actual Contender damage, with no early Done", () => {
  const game = challenge();
  expect(game.playerTwo.health()).toBe(28);
  const first = game.state.pendingChoices[0];
  if (!first || first.kind !== "modal") throw new Error("Missing banish selection");
  expect(first.options).toHaveLength(2);
  expect(first.options.some((option) => option.label === "Done")).toBe(false);
  answer(game, "1");
  expect(game.playerOne.zone(other)).toBe("oblivion");
  const copy = Spec.fromState(structuredClone(game.state));
  answer(copy, "0");
  expect(copy.playerOne.zone(helper)).toBe("banished");
  expect(copy.playerOne.zone(other)).toBe("banished");
  expect(copy.playerOne.zone(action)).toBe("oblivion");
  expect(copy.playerTwo.zone(helper)).toBe("oblivion");
  expect(copy.playerOne.atk(juggernaut)).toBe(1);
  expect(game.playerOne.zone(helper)).toBe("oblivion");
});
it("Challenge with one health damage chooses just one of two cards", () => {
  const game = challenge(2);
  expect(game.playerTwo.health()).toBe(29);
  answer(game, "1");
  expect(game.playerOne.zone(other)).toBe("banished");
  expect(game.playerOne.zone(helper)).toBe("oblivion");
});
it("Insufficient Oblivion cards banish all available Clash cards", () => {
  const game = challenge(0, [helper]);
  expect(game.playerTwo.health()).toBe(28);
  answer(game, "0");
  expect(game.playerOne.zone(helper)).toBe("banished");
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Prevented Contender damage creates no Challenge", () => {
  const game = challenge(3);
  expect(game.playerTwo.health()).toBe(30);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.zone(helper)).toBe("oblivion");
});
it("An obstructed attack does not Challenge a Contender", () => {
  const game = Spec.fromFixture({
    definitions: [helper, contender],
    playerOne: { contender, clash: [juggernaut], oblivion: [helper] },
    playerTwo: { contender, clash: [helper] },
  });
  game.playerOne.attack(juggernaut, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.obstruct([helper]);
  game.clashToDamage();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.zone(helper)).toBe("oblivion");
});

it("A search containing only Unrivaled cards cannot find a card", () => {
  const hero = { ...contender, id: "juggernaut-search-hero", symbols: ["sentinel"] as const };
  const game = Spec.fromFixture({
    definitions: [hero, contender, unrivaled, action],
    playerOne: { contender: hero, clash: [juggernaut], deck: [unrivaled, action] },
    playerTwo: { contender },
  });
  game.playerOne.attack(juggernaut, game.playerTwo.contender());
  answer(game, "0");
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.zone(unrivaled)).toBe("deck");
  expect(game.playerOne.zone(action)).toBe("deck");
});
it("An opposing matching Contender cannot enable Juggernaut's search", () => {
  const rival = { ...contender, id: "juggernaut-rival", symbols: ["discarded"] as const };
  const game = Spec.fromFixture({
    definitions: [rival, helper],
    playerOne: { contender, clash: [juggernaut], deck: [helper] },
    playerTwo: { contender: rival },
  });
  game.playerOne.attack(juggernaut, game.playerTwo.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Another card's attack cannot trigger Juggernaut's search", () => {
  const hero = { ...contender, id: "juggernaut-attack-hero", symbols: ["discarded"] as const };
  const game = Spec.fromFixture({
    definitions: [hero, helper, other],
    playerOne: { contender: hero, clash: [juggernaut, helper], deck: [other] },
    playerTwo: { contender },
  });
  game.playerOne.attack(helper, game.playerTwo.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
});

it("The printed Discarded affiliation enables Juggernaut without a separate role symbol", () => {
  const hero: AcContenderCard = {
    ...contender,
    id: "juggernaut-affiliated",
    affiliation: "discarded",
  };
  const game = Spec.fromFixture({
    definitions: [hero, helper],
    playerOne: { contender: hero, clash: [juggernaut], deck: [helper] },
    playerTwo: { contender },
  });
  game.playerOne.attack(juggernaut, game.playerTwo.contender());
  answer(game, "0");
  answer(game, game.playerOne.at(helper, "deck").instanceId);
  expect(game.playerOne.zone(helper)).toBe("oblivion");
});

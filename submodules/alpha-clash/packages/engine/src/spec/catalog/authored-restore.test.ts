import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { projectState } from "../../projection.ts";
import { effectiveKeywords, keywordValue } from "../../state.ts";
const gearwin = getCard("ac-ac7-150");
const warcry = getCard("ac-tp1-017");
if (warcry.cardType !== "clash") throw new Error("Expected Warcry Clash card");
const fighter: AcClashCard = {
  id: "restore-fighter",
  name: "Fighter",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 8,
};
const hero: AcContenderCard = {
  id: "restore-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 3,
  defense: 0,
};
const rival = { ...hero, id: "restore-rival", name: "Rival", attack: 0 };
const weapon: AcAccessoryCard = {
  id: "restore-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
  abilities: [],
};
const oldest: AcActionCard = {
  id: "restore-old",
  name: "Old",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const newest: AcActionCard = { ...oldest, id: "restore-new", name: "New" };
const deck: AcActionCard = { ...oldest, id: "restore-deck", name: "Deck" };
function setup(card: AcClashCard = fighter, attach = true) {
  const game = Spec.fromFixture({
    definitions: [card, hero, rival, weapon, oldest, newest, deck],
    playerOne: {
      contender: hero,
      clash: [gearwin, card],
      accessory: [weapon],
      hand: [newest],
      oblivion: [oldest],
      deck: [deck],
    },
    playerTwo: { contender: rival },
  });
  if (attach) game.playerOne.attach(weapon, game.playerOne.at(card, "clash"));
  return game;
}
function answer(game: Spec, yes = true) {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing Restore choice");
  expect(choice.prompt).toContain("Restore");
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: yes ? "yes" : "no",
  });
}
function damage(game: Spec, card: AcClashCard = fighter) {
  game.playerOne.attack(card, game.playerTwo.contender());
  game.clashToDamage();
}
it("Gearwin grants Restore only to friendly cards with an attached Weapon", () => {
  const game = setup();
  expect(effectiveKeywords(game.state, game.playerOne.at(fighter, "clash").instanceId)).toContain(
    "restore",
  );
  expect(
    effectiveKeywords(game.state, game.playerOne.at(gearwin, "clash").instanceId),
  ).not.toContain("restore");
  expect(effectiveKeywords(game.state, game.playerTwo.contender().instanceId)).not.toContain(
    "restore",
  );
});
it("Restore uses Oblivion insertion order rather than card creation order", () => {
  const game = setup();
  game.playerOne.play(newest);
  game.playerTwo.passRound();
  const newId = game.playerOne.at(newest, "oblivion").instanceId;
  const oldId = game.playerOne.at(oldest, "oblivion").instanceId;
  expect(game.state.oblivionOrder["player-one"]).toEqual(expect.arrayContaining([newId, oldId]));
  expect(game.state.oblivionOrder["player-one"].slice(0, 2)).toEqual([newId, oldId]);
  damage(game);
  answer(game);
  expect(game.state.deckOrder["player-one"].at(-1)).toBe(newId);
  expect(game.state.oblivionOrder["player-one"][0]).toBe(oldId);
  expect(game.state.players["player-two"].health).toBe(27);
});
it("Restore can be declined without changing either pile", () => {
  const game = setup();
  const before = [...game.state.deckOrder["player-one"]];
  damage(game);
  answer(game, false);
  expect(game.state.deckOrder["player-one"]).toEqual(before);
  expect(game.playerOne.at(oldest, "oblivion")).toBeDefined();
});
it("Restore does not trigger without a Weapon attached", () => {
  const game = setup(fighter, false);
  damage(game);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Restore applies its highest numbered value, without stacking Gearwin's grant", () => {
  const printed: AcClashCard = {
    ...fighter,
    id: "restore-printed",
    keywords: ["restore"],
    keywordValues: { restore: 2 },
  };
  const game = setup(printed);
  game.playerOne.play(newest);
  game.playerTwo.passRound();
  expect(keywordValue(game.state, game.playerOne.at(printed, "clash").instanceId, "restore")).toBe(
    2,
  );
  const ids = [...game.state.oblivionOrder["player-one"]];
  damage(game, printed);
  answer(game);
  expect(game.state.oblivionOrder["player-one"]).toEqual(ids.slice(2));
  expect(game.state.deckOrder["player-one"].slice(-2)).toEqual(ids.slice(0, 2));
});
it("Restore tolerates fewer cards than its numbered value", () => {
  const printed: AcClashCard = {
    ...fighter,
    id: "restore-short",
    keywords: ["restore"],
    keywordValues: { restore: 100 },
  };
  const game = setup(printed, false);
  const count = game.state.oblivionOrder["player-one"].length;
  damage(game, printed);
  answer(game);
  expect(game.state.oblivionOrder["player-one"]).toEqual([]);
  expect(game.state.deckOrder["player-one"]).toHaveLength(1 + count);
});
it("Restore and its ordered pile survive a copied pending choice", () => {
  const game = setup();
  damage(game);
  const copy = Spec.fromState(structuredClone(game.state));
  answer(copy);
  expect(copy.playerOne.at(oldest, "deck")).toBeDefined();
  expect(game.playerOne.at(oldest, "oblivion")).toBeDefined();
});
it("Warcry has printed Flight and Restore 1 without Gearwin or a Weapon", () => {
  const game = setup(warcry, false);
  damage(game, warcry);
  answer(game);
  expect(game.playerOne.at(oldest, "deck")).toBeDefined();
  expect(effectiveKeywords(game.state, game.playerOne.at(warcry, "clash").instanceId)).toContain(
    "flight",
  );
});
it("A fully prevented damage assignment does not trigger Restore", () => {
  const wall: AcContenderCard = { ...rival, id: "restore-wall", defense: 10 };
  const game = Spec.fromFixture({
    definitions: [hero, wall, fighter, weapon, oldest],
    playerOne: {
      contender: hero,
      clash: [gearwin, fighter],
      accessory: [weapon],
      oblivion: [oldest],
    },
    playerTwo: { contender: wall },
  });
  game.playerOne.attach(weapon, game.playerOne.at(fighter, "clash"));
  damage(game);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Detaching the Weapon removes Gearwin's Restore grant", () => {
  const game = setup();
  game.playerOne.detach(weapon);
  damage(game);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("An attached Contender also receives Gearwin's Restore grant", () => {
  const contenderWeapon: AcAccessoryCard = {
    ...weapon,
    id: "restore-contender-weapon",
    subtype: "contender-weapon",
  };
  const game = Spec.fromFixture({
    definitions: [hero, rival, contenderWeapon, oldest],
    playerOne: {
      contender: hero,
      clash: [gearwin],
      accessory: [contenderWeapon],
      oblivion: [oldest],
    },
    playerTwo: { contender: rival },
  });
  game.playerOne.attach(contenderWeapon, game.playerOne.contender());
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  game.clashToDamage();
  answer(game);
  expect(game.playerOne.at(oldest, "deck")).toBeDefined();
});
it("An opposing obstructor restores its own Oblivion after counterstrike", () => {
  const defender: AcClashCard = {
    ...fighter,
    id: "restore-defender",
    keywords: ["restore"],
    keywordValues: { restore: 1 },
  };
  const game = Spec.fromFixture({
    definitions: [hero, rival, fighter, defender, oldest],
    playerOne: { contender: hero, clash: [fighter] },
    playerTwo: { contender: rival, clash: [defender], oblivion: [oldest] },
  });
  game.playerOne.attack(fighter, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.obstruct([defender]);
  game.clashToDamage();
  expect(game.state.pendingChoices[0]?.playerId).toBe("player-two");
  answer(game);
  expect(game.playerTwo.at(oldest, "deck")).toBeDefined();
});
it("Replaying from Oblivion removes the old pile entry", () => {
  const replay: AcClashCard = {
    ...fighter,
    id: "restore-replay",
    replay: { text: "Play from Oblivion" },
  };
  const game = Spec.fromFixture({
    definitions: [replay, hero, oldest],
    playerOne: { contender: hero, oblivion: [replay, oldest] },
  });
  const id = game.playerOne.at(replay, "oblivion").instanceId;
  game.playerOne.playFromOblivion(replay);
  expect(game.state.oblivionOrder["player-one"]).not.toContain(id);
  game.playerTwo.passRound();
  expect(game.playerOne.at(replay, "clash")).toBeDefined();
});

it("Public Oblivion projection preserves top-first order before and after Restore", () => {
  const game = setup();
  game.playerOne.play(newest);
  game.playerTwo.passRound();
  const visible = () =>
    projectState(game.state, "player-two")
      .cards.filter((card) => card.owner === "player-one" && card.zone === "oblivion")
      .map((card) => card.instanceId);
  expect(visible()).toEqual(game.state.oblivionOrder["player-one"]);
  damage(game);
  answer(game);
  expect(visible()).toEqual(game.state.oblivionOrder["player-one"]);
});

import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const jian = getCard("ac-ac3-077"),
  spear = getCard("ac-ac3-p01");
const hero: AcContenderCard = {
  id: "spear-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["white"],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "spear-body",
  name: "Clarity, Test",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 8,
};
const cao: AcClashCard = { ...body, id: "spear-cao", name: "Cao Ling, Test" };
const foe: AcClashCard = { ...body, id: "spear-foe", name: "Foe", attack: 1, defense: 2 };
const second: AcClashCard = { ...foe, id: "spear-second", name: "Second" };
const expensive: AcClashCard = { ...foe, id: "spear-expensive", cost: { total: 2 } };
const resource: AcActionCard = {
  id: "spear-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const next: AcActionCard = { ...resource, id: "spear-next", name: "Next" };
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function option(game: Spec, label: string) {
  const c = game.state.pendingChoices[0];
  if (c?.kind !== "modal") throw new Error("Expected modal");
  const o = c.options.find((o) => o.label.includes(label));
  if (!o) throw new Error("Missing option");
  answer(game, o.id);
}
function spearGame(open = false, attached = true) {
  const game = Spec.fromFixture({
    portalOpen: open,
    definitions: [hero, body, cao, foe, expensive, resource, next],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [body, cao],
      accessory: [spear],
      resource: [resource, resource],
      oblivion: [foe, expensive, resource],
      deck: [next, resource],
    },
    playerTwo: { contender: hero, clash: [{ card: foe, ready: false }], oblivion: [foe] },
  });
  if (attached) game.playerOne.attach(spear, body);
  return game;
}
it("Spear requires Clarity and grants only attached attack", () => {
  const game = spearGame(false, false);
  expect(game.playerOne.attachFail(spear, cao)).toContain("printed host");
  expect(game.playerOne.atk(body)).toBe(3);
  game.playerOne.attach(spear, body);
  expect(game.playerOne.atk(body)).toBe(4);
  expect(game.playerOne.dfn(body)).toBe(8);
});
it.each(["top", "bottom"])("Closed Portal Spear heals then foretells to %s", (destination) => {
  const game = spearGame();
  const before = [...game.state.deckOrder["player-one"]];
  game.playerOne.attack(body, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerOne.health()).toBe(22);
  option(game, `${destination} of deck`);
  expect(game.state.deckOrder["player-one"]).toEqual(
    destination === "top" ? before : [before[1], before[0]],
  );
});
it("Open Portal Spear does not heal or foretell on attack", () => {
  const game = spearGame(true);
  game.playerOne.attack(body, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerOne.health()).toBe(20);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Open Portal Spear Victory returns only a friendly cheap Clash", () => {
  const game = spearGame(true);
  game.playerOne.attack(body, game.playerTwo.at(foe, "clash"));
  game.clashToDamage();
  answer(game, "yes");
  const c = game.state.pendingChoices[0];
  expect(c.kind).toBe("target");
  if (c.kind !== "target") throw new Error("Expected target");
  const returned = game.playerOne.at(foe, "oblivion");
  expect(c.candidates).toEqual([returned.instanceId]);
  answer(game, returned.instanceId);
  expect(game.zone(returned)).toBe("hand");
  expect(game.playerOne.health()).toBe(20);
});
it("Open Portal Spear may decline recovery", () => {
  const game = spearGame(true);
  game.playerOne.attack(body, game.playerTwo.at(foe, "clash"));
  game.clashToDamage();
  answer(game, "no");
  expect(game.playerOne.at(foe, "oblivion").zone).toBe("oblivion");
});
it("Closed Portal Spear does not offer Victory recovery", () => {
  const game = spearGame();
  game.playerOne.attack(body, game.playerTwo.at(foe, "clash"));
  game.clashToDamage();
  option(game, "top of deck");
  game.clashToDamage();
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Unattached Spear does not grant an Attack trigger", () => {
  const game = spearGame(false, false);
  game.playerOne.attack(body, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerOne.health()).toBe(20);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Spear ignores another friendly Clash's attack", () => {
  const game = spearGame();
  game.playerOne.attack(cao, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerOne.health()).toBe(20);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Copied Spear recovery preserves the selected Oblivion card", () => {
  const game = spearGame(true);
  game.playerOne.attack(body, game.playerTwo.at(foe, "clash"));
  game.clashToDamage();
  answer(game, "yes");
  const copy = Spec.fromState(structuredClone(game.state));
  const id = game.playerOne.at(foe, "oblivion").instanceId;
  answer(game, id);
  answer(copy, id);
  expect(copy.state).toEqual(game.state);
});
function jianGame(attacker = foe) {
  const game = Spec.fromFixture({
    definitions: [hero, body, cao, foe, second, resource, attacker],
    playerOne: { contender: hero, clash: [attacker, second] },
    playerTwo: {
      contender: hero,
      clash: [{ card: cao, ready: false }],
      accessory: [jian],
      resource: [resource, resource],
    },
    activePlayer: "player-two",
  });
  game.playerTwo.attach(jian, cao);
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  return game;
}
it("Jian grants a Counter ability to its attached host", () => {
  const game = jianGame();
  const host = game.playerTwo.at(cao, "clash");
  expect(game.playerTwo.atk(host)).toBe(5);
  expect(game.playerTwo.dfn(host)).toBe(10);
  game.playerOne.attack(foe, game.playerTwo.contender());
  game.playerTwo.activate(host, 0);
  while (game.state.standby.length && game.state.responseWindow) {
    game.asPlayer(game.state.responseWindow.openFor).passRound();
  }
  expect(host.ready).toBe(true);
  expect(game.state.clash?.requiredObstructorIds).toEqual([host.instanceId]);
  game.clashToDamage();
  expect(host.ready).toBe(false);
  expect(game.playerTwo.health()).toBe(30);
  game.playerOne.attack(second, game.playerTwo.contender());
  expect(game.playerTwo.activateFail(host, 0)).toContain("already");
});
it("Jian Counter ability cannot be used during Primary Phase", () => {
  const game = jianGame();
  expect(game.playerTwo.activateFail(cao, 0)).toBeTruthy();
});
it("Unattached Jian grants no Counter ability", () => {
  const game = Spec.fromFixture({
    definitions: [hero, cao, foe],
    playerOne: { contender: hero, clash: [foe] },
    playerTwo: { contender: hero, clash: [cao], accessory: [jian] },
  });
  game.playerOne.attack(foe, game.playerTwo.contender());
  expect(game.playerTwo.activateFail(cao, 0)).toContain("ability");
});
it("Jian Enter buffs one friendly Cao Ling and expires at turn end", () => {
  const game = Spec.fromFixture({
    definitions: [hero, body, cao, resource],
    playerOne: {
      contender: hero,
      clash: [cao, body],
      hand: [jian],
      resource: [resource, resource, resource],
    },
  });
  game.playerOne.playAndResolve(jian);
  const c = game.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected Cao Ling selection");
  expect(c.candidates).toEqual([game.playerOne.at(cao, "clash").instanceId]);
  answer(game, game.playerOne.at(cao, "clash").instanceId);
  expect(game.playerOne.atk(cao)).toBe(4);
  expect(game.playerOne.dfn(cao)).toBe(9);
  game.playerOne.endTurn();
  expect(game.playerOne.atk(cao)).toBe(3);
});

it.each(["flight", "torment"] as const)(
  "Jian readies its host but does not force illegal obstruction against %s",
  (keyword) => {
    const attacker: AcClashCard = { ...foe, id: `spear-${keyword}`, keywords: [keyword] };
    const game = jianGame(attacker);
    const host = game.playerTwo.at(cao, "clash");
    game.playerOne.attack(attacker, game.playerTwo.contender());
    game.playerTwo.activate(host, 0);
    while (game.state.standby.length && game.state.responseWindow)
      game.asPlayer(game.state.responseWindow.openFor).passRound();
    game.clashToDamage();
    expect(host.ready).toBe(true);
    expect(game.playerTwo.health()).toBe(29);
  },
);

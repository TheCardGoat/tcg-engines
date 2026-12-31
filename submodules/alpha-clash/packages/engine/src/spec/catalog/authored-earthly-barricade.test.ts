import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const barricade = getCard("ac-ac1-069");
const hero: AcContenderCard = {
  id: "barrier-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const resource: AcActionCard = {
  id: "barrier-resource",
  name: "Resource",
  cardType: "action",
  colors: ["white"],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
};
const attacker: AcClashCard = {
  id: "barrier-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 20,
  keywords: ["close-combat"],
};
const second: AcClashCard = { ...attacker, id: "barrier-second", name: "Second", attack: 4 };
const defender: AcClashCard = {
  ...attacker,
  id: "barrier-defender",
  name: "Defender",
  attack: 0,
  defense: 20,
};
const ready: AcActionCard = {
  ...resource,
  id: "barrier-ready",
  name: "Ready",
  effects: [{ type: "ready", target: { type: "card", controller: "friendly", zones: ["clash"] } }],
};
const ping: AcActionCard = {
  ...resource,
  id: "barrier-ping",
  name: "Ping",
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      amount: 3,
      damageType: "non-clash",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
function gameFor(body = attacker, cards = [barricade]) {
  return Spec.fromFixture({
    definitions: [hero, resource, body, second, defender, ready, ping],
    playerOne: {
      contender: hero,
      clash: body.id === second.id ? [body] : [body, second],
      hand: [ready, ping],
      resource: [resource],
    },
    playerTwo: {
      contender: hero,
      health: 20,
      clash: [defender],
      hand: cards,
      resource: [resource, resource, resource, resource, resource],
    },
  });
}
function settle(game: Spec) {
  for (let n = 0; n < 20 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function protect(game: Spec, body = attacker, target = game.playerTwo.at(defender, "clash")) {
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.respond(game.playerTwo.hand(barricade), target);
  settle(game);
}
function remaining(game: Spec) {
  return game.playerTwo
    .at(defender, "clash")
    .temporaryMods.reduce((n, mod) => n + (mod.damageBarrier?.remaining ?? 0), 0);
}
it("Earthly Barricade uses the current errata and heals its controller", () => {
  expect(barricade.text).toContain("this turn");
  const game = gameFor();
  protect(game);
  expect(game.playerTwo.health()).toBe(22);
  expect(remaining(game)).toBe(2);
});
it("a target outside the current clash retains its whole barrier", () => {
  const game = gameFor();
  protect(game);
  game.clashToDamage();
  expect(remaining(game)).toBe(2);
  expect(game.playerTwo.health()).toBe(21);
});
it("the barrier spends one point then only prevents the one remaining point", () => {
  const game = gameFor();
  protect(game);
  game.playerTwo.obstruct([defender]);
  game.clashToDamage();
  expect(remaining(game)).toBe(1);
  game.playerOne.attack(second, game.playerTwo.at(defender, "clash"));
  game.clashToDamage();
  expect(remaining(game)).toBe(0);
  expect(
    game.state.damageDealtBySourceThisTurn[game.playerOne.at(second, "clash").instanceId],
  ).toBe(3);
});
it("a copied match retains the unused barrier", () => {
  const original = gameFor();
  protect(original);
  original.clashToDamage();
  const game = Spec.fromState(structuredClone(original.state));
  game.playerOne.attack(second, game.playerTwo.at(defender, "clash"));
  game.clashToDamage();
  expect(remaining(game)).toBe(0);
  expect(remaining(original)).toBe(2);
  expect(
    game.state.damageDealtBySourceThisTurn[game.playerOne.at(second, "clash").instanceId],
  ).toBe(2);
});
it("non-clash damage does not spend the clash barrier", () => {
  const game = gameFor();
  protect(game);
  game.clashToDamage();
  game.playerOne.play(ping, game.playerTwo.at(defender, "clash"));
  settle(game);
  expect(remaining(game)).toBe(2);
  expect(game.playerTwo.at(defender, "clash").phaseDamage).toBe(3);
});
it("the unused barrier expires at turn end", () => {
  const game = gameFor();
  protect(game);
  game.clashToDamage();
  game.playerOne.endTurn();
  expect(remaining(game)).toBe(0);
});
it("opposing Clash and Contender targets are rejected before payment", () => {
  const game = gameFor();
  game.playerOne.attack(attacker, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(barricade, game.playerOne.at(second, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
  expect(game.playerTwo.respondFail(barricade, game.playerTwo.contender())).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("an exhausted barrier does not prevent later events", () => {
  const game = gameFor(second);
  protect(game, second);
  game.playerTwo.obstruct([defender]);
  game.clashToDamage();
  expect(remaining(game)).toBe(0);
  game.playerOne.play(ready);
  settle(game);
  game.playerOne.attack(second, game.playerTwo.at(defender, "clash"));
  game.clashToDamage();
  expect(
    game.state.damageDealtBySourceThisTurn[game.playerOne.at(second, "clash").instanceId],
  ).toBe(6);
});

it("two resolved Barricades create separate barriers and consume four damage total", () => {
  const game = gameFor(attacker, [barricade, barricade]);
  protect(game);
  game.clashToDamage();
  game.playerOne.attack(second, game.playerTwo.contender());
  game.playerTwo.respond(game.playerTwo.hand(barricade), game.playerTwo.at(defender, "clash"));
  settle(game);
  expect(game.playerTwo.health()).toBe(23);
  expect(remaining(game)).toBe(4);
  game.playerTwo.obstruct([defender]);
  game.clashToDamage();
  expect(remaining(game)).toBe(0);
  expect(
    game.state.damageDealtBySourceThisTurn[game.playerOne.at(second, "clash").instanceId] ?? 0,
  ).toBe(0);
});
it("unlimited Clash prevention preserves the finite barrier for a later clash", () => {
  const beam = getCard("ac-ac1-067");
  const game = gameFor(attacker, [barricade, beam]);
  protect(game);
  game.clashToDamage();
  game.playerOne.attack(second, game.playerTwo.contender());
  game.playerTwo.respond(beam);
  settle(game);
  game.playerTwo.obstruct([defender]);
  game.clashToDamage();
  expect(remaining(game)).toBe(2);
  game.playerOne.play(ready);
  settle(game);
  game.playerOne.attack(second, game.playerTwo.at(defender, "clash"));
  game.clashToDamage();
  expect(remaining(game)).toBe(0);
  expect(
    game.state.damageDealtBySourceThisTurn[game.playerOne.at(second, "clash").instanceId],
  ).toBe(2);
});

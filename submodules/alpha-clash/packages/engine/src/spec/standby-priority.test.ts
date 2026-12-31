import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const hero: AcContenderCard = {
  id: "priority-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const action: AcActionCard = {
  id: "priority-action",
  name: "Action",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
};
const quick: AcActionCard = {
  ...action,
  id: "priority-quick",
  name: "Quick",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
};
const body: AcClashCard = {
  id: "priority-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
  abilities: [
    {
      kind: "activated",
      text: "Counter Play: gain three health",
      counter: "play",
      effects: [{ type: "gainHealth", controller: "friendly", amount: 3 }],
    },
    {
      kind: "activated",
      text: "Gain five health",
      effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
    },
  ],
};
function game() {
  return Spec.fromFixture({
    turnNumber: 2,
    definitions: [hero, action, quick, body],
    playerOne: { contender: hero, health: 20, hand: [action, quick], clash: [body] },
    playerTwo: { contender: hero, health: 20, hand: [quick], clash: [body] },
  });
}
it("409.5/605.1: the first pass changes priority; only the second resolves the top play", () => {
  const g = game();
  const card = g.playerOne.play(action);
  g.playerTwo.pass();
  expect(g.zone(card)).toBe("standby");
  expect(g.playerOne.health()).toBe(20);
  expect(g.state.responseWindow).toMatchObject({
    openFor: "player-one",
    passedPlayers: ["player-two"],
  });
  g.playerOne.pass();
  expect(g.zone(card)).toBe("oblivion");
  expect(g.playerOne.health()).toBe(21);
  expect(g.state.responseWindow).toBeNull();
});
it("Wrong-player and repeated passes reject without mutation", () => {
  const g = game();
  g.playerOne.play(action);
  const before = structuredClone(g.state);
  g.playerOne.passFail();
  expect(g.state).toEqual(before);
  g.playerTwo.pass();
  const passed = structuredClone(g.state);
  g.playerTwo.passFail();
  expect(g.state).toEqual(passed);
  g.playerOne.pass();
  expect(g.playerOne.health()).toBe(21);
});
it("A copied first pass preserves the next player's priority and pending effects", () => {
  const g = game();
  const card = g.playerOne.play(action);
  g.playerTwo.pass();
  const copy = Spec.fromState(structuredClone(g.state));
  copy.playerOne.pass();
  expect(copy.zone(card)).toBe("oblivion");
  expect(copy.playerOne.health()).toBe(21);
  expect(g.zone(card)).toBe("standby");
  expect(g.playerOne.health()).toBe(20);
});
it("Each nested response requires a fresh pair of passes and resolves in LIFO order", () => {
  const g = game();
  const original = g.playerOne.play(action);
  const second = g.playerTwo.at(quick, "hand");
  const third = g.playerOne.at(quick, "hand");
  g.playerTwo.respond(second);
  g.playerOne.respond(third);
  expect(g.state.responseWindow?.passedPlayers ?? []).toHaveLength(0);
  g.playerTwo.pass();
  expect(g.zone(third)).toBe("standby");
  g.playerOne.pass();
  expect(g.zone(third)).toBe("oblivion");
  expect(g.playerOne.health()).toBe(22);
  expect(g.zone(second)).toBe("standby");
  expect(g.state.responseWindow).toMatchObject({ openFor: "player-one" });
  expect(g.state.responseWindow?.passedPlayers ?? []).toHaveLength(0);
  g.playerOne.pass();
  expect(g.playerTwo.health()).toBe(20);
  g.playerTwo.pass();
  expect(g.playerTwo.health()).toBe(22);
  expect(g.zone(original)).toBe("standby");
  g.playerTwo.pass();
  expect(g.playerOne.health()).toBe(22);
  g.playerOne.pass();
  expect(g.playerOne.health()).toBe(23);
});
it("A Counter activated ability gives its opponent a new response window and waits for both passes", () => {
  const g = game();
  const card = g.playerOne.play(action);
  g.playerTwo.activate(body, 0);
  expect(g.state.responseWindow).toMatchObject({ openFor: "player-one", kind: "counter-play" });
  expect(g.playerTwo.health()).toBe(20);
  g.playerOne.pass();
  expect(g.playerTwo.health()).toBe(20);
  g.playerTwo.pass();
  expect(g.playerTwo.health()).toBe(23);
  expect(g.zone(card)).toBe("standby");
  g.playerTwo.pass();
  g.playerOne.pass();
  expect(g.playerOne.health()).toBe(21);
});
it("114.1: the source controller cannot respond to its own play after the opponent passes", () => {
  const g = game();
  g.playerOne.play(action);
  g.playerTwo.pass();
  const before = structuredClone(g.state);
  g.playerOne.respondFail(quick);
  g.playerOne.activateFail(body, 0);
  g.playerOne.activateFail(body, 1);
  expect(g.state).toEqual(before);
  g.playerOne.pass();
  expect(g.playerOne.health()).toBe(21);
});
it("An ordinary activation cannot answer an opponent's play without a Counter tag", () => {
  const g = game();
  g.playerOne.play(action);
  const before = structuredClone(g.state);
  g.playerTwo.activateFail(body, 1);
  expect(g.state).toEqual(before);
});
it("An empty Counter Attack window advances the framework with the defender's pass", () => {
  const g = game();
  g.playerOne.attack(body, g.playerTwo.contender());
  expect(g.state.standby).toHaveLength(0);
  g.playerTwo.pass();
  expect(g.state.responseWindow).toBeNull();
  expect(g.state.clash?.step).toBe("obstruct");
});

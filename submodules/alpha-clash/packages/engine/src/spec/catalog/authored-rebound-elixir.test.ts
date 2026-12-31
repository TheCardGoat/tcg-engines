import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const rebound = getCard("ac-ac5-115"),
  elixir = getCard("ac-ac6-098");
const hero: AcContenderCard = {
  id: "rebound-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const resource: AcActionCard = {
  id: "rebound-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue", "white"],
  cost: { total: 0 },
  effects: [],
};
const clash: AcClashCard = {
  id: "rebound-clash",
  name: "Clash",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 5,
};
const readyClash: AcClashCard = { ...clash, id: "rebound-ready", name: "Ready Clash" };
const cancel: AcActionCard = {
  ...resource,
  id: "rebound-cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const ready: AcActionCard = {
  ...cancel,
  id: "rebound-ready-response",
  name: "Ready",
  effects: [{ type: "ready", target: { type: "card", chosen: true, zones: ["clash"] } }],
};
function fixture(action = rebound, deckSize = 5) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, resource, clash, readyClash, cancel, ready],
    playerOne: {
      contender: hero,
      hand: [action],
      resource: [resource, resource, resource, resource],
      clash: [{ card: clash, ready: false }, readyClash],
      deck: Array.from({ length: deckSize }, () => resource),
    },
    playerTwo: {
      contender: hero,
      hand: [cancel, ready],
      clash: [{ card: clash, ready: false }],
      deck: Array.from({ length: deckSize }, () => resource),
    },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 20 && g.state.responseWindow; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it.each(["player-one", "player-two"] as const)(
  "Rebound returns %s's engaged Clash to its owner's hand",
  (player) => {
    const g = fixture();
    const victim = g.asPlayer(player).at(clash, "clash");
    g.playerOne.play(rebound, victim);
    settle(g);
    expect(g.zone(victim)).toBe("hand");
    expect(victim.owner).toBe(player);
  },
);
it("Rebound rejects a ready Clash before payment", () => {
  const g = fixture(),
    before = structuredClone(g.state);
  g.playerOne.playFail(rebound, readyClash);
  expect(g.state).toEqual(before);
});
it("Rebound rechecks engaged status after a response readies its target", () => {
  const g = fixture(),
    victim = g.playerTwo.at(clash, "clash");
  g.playerOne.play(rebound, victim);
  g.playerTwo.respond(ready, victim);
  settle(g);
  expect(g.zone(victim)).toBe("clash");
  expect(victim.ready).toBe(true);
});
it("Rebound survives a save while on Standby", () => {
  const g = fixture();
  const victim = g.playerTwo.at(clash, "clash");
  g.playerOne.play(rebound, victim);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerTwo.at(clash, "hand")).toBeDefined();
});
it("negation prevents Rebound", () => {
  const g = fixture(),
    victim = g.playerTwo.at(clash, "clash");
  g.playerOne.play(rebound, victim);
  g.playerTwo.respond(cancel);
  settle(g);
  expect(g.zone(victim)).toBe("clash");
});
it.each(["player-one", "player-two"] as const)(
  "Elixir makes the chosen player %s draw exactly three",
  (player) => {
    const g = fixture(elixir);
    const before = g.asPlayer(player).handCount();
    g.run({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(elixir, "hand").instanceId,
      targetId: player,
    });
    settle(g);
    expect(g.asPlayer(player).handCount()).toBe(before + (player === "player-one" ? 2 : 3));
    expect(g.asPlayer(player === "player-one" ? "player-two" : "player-one").handCount()).toBe(
      player === "player-one" ? 2 : 0,
    );
  },
);
it("Elixir requires a player target", () => {
  const g = fixture(elixir),
    before = structuredClone(g.state);
  g.playerOne.playFail(elixir, readyClash);
  expect(g.state).toEqual(before);
});
it("Elixir requires its target before payment", () => {
  const g = fixture(elixir),
    before = structuredClone(g.state);
  g.playerOne.playFail(elixir);
  expect(g.state).toEqual(before);
});
it("Elixir survives a save with its opposing player target", () => {
  const g = fixture(elixir);
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(elixir, "hand").instanceId,
    targetId: "player-two",
  });
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerTwo.handCount()).toBe(5);
});
it("Elixir decks its selected opponent when fewer than three cards remain", () => {
  const g = fixture(elixir, 2);
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(elixir, "hand").instanceId,
    targetId: "player-two",
  });
  settle(g);
  expect(g.state.phase).toEqual({ name: "complete", winner: "player-one", reason: "decked" });
});
it("negation prevents Elixir draws", () => {
  const g = fixture(elixir);
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(elixir, "hand").instanceId,
    targetId: "player-two",
  });
  g.playerTwo.respond(cancel);
  settle(g);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerOne.handCount()).toBe(0);
});

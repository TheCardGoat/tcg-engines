import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const harvest = getCard("ac-ac4-029");
const hero: AcContenderCard = {
  id: "harvest-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const resource: AcActionCard = {
  id: "harvest-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const first: AcClashCard = {
  id: "harvest-first",
  name: "First",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const second: AcClashCard = { ...first, id: "harvest-second", name: "Second" };
function fixture(
  active: "player-one" | "player-two" = "player-one",
  one: readonly AcClashCard[] = [first, second],
  two: readonly AcClashCard[] = [first, second],
  deckSize = 4,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    activePlayer: active,
    definitions: [hero, resource, first, second, ...one, ...two],
    playerOne: {
      contender: hero,
      hand: active === "player-one" ? [harvest] : [],
      resource: [resource, resource],
      oblivion: [...one, resource],
      clash: [first],
      deck: Array.from({ length: deckSize }, () => resource),
    },
    playerTwo: {
      contender: hero,
      hand: active === "player-two" ? [harvest] : [],
      resource: [resource, resource],
      oblivion: [...two, resource],
      clash: [first],
      deck: Array.from({ length: deckSize }, () => resource),
    },
  });
}
function start(g: Spec) {
  g.asPlayer(g.state.activePlayer).play(harvest);
  for (let i = 0; i < 20 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function select(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing Harvest choice");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
}
it("both players finish selection before cards are banished or drawn", () => {
  const g = fixture();
  const logStart = g.state.moveLog.length;
  start(g);
  select(g, "First");
  select(g, "Second");
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerOne.at(first, "oblivion")).toBeDefined();
  expect(g.playerOne.at(second, "oblivion")).toBeDefined();
  select(g, "First");
  select(g, "Done");
  expect(g.playerOne.at(first, "banished")).toBeDefined();
  expect(g.playerOne.at(second, "banished")).toBeDefined();
  expect(g.playerTwo.at(first, "banished")).toBeDefined();
  expect(g.playerTwo.at(second, "oblivion")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerTwo.handCount()).toBe(1);
  const logs = g.state.moveLog.slice(logStart);
  const firstDraw = logs.findIndex((e) => e.type === "effect.draw"),
    lastBanish = logs.map((e) => e.type).lastIndexOf("effect.banish");
  expect(firstDraw).toBeGreaterThan(lastBanish);
});
it.each(["player-one", "player-two"] as const)("the active player %s chooses first", (active) => {
  const g = fixture(active);
  start(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe(active);
  select(g, "Done");
  expect(g.state.pendingChoices[0]?.playerId).not.toBe(active);
  select(g, "Done");
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerTwo.handCount()).toBe(0);
});
it("offers only friendly Oblivion Clash cards, each once, plus Done", () => {
  const g = fixture();
  start(g);
  let c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing choice");
  expect(c.options.map((o) => o.label)).toEqual(["First", "Second", "Done"]);
  select(g, "First");
  c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing choice");
  expect(c.options.map((o) => o.label)).toEqual(["Second", "Done"]);
  select(g, "Done");
  select(g, "Done");
  expect(g.playerOne.at(first, "clash")).toBeDefined();
  expect(g.playerOne.at(resource, "oblivion")).toBeDefined();
});
it("an empty first player's Oblivion skips to the second player's optional selection", () => {
  const g = fixture("player-one", [], [first]);
  start(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  select(g, "First");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerOne.handCount()).toBe(0);
});
it("empty eligible Oblivions create no decision and no draw", () => {
  const g = fixture("player-one", [], []);
  start(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerTwo.handCount()).toBe(0);
});
it("selection progress survives saving before the other player chooses", () => {
  const g = fixture();
  start(g);
  select(g, "First");
  select(g, "Done");
  const saved = Spec.fromState(structuredClone(g.state));
  select(saved, "Second");
  select(saved, "Done");
  expect(saved.playerOne.handCount()).toBe(1);
  expect(saved.playerTwo.handCount()).toBe(1);
  expect(g.playerOne.at(first, "oblivion")).toBeDefined();
});
it("an invalid option leaves selection and all cards unchanged", () => {
  const g = fixture();
  start(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: "invalid" });
  expect(g.state).toEqual(before);
});
it("a card's Void draw runs after both players' Harvest draws", () => {
  const voidCard: AcClashCard = {
    ...first,
    id: "harvest-void",
    name: "Void Card",
    abilities: [
      {
        kind: "triggered",
        text: "Void: draw one",
        trigger: { event: "banished" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = fixture("player-one", [voidCard], [first]);
  const logStart = g.state.moveLog.length;
  start(g);
  select(g, "Void Card");
  select(g, "First");
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(
    g.state.moveLog
      .slice(logStart)
      .filter((e) => e.type === "effect.draw")
      .map((e) => e.playerId),
  ).toEqual(["player-one", "player-two", "player-one"]);
});
it("a player who chooses zero does not lose from an empty deck", () => {
  const g = fixture("player-one", [first], [first], 0);
  start(g);
  select(g, "Done");
  select(g, "Done");
  expect(g.state.phase.name).not.toBe("complete");
});
it("when both draw from empty decks the active player loses by draw order", () => {
  const g = fixture("player-one", [first], [first], 0);
  start(g);
  select(g, "First");
  select(g, "First");
  expect(g.state.phase).toEqual({ name: "complete", winner: "player-two", reason: "decked" });
});
it("movement protection excludes protected cards and no draw is granted for them", () => {
  const shield: AcClashCard = {
    ...first,
    id: "harvest-shield",
    name: "Shield",
    abilities: [
      {
        kind: "static",
        text: "First cannot be banished.",
        moveGuard: {
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            exactNames: ["First"],
          },
          destinations: ["banished"],
        },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, resource, first, second, shield],
    playerOne: {
      contender: hero,
      clash: [shield],
      hand: [harvest],
      resource: [resource, resource],
      oblivion: [first, second],
      deck: [resource, resource],
    },
    playerTwo: { contender: hero, deck: [resource] },
  });
  start(g);
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing selection");
  expect(c.options.map((o) => o.label)).toEqual(["Second", "Done"]);
  select(g, "Second");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.at(first, "oblivion")).toBeDefined();
});
it("saving midway through one player's selection preserves its pending list", () => {
  const g = fixture();
  start(g);
  select(g, "First");
  const saved = Spec.fromState(structuredClone(g.state));
  select(saved, "Second");
  select(saved, "Done");
  expect(saved.playerOne.handCount()).toBe(2);
  expect(saved.playerTwo.handCount()).toBe(0);
  expect(g.playerOne.handCount()).toBe(0);
});
it("the second player's Action banishes and draws for the correct owners", () => {
  const g = fixture("player-two");
  start(g);
  select(g, "First");
  select(g, "Done");
  select(g, "Second");
  select(g, "Done");
  expect(g.playerTwo.at(first, "banished")).toBeDefined();
  expect(g.playerOne.at(second, "banished")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.handCount()).toBe(1);
});
it("negation prevents both selections and all banishes and draws", () => {
  const cancel: AcActionCard = {
    ...resource,
    id: "harvest-cancel",
    name: "Cancel",
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [{ type: "negate" }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, resource, first, cancel],
    playerOne: {
      contender: hero,
      hand: [harvest],
      resource: [resource, resource],
      oblivion: [first],
      deck: [resource],
    },
    playerTwo: { contender: hero, hand: [cancel], oblivion: [first], deck: [resource] },
  });
  const incoming = g.playerOne.play(harvest);
  g.playerTwo.respond(cancel, incoming);
  for (let i = 0; i < 20 && g.state.responseWindow; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(first, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(first, "oblivion")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerTwo.handCount()).toBe(0);
});
it("the printed BB cost cannot be paid with only one black resource", () => {
  const red: AcActionCard = { ...resource, id: "harvest-red", name: "Red", colors: ["red"] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, resource, red],
    playerOne: { contender: hero, hand: [harvest], resource: [resource, red] },
    playerTwo: { contender: hero },
  });
  const before = structuredClone(g.state);
  g.playerOne.playFail(harvest);
  expect(g.state).toEqual(before);
});

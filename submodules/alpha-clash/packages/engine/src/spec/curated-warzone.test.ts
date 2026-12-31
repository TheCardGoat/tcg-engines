import { expect, it } from "vite-plus/test";
import { clashCard, getCard } from "@tcg/alpha-clash-cards";
import type { AcClashgroundCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const warzone = getCard("ac-ac2-101");
const red = getCard("ac-ac2-112");
const first = clashCard({
  id: "warzone-first",
  name: "First Harbinger",
  colors: [],
  affiliation: "harbinger",
  cost: { total: 0 },
  attack: 2,
  defense: 5,
});
const second = clashCard({
  ...first,
  id: "warzone-second",
  name: "Second Harbinger",
  affiliation: "harbinger",
  keywords: ["safeguard"],
});
const outsider = clashCard({
  ...first,
  id: "warzone-outsider",
  name: "Alpha",
  affiliation: "alpha",
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error("Expected selection");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
}
function endGame(activePlayer: "player-one" | "player-two") {
  return Spec.fromFixture({
    activePlayer,
    definitions: [first, second, outsider],
    playerOne: {
      clashground: [warzone],
      clash: [
        { card: first, ready: false },
        { card: second, ready: false },
        { card: outsider, ready: false },
      ],
      deck: [red, red],
    },
    playerTwo: {
      clash: [
        { card: first, ready: false },
        { card: second, ready: false },
        { card: outsider, ready: false },
      ],
      deck: [red, red],
    },
  });
}
it.each(["player-one", "player-two"] as const)(
  "Warzone lets %s choose the second Harbinger at their end step after JSON restore",
  (active) => {
    const g = endGame(active);
    g.asPlayer(active).endTurn();
    settle(g);
    const c = g.state.pendingChoices[0];
    expect(c?.playerId).toBe(active);
    if (c?.kind !== "modal") throw Error("Expected selection");
    expect(c.options.map((o) => o.label)).toEqual([first.name, second.name, "Done"]);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    choose(saved, second.name);
    expect(saved.asPlayer(active).ready(first)).toBe(false);
    expect(saved.asPlayer(active).ready(second)).toBe(true);
    expect(saved.asPlayer(active).ready(outsider)).toBe(false);
  },
);
it.each(["player-one", "player-two"] as const)("Warzone lets %s decline readying", (active) => {
  const g = endGame(active);
  g.asPlayer(active).endTurn();
  settle(g);
  choose(g, "Done");
  expect(g.asPlayer(active).ready(first)).toBe(false);
  expect(g.asPlayer(active).ready(second)).toBe(false);
});
it("Warzone does not stall an end step with no Harbingers", () => {
  const g = Spec.fromFixture({
    definitions: [outsider],
    playerOne: { clashground: [warzone], clash: [{ card: outsider, ready: false }], deck: [red] },
    playerTwo: { deck: [red] },
  });
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.activePlayer).toBe("player-two");
  expect(g.playerOne.ready(outsider)).toBe(false);
});
it.each([false, true])(
  "Warzone sends rather than negates the incoming Clashground (Irrefutable = %s)",
  (irrefutable) => {
    const incoming: AcClashgroundCard = {
      cardType: "clashground",
      id: "warzone-incoming",
      name: "Incoming ground",
      colors: [],
      cost: { total: 0 },
      keywords: irrefutable ? ["irrefutable"] : [],
      abilities: [
        {
          kind: "triggered",
          text: "Enter gain 3",
          trigger: { event: "enterPlay" },
          effects: [{ type: "gainHealth", controller: "friendly", amount: 3 }],
        },
      ],
    };
    const g = Spec.fromFixture({
      definitions: [incoming, first, outsider],
      playerOne: { hand: [incoming], health: 20, clash: [first, outsider] },
      playerTwo: { clashground: [warzone], clash: [first] },
    });
    expect(g.playerOne.atk(first)).toBe(3);
    expect(g.playerTwo.atk(first)).toBe(3);
    expect(g.playerOne.atk(outsider)).toBe(2);
    g.playerOne.play(incoming);
    g.playerTwo.activate(warzone, 0);
    g.playerOne.passRound();
    expect(g.playerOne.zone(incoming)).toBe("standby");
    expect(g.playerTwo.zone(warzone)).toBe("oblivion");
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    settle(saved);
    expect(saved.playerOne.zone(incoming)).toBe(irrefutable ? "clashground" : "oblivion");
    expect(saved.playerOne.health()).toBe(irrefutable ? 23 : 20);
    expect(saved.state.sentToOblivionThisTurn["player-one"]).toBe(irrefutable ? 0 : 1);
    expect(saved.state.sentToOblivionThisTurn["player-two"]).toBe(1);
    expect(saved.state.moveLog.some((e) => e.type === "effect.negate")).toBe(false);
    expect(saved.playerOne.atk(first)).toBe(2);
    expect(saved.playerTwo.atk(first)).toBe(2);
  },
);

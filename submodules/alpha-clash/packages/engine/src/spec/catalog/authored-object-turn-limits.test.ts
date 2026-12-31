import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const flare = getCard("ac-ac1-099");
const hero: AcContenderCard = {
  id: "limits-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const action: AcActionCard = {
  id: "limits-action",
  name: "Action",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const ready: AcActionCard = {
  ...action,
  id: "limits-ready",
  name: "Ready",
  effects: [{ type: "ready", target: { type: "card", zones: ["clash"], chosen: true } }],
};
function reset(name: string, destination: "hand" | "oblivion"): AcActionCard {
  return {
    ...action,
    id: `limits-reset-${destination}`,
    name: "Reset",
    effects: [
      destination === "hand"
        ? { type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }
        : { type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } },
      {
        type: "tutor",
        controller: "friendly",
        destination: "clash",
        target: { type: "card", controller: "any", zones: [destination], names: [name] },
      },
    ],
  };
}
function settle(g: Spec) {
  for (let i = 0; i < 24 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
for (const destination of ["hand", "oblivion"] as const) {
  it(`Flare can use its activation again after leaving to ${destination} and returning as a new object`, () => {
    const move = reset(flare.name, destination);
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, move],
      playerOne: { contender: hero, clash: [flare], hand: [move] },
      playerTwo: { contender: hero },
    });
    const source = g.playerOne.at(flare, "clash");
    g.playerOne.activate(source, 0, g.playerTwo.contender());
    expect(g.playerTwo.health()).toBe(29);
    g.playerOne.play(move, source);
    settle(g);
    expect(g.zone(source)).toBe("clash");
    const copy = Spec.fromState(structuredClone(g.state));
    copy.playerOne.activate(copy.playerOne.at(flare, "clash"), 0, copy.playerTwo.contender());
    expect(copy.playerTwo.health()).toBe(28);
  });
}
it("readying Flare does not reset the same object's activation limit", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, ready],
    playerOne: { contender: hero, clash: [flare], hand: [ready] },
    playerTwo: { contender: hero },
  });
  const source = g.playerOne.at(flare, "clash");
  g.playerOne.activate(source, 0, g.playerTwo.contender());
  g.playerOne.play(ready, source);
  settle(g);
  expect(source.ready).toBe(true);
  expect(
    g.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: source.instanceId,
      abilityIndex: 0,
      targetId: g.playerTwo.contender().instanceId,
    }),
  ).toContain("already been activated this turn");
  expect(g.playerTwo.health()).toBe(29);
  expect(source.ready).toBe(true);
});
const observer: AcClashCard = {
  id: "limits-observer",
  name: "Observer",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
  abilities: [
    {
      kind: "triggered",
      text: "Once per turn, when you play an Action, gain one health.",
      trigger: { event: "cardPlayed" },
      observer: { controller: "friendly", cardTypes: ["action"] },
      oncePerTurn: true,
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
  ],
};
for (const destination of ["hand", "oblivion"] as const) {
  it(`a once-per-turn observer gets a new limit after ${destination} re-entry`, () => {
    const move = reset(observer.name, destination);
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, observer, action, move],
      playerOne: { contender: hero, health: 20, clash: [observer], hand: [action, action, move] },
      playerTwo: { contender: hero },
    });
    g.playerOne.play(action);
    settle(g);
    expect(g.playerOne.health()).toBe(21);
    const source = g.playerOne.at(observer, "clash");
    g.playerOne.play(move, source);
    settle(g);
    expect(g.playerOne.health()).toBe(21);
    const copy = Spec.fromState(structuredClone(g.state));
    copy.playerOne.play(action);
    settle(copy);
    expect(copy.playerOne.health()).toBe(22);
  });
}
it("a ready effect does not reset a once-per-turn observer", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, observer, action, ready],
    playerOne: { contender: hero, health: 20, clash: [observer], hand: [action, action, ready] },
    playerTwo: { contender: hero },
  });
  g.playerOne.play(action);
  settle(g);
  g.playerOne.play(ready, g.playerOne.at(observer, "clash"));
  settle(g);
  g.playerOne.play(action);
  settle(g);
  expect(g.playerOne.health()).toBe(21);
});

const steal: AcActionCard = {
  ...action,
  id: "limits-steal",
  name: "Steal",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    { type: "takeControl", ready: true, target: { type: "card", zones: ["clash"], chosen: true } },
  ],
};
const reclaim: AcActionCard = {
  ...steal,
  id: "limits-reclaim",
  name: "Reclaim",
  subtype: "basic",
  counterTags: [],
};
it("control changes and effect readying do not reset Flare's activation limit", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, ready, steal, reclaim],
    playerOne: { contender: hero, clash: [flare], hand: [ready, reclaim] },
    playerTwo: { contender: hero, hand: [steal] },
  });
  const source = g.playerOne.at(flare, "clash");
  g.playerOne.activate(source, 0, g.playerTwo.contender());
  g.playerOne.play(ready, source);
  g.playerTwo.respond(steal, source);
  settle(g);
  expect(source.controller).toBe("player-two");
  g.playerOne.play(reclaim, source);
  settle(g);
  expect(source.controller).toBe("player-one");
  expect(source.ready).toBe(true);
  expect(
    g.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: source.instanceId,
      abilityIndex: 0,
      targetId: g.playerTwo.contender().instanceId,
    }),
  ).toContain("already been activated this turn");
  expect(g.playerTwo.health()).toBe(29);
});
it("control changes do not reset a once-per-turn observer", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, observer, action, ready, steal, reclaim],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [observer],
      hand: [action, action, ready, reclaim],
    },
    playerTwo: { contender: hero, health: 20, hand: [steal] },
  });
  const source = g.playerOne.at(observer, "clash");
  g.playerOne.play(action);
  settle(g);
  expect(g.playerOne.health()).toBe(21);
  g.playerOne.play(ready, source);
  g.playerTwo.respond(steal, source);
  settle(g);
  expect(source.controller).toBe("player-two");
  g.playerOne.play(reclaim, source);
  settle(g);
  expect(source.controller).toBe("player-one");
  g.playerOne.play(action);
  settle(g);
  expect(g.playerOne.health()).toBe(21);
  expect(g.playerTwo.health()).toBe(20);
});

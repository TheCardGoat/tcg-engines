import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard, AcEffect } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const annihilation = getCard("ac-ac7-035");
const hero: AcContenderCard = {
  id: "annihilation-hero",
  name: "White Hero",
  cardType: "contender",
  colors: ["white"],
  health: 30,
  attack: 0,
  defense: 0,
};
const black: AcActionCard = {
  id: "annihilation-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const first: AcClashCard = {
  id: "annihilation-first",
  name: "First",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
};
const second: AcClashCard = { ...first, id: "annihilation-second", name: "Second" };
const defeat: AcEffect = {
  type: "defeat",
  target: { type: "card", cardTypes: ["clash"], zones: ["clash"], status: "engaged" },
};
function fixture(
  one = first,
  two = second,
  action = annihilation,
  active: "player-one" | "player-two" = "player-one",
) {
  return Spec.fromFixture({
    turnNumber: 3,
    activePlayer: active,
    definitions: [hero, black, first, second, one, two, action],
    playerOne: {
      contender: hero,
      hand: active === "player-one" ? [action] : [],
      resource: [black, black, black, black],
      clash: [{ card: one, ready: false }],
      deck: [black, black, black, black],
    },
    playerTwo: {
      contender: hero,
      hand: active === "player-two" ? [action] : [],
      resource: [black, black, black, black],
      clash: [{ card: two, ready: false }],
      deck: [black, black, black, black],
    },
  });
}
function settle(g: Spec) {
  g.resolveTriggerOrder();
  for (let i = 0; i < 32 && g.state.responseWindow && !g.state.pendingChoices.length; i++) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function start(g: Spec, action = annihilation) {
  g.asPlayer(g.state.activePlayer).play(action);
  settle(g);
}
function answer(g: Spec, optionId = "yes") {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
function spell(effects: readonly AcEffect[]): AcActionCard {
  return { ...black, id: "annihilation-probe", name: "Probe", effects };
}
it.each(["player-one", "player-two"] as const)(
  "defeats both players' engaged Clash cards when %s plays it",
  (active) => {
    const g = fixture(first, second, annihilation, active);
    start(g);
    expect(g.playerOne.at(first, "oblivion")).toBeDefined();
    expect(g.playerTwo.at(second, "oblivion")).toBeDefined();
    expect(g.state.moveLog.filter((e) => e.type === "clash.defeat")).toHaveLength(2);
    expect(g.playerOne.health()).toBe(30);
    expect(g.playerTwo.health()).toBe(30);
  },
);
it("the Black deck restriction does not prevent play with a white Contender", () => {
  const g = fixture();
  start(g);
  expect(g.playerOne.at(annihilation, "oblivion")).toBeDefined();
});
it("leaves ready Clash cards and Contenders in play", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, black, first, second],
    playerOne: {
      contender: hero,
      clash: [first],
      hand: [annihilation],
      resource: [black, black, black, black],
    },
    playerTwo: { contender: hero, clash: [second] },
  });
  start(g);
  expect(g.playerOne.at(first, "clash")).toBeDefined();
  expect(g.playerTwo.at(second, "clash")).toBeDefined();
  expect(g.playerOne.contender().zone).toBe("contender");
});
it("does not require any eligible card", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, black],
    playerOne: { contender: hero, hand: [annihilation], resource: [black, black, black, black] },
    playerTwo: { contender: hero },
  });
  start(g);
  expect(g.playerOne.at(annihilation, "oblivion")).toBeDefined();
});
it("records defeat rather than sending or damage", () => {
  const g = fixture();
  const logStart = g.state.moveLog.length;
  start(g);
  const logs = g.state.moveLog.slice(logStart);
  expect(logs.filter((e) => e.type === "effect.sendToOblivion")).toHaveLength(0);
  expect(logs.filter((e) => e.type.includes("damage"))).toHaveLength(0);
  expect(g.state.defeatedThisTurn).toHaveLength(2);
});
it("movement protection against Oblivion does not prevent defeat", () => {
  const guarded: AcClashCard = {
    ...first,
    abilities: [
      {
        kind: "static",
        text: "Cannot be sent to Oblivion",
        moveGuard: { target: { type: "self" }, destinations: ["oblivion"] },
      },
    ],
  };
  const g = fixture(guarded);
  start(g);
  expect(g.playerOne.at(guarded, "oblivion")).toBeDefined();
});
it("untargeted defeat ignores Safeguard and Fortitude", () => {
  const guarded: AcClashCard = { ...first, keywords: ["safeguard", "fortitude"] };
  const g = fixture(guarded);
  start(g);
  expect(g.playerOne.at(guarded, "oblivion")).toBeDefined();
});
it("own Defeat triggers resolve while the marked source is still in play", () => {
  const returning: AcClashCard = {
    ...first,
    abilities: [
      {
        kind: "triggered",
        text: "Defeat: put this into resources",
        trigger: { event: "defeated" },
        effects: [
          {
            type: "tutor",
            controller: "friendly",
            target: { type: "source" },
            destination: "resource",
          },
        ],
      },
    ],
  };
  const g = fixture(returning);
  start(g);
  expect(g.playerOne.at(returning, "resource").ready).toBe(true);
  expect(g.playerTwo.at(second, "oblivion")).toBeDefined();
});
it("optional Defeat choices retain marked cards and survive saving", () => {
  const optional: AcClashCard = {
    ...first,
    abilities: [
      {
        kind: "triggered",
        text: "Defeat: may draw",
        trigger: { event: "defeated" },
        optional: true,
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = fixture(optional);
  start(g);
  expect(g.playerOne.at(optional, "clash")).toBeDefined();
  expect(g.state.pendingDefeats).toHaveLength(1);
  const saved = Spec.fromState(structuredClone(g.state));
  answer(saved);
  expect(saved.playerOne.handCount()).toBe(1);
  expect(saved.playerOne.at(optional, "oblivion")).toBeDefined();
  expect(saved.state.pendingDefeats).toHaveLength(0);
});
it("declining a Defeat trigger still finishes defeat", () => {
  const optional: AcClashCard = {
    ...first,
    abilities: [
      {
        kind: "triggered",
        text: "Defeat: may draw",
        trigger: { event: "defeated" },
        optional: true,
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = fixture(optional);
  start(g);
  answer(g, "no");
  expect(g.playerOne.at(optional, "oblivion")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(0);
});
it("all simultaneously defeated observers see the whole defeat batch", () => {
  const watcher: AcClashCard = {
    ...first,
    abilities: [
      {
        kind: "triggered",
        text: "Whenever a Clash is defeated, draw",
        trigger: { event: "defeated" },
        observer: { controller: "any", cardTypes: ["clash"] },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = fixture(watcher);
  start(g);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerOne.at(watcher, "oblivion")).toBeDefined();
});
it("Defeat trigger stat gains cannot rescue a marked card", () => {
  const buff: AcClashCard = {
    ...first,
    abilities: [
      {
        kind: "triggered",
        text: "Defeat: gain defense",
        trigger: { event: "defeated" },
        effects: [
          { type: "modifyStats", target: { type: "self" }, defense: 100, duration: "endOfTurn" },
        ],
      },
    ],
  };
  const g = fixture(buff);
  start(g);
  expect(g.playerOne.at(buff, "oblivion")).toBeDefined();
});
it("Defeat triggers run after later instructions of the same Action", () => {
  const victim: AcClashCard = {
    ...second,
    abilities: [
      {
        kind: "triggered",
        text: "Defeat: draw",
        trigger: { event: "defeated" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const action = spell([defeat, { type: "draw", controller: "friendly", amount: 1 }]),
    g = fixture(first, victim, action),
    logStart = g.state.moveLog.length;
  start(g, action);
  expect(
    g.state.moveLog
      .slice(logStart)
      .filter((e) => e.type === "effect.draw")
      .map((e) => e.playerId),
  ).toEqual(["player-one", "player-two"]);
});
it("Undisputed prevents explicit defeat only during its controller's Clash turn", () => {
  const protectedCard: AcClashCard = { ...first, keywords: ["undisputed"] };
  const quick: AcActionCard = {
    ...spell([defeat]),
    subtype: "quick",
    counterTags: ["counter-attack"],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, black, protectedCard, second, quick],
    playerOne: { contender: hero, clash: [protectedCard], deck: [black] },
    playerTwo: {
      contender: hero,
      clash: [{ card: second, ready: false }],
      hand: [quick],
      deck: [black],
    },
  });
  const attacker = g.playerOne.at(protectedCard, "clash");
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.playerTwo.respond(quick);
  settle(g);
  expect(g.zone(attacker)).toBe("clash");
  expect(g.playerTwo.at(second, "oblivion")).toBeDefined();
});
it("Undisputed does not prevent Annihilation during Primary", () => {
  const protectedCard: AcClashCard = { ...first, keywords: ["undisputed"] };
  const g = fixture(protectedCard);
  start(g);
  expect(g.playerOne.at(protectedCard, "oblivion")).toBeDefined();
});
it("a negated Annihilation does not mark any card defeated", () => {
  const cancel: AcActionCard = {
    ...black,
    id: "annihilation-cancel",
    name: "Cancel",
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [{ type: "negate" }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, black, first, cancel],
    playerOne: {
      contender: hero,
      hand: [annihilation],
      resource: [black, black, black, black],
      clash: [{ card: first, ready: false }],
    },
    playerTwo: { contender: hero, hand: [cancel] },
  });
  g.playerOne.play(annihilation);
  g.playerTwo.respond(cancel);
  settle(g);
  expect(g.playerOne.at(first, "clash")).toBeDefined();
  expect(g.state.defeatedThisTurn).toHaveLength(0);
});
it("a Clash readied in response is outside the resolved defeat batch", () => {
  const ready: AcActionCard = {
    ...black,
    id: "annihilation-ready",
    name: "Ready",
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [{ type: "ready", target: { type: "card", zones: ["clash"], chosen: true } }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, black, first, ready],
    playerOne: { contender: hero, hand: [annihilation], resource: [black, black, black, black] },
    playerTwo: { contender: hero, hand: [ready], clash: [{ card: first, ready: false }] },
  });
  const victim = g.playerTwo.at(first, "clash");
  g.playerOne.play(annihilation);
  g.playerTwo.respond(ready, victim);
  settle(g);
  expect(g.zone(victim)).toBe("clash");
  expect(victim.ready).toBe(true);
});

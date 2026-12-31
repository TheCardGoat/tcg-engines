import { expect, it } from "vite-plus/test";
import { accessory, action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const suite = getCard("ac-ac5-062"),
  ashes = getCard("ac-ac7-101"),
  valen = getCard("ac-ac7-072");
const body = clashCard({
  id: "suite-body",
  name: "Visitor",
  colors: [],
  cost: { total: 0 },
  affiliation: "alpha",
  attack: 1,
  defense: 5,
});
const relic = accessory({
  id: "suite-relic",
  name: "Relic",
  colors: [],
  cost: { total: 0 },
  subtype: "relic",
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function healChoice(g: Spec, answer: "yes" | "no", targetId: string) {
  for (let i = 0; i < 20; i++) {
    settle(g);
    const c = g.state.pendingChoices[0];
    if (!c) return;
    const base = { type: "resolveChoice" as const, playerId: c.playerId, choiceId: c.id };
    expect(c.playerId).toBe("player-one");
    if (c.kind === "target") {
      expect(c.candidates).toContain(targetId);
      g.run({ ...base, optionId: targetId });
    } else if (c.kind === "option") g.run({ ...base, optionId: answer });
    else throw Error(`Unexpected Suite choice ${c.kind}`);
  }
  throw Error("Unsettled Suite choice");
}
it.each(["yes", "no"] as const)(
  "Clarity's Suite can %s its optional engagement and heal the opposing Contender",
  (answer) => {
    const g = Spec.fromFixture({
      definitions: [body],
      playerOne: { clashground: [suite], hand: [body] },
      playerTwo: { health: 12 },
    });
    g.playerOne.playAndResolve(body);
    settle(g);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    healChoice(saved, answer, saved.playerTwo.contender().instanceId);
    expect(saved.playerTwo.health()).toBe(answer === "yes" ? 13 : 12);
    expect(saved.ready(saved.playerOne.at(suite, "clashground"))).toBe(answer !== "yes");
  },
);
it("Clarity's Suite cannot pay engagement again for a second entrant", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { clashground: [suite], hand: [body, body], health: 15 },
  });
  for (const health of [16, 16]) {
    g.playerOne.playAndResolve(g.playerOne.instances(body).find((c) => c.zone === "hand")!);
    healChoice(g, "yes", g.playerOne.contender().instanceId);
    expect(g.playerOne.health()).toBe(health);
  }
});
it("Clarity's Suite ignores non-Clash entries", () => {
  const g = Spec.fromFixture({
    definitions: [relic],
    playerOne: { clashground: [suite], hand: [relic], health: 15 },
  });
  g.playerOne.playAndResolve(relic);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.health()).toBe(15);
  expect(g.ready(g.playerOne.at(suite, "clashground"))).toBe(true);
});
it.each(["top", "bottom"] as const)(
  "Clarity's Suite foretells to the %s only at its controller's turn start",
  (position) => {
    const g = Spec.fromFixture({
      definitions: [body, relic],
      activePlayer: "player-two",
      playerOne: { clashground: [suite], deck: [body, relic, body] },
      playerTwo: { deck: [body, relic, body] },
    });
    const first = g.state.deckOrder["player-one"][0];
    g.playerTwo.endTurn();
    settle(g);
    const c = g.state.pendingChoices[0];
    expect(c?.playerId).toBe("player-one");
    if (!c) throw Error("Missing foretell");
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    saved.run({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      deckOrder: position === "top" ? { top: [first], bottom: [] } : { top: [], bottom: [first] },
    });
    settle(saved);
    expect(saved.state.cards[first].zone).toBe(position === "top" ? "hand" : "deck");
    if (position === "bottom") expect(saved.state.deckOrder["player-one"].at(-1)).toBe(first);
    saved.playerOne.turn("skip");
    saved.playerOne.endTurn();
    settle(saved);
    expect(saved.state.pendingChoices).toHaveLength(0);
  },
);
it.each(["player-one", "player-two"] as const)(
  "Life From Ashes heals %s for specific pips rather than total cost",
  (controller) => {
    const target = clashCard({
      ...body,
      affiliation: "alpha",
      id: "ashes-pips",
      name: "Costly",
      cost: { total: 7, pips: { red: 1, blue: 2 } },
    });
    const g = Spec.fromFixture({
      definitions: [target],
      playerOne: {
        contender: valen,
        health: 10,
        hand: [ashes],
        resource: [ashes, ashes],
        clash: controller === "player-one" ? [target] : [],
      },
      playerTwo: { health: 10, clash: controller === "player-two" ? [target] : [] },
    });
    g.playerOne.play(ashes, g.asPlayer(controller).at(target, "clash"));
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    settle(saved);
    expect(saved.asPlayer(controller).zone(target)).toBe("oblivion");
    expect(saved.asPlayer(controller).health()).toBe(13);
    expect(saved.asPlayer(controller === "player-one" ? "player-two" : "player-one").health()).toBe(
      10,
    );
  },
);
it("Life From Ashes cancels healing if its declared target changes zone", () => {
  const target = clashCard({
    ...body,
    affiliation: "alpha",
    id: "ashes-return",
    cost: { total: 2, pips: { white: 2 } },
  });
  const bounce = action({
    id: "ashes-bounce",
    name: "Return",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [
      { type: "returnToHand", target: { type: "card", cardTypes: ["clash"], chosen: true } },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [target, bounce],
    playerOne: { contender: valen, hand: [ashes], resource: [ashes, ashes] },
    playerTwo: { health: 10, clash: [target], hand: [bounce] },
  });
  const instance = g.playerTwo.at(target, "clash");
  g.playerOne.play(ashes, instance);
  g.playerTwo.respond(bounce, instance);
  settle(g);
  expect(g.playerTwo.zone(target)).toBe("hand");
  expect(g.playerTwo.health()).toBe(10);
});
it.each(["protected", "banished"] as const)(
  "Life From Ashes still heals when its legal target is %s instead of sent",
  (kind) => {
    const target = clashCard({
      ...body,
      affiliation: "alpha",
      id: `ashes-${kind}`,
      cost: { total: 5, pips: { white: 2 } },
      abilities: [
        kind === "protected"
          ? {
              kind: "static",
              text: "Cannot move",
              moveGuard: {
                target: { type: "self" },
                destinations: ["oblivion"],
                opponentsOnly: true,
              },
            }
          : {
              kind: "static",
              text: "Banish on leave",
              banishOnLeave: { target: { type: "self" } },
            },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [target],
      playerOne: { contender: valen, hand: [ashes], resource: [ashes, ashes] },
      playerTwo: { health: 10, clash: [target] },
    });
    g.playerOne.playAndResolve(ashes, g.playerTwo.at(target, "clash"));
    settle(g);
    expect(g.playerTwo.zone(target)).toBe(kind === "protected" ? "clash" : "banished");
    expect(g.playerTwo.health()).toBe(12);
  },
);
it("Life From Ashes rejects wrong pips and non-Clash targets", () => {
  for (const variant of ["color", "target"]) {
    const g = Spec.fromFixture({
      definitions: [body, relic],
      playerOne: {
        contender: valen,
        hand: [ashes],
        resource: variant === "color" ? [ashes, body] : [ashes, ashes],
      },
      playerTwo: { clash: [body], accessory: [relic] },
    });
    const before = structuredClone(g.state);
    expect(
      g.playerOne.playFail(
        ashes,
        variant === "target" ? g.playerTwo.at(relic, "accessory") : g.playerTwo.at(body, "clash"),
      ),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it("Clarity's Suite observes created Clash tokens", () => {
  const maker = action({
    id: "suite-maker",
    name: "Create token",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "createTokens",
        controller: "friendly",
        amount: 1,
        token: {
          name: "Visitor token",
          cardType: "clash",
          colors: [],
          affiliation: "alpha",
          attack: 1,
          defense: 1,
        },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [maker],
    playerOne: { clashground: [suite], hand: [maker], health: 15 },
  });
  g.playerOne.playAndResolve(maker);
  healChoice(g, "yes", g.playerOne.contender().instanceId);
  expect(g.playerOne.health()).toBe(16);
  expect(g.ready(g.playerOne.at(suite, "clashground"))).toBe(false);
});

import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const defense = getCard("ac-ac4-087");
const resource: AcActionCard = {
  id: "vigilant-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "vigilant-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
};
const quick: AcActionCard = {
  ...resource,
  id: "vigilant-quick",
  name: "Quick",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const negate: AcActionCard = { ...quick, id: "vigilant-negate", effects: [{ type: "negate" }] };
const bounce: AcActionCard = {
  ...quick,
  id: "vigilant-bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const enter: AcActionCard = {
  ...quick,
  id: "vigilant-enter",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      destination: "clash",
      target: {
        type: "card",
        controller: "friendly",
        zones: ["hand"],
        cardTypes: ["clash"],
        limit: 1,
      },
    },
  ],
};
const late: AcActionCard = {
  ...resource,
  id: "vigilant-late",
  effects: [
    {
      type: "tutor",
      controller: "opponent",
      destination: "clash",
      target: {
        type: "card",
        controller: "friendly",
        zones: ["hand"],
        cardTypes: ["clash"],
        limit: 1,
      },
    },
  ],
};
function fixture(count = 2, friendly = 2, resources = [resource, resource, resource]) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, body, negate, bounce, enter, late, ...resources],
    playerOne: {
      clash: Array.from({ length: count }, () => body),
      hand: [negate, bounce, enter, body, late],
      resource: [resource],
    },
    playerTwo: {
      clash: Array.from({ length: friendly }, () => body),
      hand: [defense, enter, body],
      resource: resources,
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function begin(g: Spec) {
  const attacker = Object.values(g.state.cards).find(
    (c) => c.controller === "player-one" && c.zone === "clash",
  );
  g.playerOne.attack(attacker ?? g.playerOne.contender(), g.playerTwo.contender());
}
function respond(g: Spec) {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(defense, "hand").instanceId,
    targetId: "player-one",
  });
}
function friendlyDefense(g: Spec) {
  return Object.values(g.state.cards)
    .filter((c) => c.controller === "player-two" && c.zone === "clash")
    .map((c) => g.playerTwo.dfn(c));
}
it.each([0, 1, 3])(
  "%s opposing Clash cards give the same bonus to all friendly Clash cards",
  (count) => {
    const g = fixture(count);
    begin(g);
    respond(g);
    settle(g);
    expect(friendlyDefense(g)).toEqual([10 + count, 10 + count]);
    expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(3);
    expect(g.playerTwo.dfn(g.playerTwo.contender())).toBe(1);
    if (count) expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(10);
    expect(g.playerTwo.at(defense, "oblivion")).toBeDefined();
  },
);
it("the count is taken at resolution after a responding Clash enters", () => {
  const g = fixture(1);
  begin(g);
  respond(g);
  g.playerOne.respond(enter);
  settle(g);
  expect(friendlyDefense(g)).toEqual([12, 12]);
});
it("the count excludes a Clash removed before resolution", () => {
  const g = fixture(2);
  begin(g);
  respond(g);
  const other = Object.values(g.state.cards).find(
    (c) =>
      c.zone === "clash" &&
      c.controller === "player-one" &&
      c.instanceId !== g.state.clash?.attackerId,
  );
  if (!other) throw new Error("Missing second Clash");
  g.playerOne.respond(bounce, other);
  settle(g);
  expect(friendlyDefense(g)).toEqual([11, 11]);
});
it("later opposing entries do not change the resolved bonus", () => {
  const g = fixture(1);
  begin(g);
  respond(g);
  settle(g);
  g.clashToDamage();
  g.playerOne.play(body);
  settle(g);
  expect(friendlyDefense(g)).toEqual([11, 11]);
});
it("a friendly Clash entering later does not gain the resolved bonus", () => {
  const g = fixture(1);
  begin(g);
  respond(g);
  settle(g);
  g.clashToDamage();
  g.playerOne.play(late);
  settle(g);
  expect(friendlyDefense(g)).toEqual([11, 11, 10]);
});
it("negation applies no bonus", () => {
  const g = fixture();
  begin(g);
  respond(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(friendlyDefense(g)).toEqual([10, 10]);
});
it("a saved response keeps the declared opponent", () => {
  const g = fixture(3);
  begin(g);
  respond(g);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(friendlyDefense(copy)).toEqual([13, 13]);
  expect(friendlyDefense(g)).toEqual([10, 10]);
});
it("the bonus survives the Clash and expires at turn end", () => {
  const g = fixture();
  begin(g);
  respond(g);
  settle(g);
  g.clashToDamage();
  expect(friendlyDefense(g)).toEqual([12, 12]);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  expect(friendlyDefense(g)).toEqual([10, 10]);
});
it.each(["missing", "self", "card"])("rejects a %s player target before payment", (kind) => {
  const g = fixture();
  begin(g);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(defense, "hand").instanceId,
      targetId:
        kind === "missing"
          ? undefined
          : kind === "self"
            ? "player-two"
            : g.playerOne.at(body, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("requires three resources", () => {
  const g = fixture(1, 1, [resource, resource]);
  begin(g);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(defense, "hand").instanceId,
      targetId: "player-one",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("requires one white resource", () => {
  const green: AcActionCard = { ...resource, id: "vigilant-green", colors: ["green"] };
  const g = fixture(1, 1, [green, green, green]);
  begin(g);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(defense, "hand").instanceId,
      targetId: "player-one",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("cannot play outside a Counter-Attack window", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [resource],
    playerTwo: { hand: [defense], resource: [resource, resource, resource] },
  });
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-two",
      cardId: g.playerTwo.at(defense, "hand").instanceId,
      targetId: "player-one",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("cannot answer a Counter-Play window", () => {
  const g = fixture();
  g.playerOne.play(body);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(defense, "hand").instanceId,
      targetId: "player-one",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("an empty friendly Clash Zone still permits targeting and payment", () => {
  const g = fixture(1, 0);
  begin(g);
  respond(g);
  settle(g);
  expect(friendlyDefense(g)).toEqual([]);
  expect(g.playerTwo.at(defense, "oblivion")).toBeDefined();
});
it("the first player counts the second player's Clash cards", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [body, resource],
    playerOne: { hand: [defense], clash: [body], resource: [resource, resource, resource] },
    playerTwo: { clash: [body, body, body] },
  });
  g.playerTwo.attack(g.playerTwo.at(body, "clash"), g.playerOne.contender());
  g.run({
    type: "respond",
    playerId: "player-one",
    cardId: g.playerOne.at(defense, "hand").instanceId,
    targetId: "player-two",
  });
  settle(g);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(13);
  expect(g.playerTwo.dfn(g.playerTwo.at(body, "clash"))).toBe(10);
});
it("the defense bonus lets an obstructing Clash survive otherwise lethal damage", () => {
  const fragile: AcClashCard = { ...body, id: "vigilant-fragile", defense: 2 };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [body, fragile, resource],
    playerOne: { clash: [body, body] },
    playerTwo: { hand: [defense], clash: [fragile], resource: [resource, resource, resource] },
  });
  begin(g);
  respond(g);
  settle(g);
  g.playerTwo.obstruct([fragile]);
  g.clashToDamage();
  expect(g.playerTwo.at(fragile, "clash")).toBeDefined();
  expect(g.playerTwo.dfn(g.playerTwo.at(fragile, "clash"))).toBe(4);
});

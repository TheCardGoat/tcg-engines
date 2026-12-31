import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const removal = getCard("ac-ac5-032");
const resource = getCard("ac-ac1-019");
const body = clashCard({
  id: "life-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 5 },
  attack: 1,
  defense: 8,
});
const bounce = action({
  id: "life-bounce",
  name: "Return target",
  colors: [],
  cost: { total: 0 },
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
});
function setup() {
  return Spec.fromFixture({
    definitions: [body, bounce],
    playerOne: { clash: [body], hand: [bounce] },
    playerTwo: { health: 20, hand: [removal], resource: Array(5).fill(resource) },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function respond(g: Spec, healthReduction = 0) {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.hand(removal).instanceId,
    targetId: g.playerOne.at(body, "clash").instanceId,
    healthReduction,
  });
}

it("From Life to Death cancels its entire paragraph when its sole target leaves before resolution", () => {
  const g = setup();
  g.playerOne.attack(body, g.playerTwo.contender());
  respond(g, 4);
  g.playerOne.respond(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.zone(body)).toBe("hand");
  expect(g.playerTwo.zone(removal)).toBe("oblivion");
  expect(g.playerTwo.health()).toBe(16); // The already-paid declaration cost is not refunded.
});

it.each([0, 1, 2, 3, 4])(
  "From Life to Death pays %i health and reduces only black pips",
  (healthReduction) => {
    const g = setup();
    g.playerOne.attack(body, g.playerTwo.contender());
    respond(g, healthReduction);
    expect(g.playerTwo.health()).toBe(20 - healthReduction);
    expect(
      g.playerTwo.instances(resource).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(healthReduction);
    settle(g);
    expect(g.playerOne.zone(body)).toBe("oblivion");
    expect(g.playerTwo.zone(removal)).toBe("banished");
  },
);

it.each([-1, 0.5, 5, NaN, Infinity])(
  "From Life to Death rejects invalid health payment %s atomically",
  (healthReduction) => {
    const g = setup();
    g.playerOne.attack(body, g.playerTwo.contender());
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "respond",
        playerId: "player-two",
        cardId: g.playerTwo.hand(removal).instanceId,
        targetId: g.playerOne.at(body, "clash").instanceId,
        healthReduction,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);

it("From Life to Death still banishes itself when a legal target is protected from sending", () => {
  const protectedBody = clashCard({
    ...body,
    affiliation: "alpha",
    id: "life-protected",
    abilities: [
      {
        kind: "static",
        text: "Cannot be sent",
        moveGuard: { target: { type: "self" }, destinations: ["oblivion"] },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [protectedBody],
    playerOne: { clash: [protectedBody] },
    playerTwo: { hand: [removal], resource: Array(5).fill(resource) },
  });
  g.playerOne.attack(protectedBody, g.playerTwo.contender());
  g.playerTwo.respond(removal, g.playerOne.at(protectedBody, "clash"));
  settle(g);
  expect(g.playerOne.zone(protectedBody)).toBe("clash");
  expect(g.playerTwo.zone(removal)).toBe("banished");
});

it("From Life to Death rejects a six-cost target before paying health or resources", () => {
  const expensive = clashCard({
    ...body,
    affiliation: "alpha",
    id: "life-expensive",
    cost: { total: 6 },
  });
  const g = Spec.fromFixture({
    definitions: [expensive],
    playerOne: { clash: [expensive] },
    playerTwo: { hand: [removal], resource: [resource] },
  });
  g.playerOne.attack(expensive, g.playerTwo.contender());
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.hand(removal).instanceId,
      targetId: g.playerOne.at(expensive, "clash").instanceId,
      healthReduction: 4,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});

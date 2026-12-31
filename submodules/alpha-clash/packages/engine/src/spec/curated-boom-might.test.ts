import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const boom = getCard("ac-ac1-119"),
  might = getCard("ac-ac6-162"),
  red = getCard("ac-ac2-112"),
  ground = getCard("ac-ac7-143");
const body = clashCard({
  id: "boom-body",
  name: "Survivor",
  colors: [],
  affiliation: "alpha",
  cost: { total: 0 },
  attack: 2,
  defense: 8,
});
const safe = clashCard({
  ...body,
  id: "boom-safe",
  name: "Safeguarded survivor",
  affiliation: "alpha",
  keywords: ["safeguard"],
});
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it("BOOM needs no target and deals five non-clash damage to every in-play Clash, including Safeguard", () => {
  const g = Spec.fromFixture({
    definitions: [body, safe],
    playerOne: {
      hand: [boom, body],
      clash: [body, safe],
      resource: Array(4).fill(red),
      deck: [body],
    },
    playerTwo: { clash: [body, safe], hand: [body], deck: [body] },
  });
  g.playerOne.playAndResolve(boom);
  settle(g);
  for (const player of [g.playerOne, g.playerTwo])
    for (const c of player.instances(body).concat(player.instances(safe))) {
      expect(c.phaseDamage).toBe(c.zone === "clash" ? 5 : 0);
      expect(c.clashDamage).toBe(0);
    }
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerTwo.health()).toBe(25);
});
it("BOOM can resolve on an empty battlefield", () => {
  const g = Spec.fromFixture({ playerOne: { hand: [boom], resource: Array(4).fill(red) } });
  g.playerOne.playAndResolve(boom);
  settle(g);
  expect(g.playerOne.zone(boom)).toBe("oblivion");
});
it("BOOM defeats both sides together and resolves nonactive Defeat triggers first", () => {
  const doomed = clashCard({
    ...body,
    id: "boom-doomed",
    name: "Doomed",
    affiliation: "alpha",
    defense: 5,
    abilities: [
      {
        kind: "triggered",
        text: "Lose one on defeat",
        trigger: { event: "defeated" },
        effects: [{ type: "loseHealth", controller: "friendly", amount: 1 }],
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [doomed],
    playerOne: { hand: [boom], clash: [doomed], resource: Array(4).fill(red) },
    playerTwo: { clash: [doomed] },
  });
  g.playerOne.playAndResolve(boom);
  settle(g);
  expect(g.playerOne.zone(doomed)).toBe("oblivion");
  expect(g.playerTwo.zone(doomed)).toBe("oblivion");
  expect(g.playerOne.health()).toBe(29);
  expect(g.playerTwo.health()).toBe(24);
  expect(g.state.moveLog.filter((e) => e.type === "effect.health").map((e) => e.playerId)).toEqual([
    "player-two",
    "player-one",
  ]);
});
it.each(["none", "friendly", "opponent"])(
  "Conquering Might's attach cost uses only a %s Clashground",
  (owner) => {
    const g = Spec.fromFixture({
      definitions: [body],
      playerOne: {
        clash: [body],
        accessory: [might],
        resource: [red, red],
        clashground: owner === "friendly" ? [ground] : [],
      },
      playerTwo: { clashground: owner === "opponent" ? [ground] : [] },
    });
    expect(g.playerOne.atk(body)).toBe(2);
    expect(g.playerOne.dfn(body)).toBe(8);
    g.playerOne.attach(might, g.playerOne.at(body, "clash"));
    expect(
      g.playerOne.instances(red).filter((c) => c.zone === "resource" && !c.ready),
    ).toHaveLength(owner === "friendly" ? 1 : 2);
    expect(g.playerOne.atk(body)).toBe(4);
    expect(g.playerOne.dfn(body)).toBe(10);
  },
);
it("Conquering Might rejects an unpaid red pip and preserves the board", () => {
  const blue = getCard("ac-ac4-113");
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { clash: [body], accessory: [might], resource: [red, blue] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.attachFail(might, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Conquering Might's static bonus ends when it leaves the host", () => {
  const bounce = action({
    id: "might-bounce",
    name: "Return weapon",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "returnToHand",
        target: { type: "card", cardTypes: ["accessory"], zones: ["clash"], chosen: true },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [body, bounce],
    playerOne: { clash: [body], accessory: [might], resource: [red, red], hand: [bounce] },
  });
  g.playerOne.attach(might, g.playerOne.at(body, "clash"));
  g.playerOne.playAndResolve(bounce, g.playerOne.at(might, "clash"));
  settle(g);
  expect(g.playerOne.atk(body)).toBe(2);
  expect(g.playerOne.dfn(body)).toBe(8);
});

it("Conquering Might's Clashground discount does not reduce its play cost", () => {
  const g = Spec.fromFixture({
    playerOne: { hand: [might], resource: [red, red], clashground: [ground] },
  });
  g.playerOne.playAndResolve(might);
  settle(g);
  expect(g.playerOne.zone(might)).toBe("accessory");
  expect(g.playerOne.instances(red).filter((c) => !c.ready)).toHaveLength(2);
});

it("Conquering Might charges again when moving to another host after JSON restoration", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: {
      clash: [body, body],
      accessory: [might],
      resource: [red, red],
      clashground: [ground],
    },
  });
  const [first, second] = g.playerOne.instances(body);
  g.playerOne.attach(might, first);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  saved.playerOne.attach(saved.playerOne.at(might, "clash"), saved.state.cards[second.instanceId]);
  expect(saved.atk(saved.state.cards[first.instanceId])).toBe(2);
  expect(saved.atk(saved.state.cards[second.instanceId])).toBe(4);
  expect(saved.playerOne.instances(red).filter((c) => !c.ready)).toHaveLength(2);
});

it.each(["contender", "opponent"])("Conquering Might rejects a %s host before paying", (host) => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { accessory: [might], resource: [red, red] },
    playerTwo: { clash: [body] },
  });
  const before = structuredClone(g.state);
  expect(
    g.playerOne.attachFail(
      might,
      host === "contender" ? g.playerOne.contender() : g.playerTwo.at(body, "clash"),
    ),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});

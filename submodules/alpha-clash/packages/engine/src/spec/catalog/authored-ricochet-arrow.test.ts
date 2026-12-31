import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcClashgroundCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const arrow = getCard("ac-ac5-058");
const green: AcActionCard = {
  id: "ricochet-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...green, id: "ricochet-red", name: "Red", colors: ["red"] };
const first: AcClashCard = {
  id: "ricochet-first",
  name: "First",
  cardType: "clash",
  colors: ["green"],
  cost: { total: 0 },
  attack: 2,
  defense: 6,
};
const second: AcClashCard = { ...first, id: "ricochet-second", name: "Second" };
const fragile: AcClashCard = { ...first, id: "ricochet-fragile", name: "Fragile", defense: 2 };
const safe: AcClashCard = { ...second, id: "ricochet-safe", name: "Safe", keywords: ["safeguard"] };
const tough: AcClashCard = {
  ...first,
  id: "ricochet-tough",
  name: "Tough",
  keywords: ["fortitude"],
};
const ground: AcClashgroundCard = {
  id: "ricochet-ground",
  name: "Ground",
  cardType: "clashground",
  colors: ["green"],
  cost: { total: 0 },
  abilities: [],
};
const bounce: AcActionCard = {
  ...green,
  id: "ricochet-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clash", "clashground"], chosen: true },
    },
  ],
};
const replace: AcActionCard = {
  ...bounce,
  id: "ricochet-replace",
  effects: [
    {
      type: "tutor",
      controller: "opponent",
      target: {
        type: "card",
        zones: ["hand"],
        cardTypes: ["clashground"],
        controller: "opponent",
        chosen: true,
      },
      destination: "clashground",
    },
  ],
};
const steal: AcActionCard = {
  ...bounce,
  id: "ricochet-steal",
  effects: [
    {
      type: "takeControl",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "ricochet-negate", effects: [{ type: "negate" }] };
const barrier: AcActionCard = {
  ...bounce,
  id: "ricochet-barrier",
  effects: [
    {
      type: "preventNextDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 2,
      damageType: "non-clash",
      duration: "endOfTurn",
    },
  ],
};
function fixture(
  location: "none" | "friendly" | "enemy" = "friendly",
  resources: readonly AcActionCard[] = [green, green, green],
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      green,
      red,
      first,
      second,
      fragile,
      safe,
      tough,
      ground,
      bounce,
      replace,
      steal,
      negate,
      barrier,
    ],
    playerOne: {
      hand: [arrow, steal, ground],
      clash: [first],
      clashground: location === "friendly" ? [ground] : [],
      resource: resources,
      deck: [green, green],
    },
    playerTwo: {
      clash: [first, second, fragile, safe, tough],
      clashground: location === "enemy" ? [ground] : [],
      hand: [bounce, replace, negate, barrier],
      deck: [green, green],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec, a = first, b = second) {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(arrow, "hand").instanceId,
    targetId: g.playerTwo.at(a, "clash").instanceId,
    targetIds: [g.playerTwo.at(b, "clash").instanceId],
  });
}
it("with a friendly Clashground, deals two non-clash damage to each distinct enemy target in order", () => {
  const g = fixture();
  start(g);
  settle(g);
  expect(g.playerTwo.at(first, "clash").phaseDamage).toBe(2);
  expect(g.playerTwo.at(second, "clash").phaseDamage).toBe(2);
  expect(g.playerTwo.at(first, "clash").clashDamage).toBe(0);
  expect(g.state.nonClashDamageDealtByPlayer["player-one"]).toBe(4);
  const logs = g.state.moveLog.filter((e) => e.type === "effect.damage");
  expect(logs).toHaveLength(2);
  expect(logs[0]?.message).toContain("First");
  expect(logs[1]?.message).toContain("Second");
  expect(logs.every((e) => e.public && e.message.includes("2 non-clash damage"))).toBe(true);
  expect(g.playerOne.at(arrow, "oblivion")).toBeDefined();
});
for (const location of ["none", "enemy"] as const)
  it(`without a friendly ground (${location}), damages only the first declared target`, () => {
    const g = fixture(location);
    start(g);
    settle(g);
    expect(g.playerTwo.at(first, "clash").phaseDamage).toBe(2);
    expect(g.playerTwo.at(second, "clash").phaseDamage).toBe(0);
  });
it("declares both targets even when no Clashground is controlled", () => {
  const g = fixture("none");
  expect(g.playerOne.playFail(arrow, g.playerTwo.at(first, "clash"))).toContain("target");
  expect(g.playerOne.at(arrow, "hand")).toBeDefined();
  expect(
    Object.values(g.state.cards)
      .filter((c) => c.controller === "player-one" && c.zone === "resource")
      .every((c) => c.ready),
  ).toBe(true);
});
it("rejects the same card in both declarations", () => {
  const g = fixture();
  const id = g.playerTwo.at(first, "clash").instanceId;
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(arrow, "hand").instanceId,
      targetId: id,
      targetIds: [id],
    }),
  ).toContain("distinct");
});
for (const index of [0, 1])
  it(`rejects friendly targets at declaration ${index}`, () => {
    const g = fixture();
    const own = g.playerOne.at(first, "clash").instanceId;
    const enemy = g.playerTwo.at(second, "clash").instanceId;
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(arrow, "hand").instanceId,
        targetId: index === 0 ? own : enemy,
        targetIds: [index === 1 ? own : enemy],
      }),
    ).toContain("legal");
  });
it("rejects Safeguard and a Contender as either required Clash target", () => {
  const g = fixture();
  const cardId = g.playerOne.at(arrow, "hand").instanceId;
  for (const id of [g.playerTwo.at(safe, "clash").instanceId, g.playerTwo.contender().instanceId])
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId,
        targetId: g.playerTwo.at(first, "clash").instanceId,
        targetIds: [id],
      }),
    ).toContain("legal");
});
for (const lost of [first, second])
  it(`if ${lost.name} leaves before resolution, neither instruction in the paragraph resolves`, () => {
    const g = fixture();
    start(g);
    g.playerTwo.respond(bounce, g.playerTwo.at(lost, "clash"));
    settle(g);
    expect(g.playerTwo.at(lost, "hand")).toBeDefined();
    expect(g.playerTwo.at(lost === first ? second : first, "clash").phaseDamage).toBe(0);
    expect(g.state.moveLog.filter((e) => e.type === "effect.damage")).toHaveLength(0);
  });
it("losing control of the friendly ground in a response removes the bonus", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(bounce, g.playerOne.at(ground, "clashground"));
  settle(g);
  expect(g.playerTwo.at(first, "clash").phaseDamage).toBe(2);
  expect(g.playerTwo.at(second, "clash").phaseDamage).toBe(0);
});
it("putting a friendly ground into play during responses enables the bonus", () => {
  const g = fixture("none");
  start(g);
  g.playerTwo.respond(replace, g.playerOne.at(ground, "hand"));
  settle(g);
  expect(g.playerOne.at(ground, "clashground")).toBeDefined();
  expect(g.playerTwo.at(second, "clash").phaseDamage).toBe(2);
});
it("a target becoming friendly before resolution makes the paragraph illegal", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(bounce, g.playerOne.at(ground, "clashground"));
  g.playerOne.respond(steal, g.playerTwo.at(second, "clash"));
  settle(g);
  expect(g.playerOne.at(second, "clash")).toBeDefined();
  expect(g.playerTwo.at(first, "clash").phaseDamage).toBe(0);
});
it("Fortitude does not prevent non-clash damage", () => {
  const g = fixture();
  start(g, tough, second);
  settle(g);
  expect(g.playerTwo.at(tough, "clash").phaseDamage).toBe(2);
});
it("prevention of the first damage does not prevent the second instruction", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(barrier, g.playerTwo.at(first, "clash"));
  settle(g);
  expect(g.playerTwo.at(first, "clash").phaseDamage).toBe(0);
  expect(g.playerTwo.at(second, "clash").phaseDamage).toBe(2);
});
it("defeating the first target does not stop the later damage to the distinct second target", () => {
  const g = fixture();
  start(g, fragile, second);
  settle(g);
  expect(g.playerTwo.at(fragile, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(second, "clash").phaseDamage).toBe(2);
});
it("negating the Action prevents both damage instructions", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerTwo.at(first, "clash").phaseDamage).toBe(0);
  expect(g.playerTwo.at(second, "clash").phaseDamage).toBe(0);
});
it("saved Standby preserves both declarations and their order", () => {
  const g = fixture();
  start(g);
  const resumed = Spec.fromState(structuredClone(g.state));
  settle(resumed);
  expect(resumed.playerTwo.at(first, "clash").phaseDamage).toBe(2);
  expect(resumed.playerTwo.at(second, "clash").phaseDamage).toBe(2);
});
for (const resources of [
  [green, green],
  [green, red, red],
])
  it("failed total or green payment leaves the Action and resources unchanged", () => {
    const g = fixture("friendly", resources);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(arrow, "hand").instanceId,
        targetId: g.playerTwo.at(first, "clash").instanceId,
        targetIds: [g.playerTwo.at(second, "clash").instanceId],
      }),
    ).toBeTruthy();
    expect(g.playerOne.at(arrow, "hand")).toBeDefined();
    expect(
      Object.values(g.state.cards)
        .filter((c) => c.controller === "player-one" && c.zone === "resource")
        .every((c) => c.ready),
    ).toBe(true);
  });
it("non-clash damage expires at the normal turn boundary", () => {
  const g = fixture();
  start(g);
  settle(g);
  g.playerOne.endTurn();
  expect(g.playerTwo.at(first, "clash").phaseDamage).toBe(0);
  expect(g.playerTwo.at(second, "clash").phaseDamage).toBe(0);
});

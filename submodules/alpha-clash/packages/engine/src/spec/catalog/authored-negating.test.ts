import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const buff = getCard("ac-ac5-066");
const white: AcActionCard = {
  id: "negating-white",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...white, id: "negating-red", colors: ["red"] };
const multi: AcActionCard = { ...white, id: "negating-multi", colors: ["white", "red"] };
const hero: AcContenderCard = {
  id: "negating-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["white"],
  health: 30,
  attack: 0,
  defense: 0,
};
const wrong: AcContenderCard = { ...hero, id: "negating-wrong", colors: ["blue"] };
const body: AcClashCard = {
  id: "negating-body",
  name: "Body",
  cardType: "clash",
  colors: ["white"],
  cost: { total: 0 },
  attack: 3,
  defense: 6,
};
const attacker: AcClashCard = {
  ...body,
  id: "negating-attacker",
  name: "Attacker",
  attack: 2,
  defense: 10,
};
const safe: AcClashCard = { ...body, id: "negating-safe", name: "Safe", keywords: ["safeguard"] };
const bounce: AcActionCard = {
  ...white,
  id: "negating-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "negating-negate", effects: [{ type: "negate" }] };
const hit: AcActionCard = {
  ...white,
  id: "negating-hit",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contenderOrClash", controller: "any", chosen: true },
      amount: 3,
      damageType: "non-clash",
    },
  ],
};
function fixture(
  contender = hero,
  resources: readonly AcActionCard[] = [white, red, multi],
  deck = 3,
  defending = false,
) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      white,
      red,
      multi,
      hero,
      contender,
      wrong,
      body,
      attacker,
      safe,
      bounce,
      negate,
      hit,
    ],
    playerOne: {
      contender,
      hand: [buff, hit, hit],
      clash: [attacker],
      resource: resources,
      deck: Array.from({ length: deck }, () => white),
    },
    playerTwo: {
      contender: hero,
      hand: [buff, bounce, negate],
      clash: [{ card: body, ready: false }, safe],
      resource: [white],
      deck: [white, white],
    },
  });
  g.playerOne.attack(g.playerOne.at(attacker, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  if (defending) g.playerOne.passRound();
  return g;
}
function settle(g: Spec) {
  while (
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(
  g: Spec,
  first = g.playerTwo.at(body, "clash"),
  second = g.playerOne.at(attacker, "clash"),
  color: "white" | "red" = "white",
  resource = white,
) {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(buff, "hand").instanceId,
    targetId: first.instanceId,
    targetIds: [second.instanceId],
    resourcePayment: [{ cardId: g.playerOne.at(resource, "resource").instanceId, color }],
  });
  settle(g);
}
it("declares separate prevention and stat targets and draws exactly one", () => {
  const g = fixture();
  const first = g.playerTwo.at(body, "clash");
  const second = g.playerOne.at(attacker, "clash");
  const before = g.playerOne.handCount();
  play(g);
  expect(first.temporaryMods.find((m) => m.damageBarrier)?.damageBarrier?.remaining).toBe(2);
  expect(g.playerOne.atk(second)).toBe(3);
  expect(g.playerOne.dfn(second)).toBe(11);
  expect(g.playerOne.handCount()).toBe(before);
  expect(g.playerTwo.atk(first)).toBe(3);
});
it("allows both declarations to select the same card", () => {
  const g = fixture();
  const card = g.playerTwo.at(body, "clash");
  play(g, card, card);
  expect(g.playerTwo.atk(card)).toBe(4);
  expect(g.playerTwo.dfn(card)).toBe(7);
  expect(card.temporaryMods.some((m) => m.damageBarrier?.remaining === 2)).toBe(true);
});
it("non-white payment grants prevention and draw but no stat bonus", () => {
  const g = fixture();
  play(g, undefined, undefined, "red", red);
  expect(g.playerOne.atk(g.playerOne.at(attacker, "clash"))).toBe(2);
  expect(
    g.playerTwo.at(body, "clash").temporaryMods.some((m) => m.damageBarrier?.remaining === 2),
  ).toBe(true);
});
for (const color of ["white", "red"] as const)
  it(`a dual-color resource uses the actual payment color: ${color}`, () => {
    const g = fixture();
    play(g, undefined, undefined, color, multi);
    expect(g.playerOne.atk(g.playerOne.at(attacker, "clash"))).toBe(color === "white" ? 3 : 2);
  });
it("can protect and boost either player's Contender", () => {
  const g = fixture();
  play(g, g.playerTwo.contender(), g.playerOne.contender());
  expect(g.playerTwo.contender().temporaryMods.some((m) => m.damageBarrier?.remaining === 2)).toBe(
    true,
  );
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(1);
  expect(g.playerOne.dfn(g.playerOne.contender())).toBe(1);
});
it("requires a white caster Contender before payment", () => {
  const g = fixture(wrong);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(buff, "hand").instanceId,
      targetId: g.playerTwo.at(body, "clash").instanceId,
      targetIds: [g.playerOne.contender().instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("requires both target declarations even with non-white payment", () => {
  const g = fixture(hero, [red]);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(buff, "hand").instanceId,
      targetId: g.playerTwo.at(body, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects Safeguard on either opposing declaration", () => {
  for (const index of [0, 1]) {
    const g = fixture();
    const legal = g.playerTwo.at(body, "clash");
    const forbidden = g.playerTwo.at(safe, "clash");
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(buff, "hand").instanceId,
        targetId: (index === 0 ? forbidden : legal).instanceId,
        targetIds: [(index === 1 ? forbidden : legal).instanceId],
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it("rejects failed payment before mutation", () => {
  const g = fixture(hero, []);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(buff, "hand").instanceId,
      targetId: g.playerTwo.at(body, "clash").instanceId,
      targetIds: [g.playerOne.contender().instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
for (const lost of ["first", "second"] as const)
  it(`a lost ${lost} target stops the printed compound instruction`, () => {
    const g = fixture();
    const first = g.playerTwo.at(body, "clash");
    const second = g.playerOne.at(attacker, "clash");
    const count = g.playerOne.handCount();
    g.run({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(buff, "hand").instanceId,
      targetId: first.instanceId,
      targetIds: [second.instanceId],
    });
    g.playerTwo.respond(bounce, lost === "first" ? first : second);
    settle(g);
    expect(g.playerOne.handCount()).toBe(count - 1 + (lost === "second" ? 1 : 0));
    expect(first.temporaryMods.some((m) => m.damageBarrier)).toBe(false);
    expect(g.playerOne.atk(second)).toBe(2);
  });
it("negation prevents all instructions", () => {
  const g = fixture();
  const count = g.playerOne.handCount();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(buff, "hand").instanceId,
    targetId: g.playerTwo.at(body, "clash").instanceId,
    targetIds: [g.playerOne.contender().instanceId],
  });
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.handCount()).toBe(count - 1);
  expect(g.playerTwo.at(body, "clash").temporaryMods).toHaveLength(0);
});
it("prevention survives the current Clash and is consumed by subsequent non-clash damage", () => {
  const g = fixture();
  const card = g.playerTwo.at(body, "clash");
  play(g, card, g.playerOne.contender(), "red", red);
  g.clashToDamage();
  g.playerOne.play(g.playerOne.instances(hit).find((c) => c.zone === "hand")!, card);
  settle(g);
  expect(g.playerTwo.dfn(card)).toBe(5);
  g.playerOne.play(g.playerOne.instances(hit).find((c) => c.zone === "hand")!, card);
  settle(g);
  expect(g.playerTwo.dfn(card)).toBe(2);
});
it("both the unused barrier and bonus expire at end of turn", () => {
  const g = fixture();
  const card = g.playerTwo.at(body, "clash");
  play(g, card, card);
  g.clashToDamage();
  g.playerOne.endTurn();
  settle(g);
  expect(card.temporaryMods.some((m) => m.damageBarrier)).toBe(false);
  expect(g.playerTwo.atk(card)).toBe(3);
  expect(g.playerTwo.dfn(card)).toBe(6);
});
it("resolves both declarations and paid color from a saved Standby", () => {
  const g = fixture();
  const first = g.playerTwo.at(body, "clash");
  const second = g.playerOne.contender();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(buff, "hand").instanceId,
    targetId: first.instanceId,
    targetIds: [second.instanceId],
    resourcePayment: [{ cardId: g.playerOne.at(multi, "resource").instanceId, color: "red" }],
  });
  const resumed = Spec.fromState(structuredClone(g.state));
  settle(resumed);
  expect(
    resumed.state.cards[first.instanceId]?.temporaryMods.some(
      (m) => m.damageBarrier?.remaining === 2,
    ),
  ).toBe(true);
  expect(resumed.playerOne.atk(resumed.playerOne.contender())).toBe(0);
});
it("works in the defender's Clash Buff step", () => {
  const g = fixture(hero, [white], 3, true);
  g.run({
    type: "playCard",
    playerId: "player-two",
    cardId: g.playerTwo.at(buff, "hand").instanceId,
    targetId: g.playerTwo.contender().instanceId,
    targetIds: [g.playerTwo.at(body, "clash").instanceId],
  });
  settle(g);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(4);
  expect(g.playerTwo.contender().temporaryMods.some((m) => m.damageBarrier?.remaining === 2)).toBe(
    true,
  );
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(30);
  expect(
    g.playerTwo.contender().temporaryMods.find((m) => m.damageBarrier)?.damageBarrier?.remaining,
  ).toBe(0);
});
it("attempting the required draw from an empty deck loses", () => {
  const g = fixture(hero, [white], 0);
  play(g);
  expect(g.state.phase.name).toBe("complete");
});

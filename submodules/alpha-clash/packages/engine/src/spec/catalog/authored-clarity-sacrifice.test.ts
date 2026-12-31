import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const sacrifice = getCard("ac-ac5-089");
const white: AcActionCard = {
  id: "sacrifice-white",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...white, id: "sacrifice-red", colors: ["red"] };
const sent: AcClashCard = {
  id: "sacrifice-sent",
  name: "Sent",
  cardType: "clash",
  colors: ["white"],
  cost: { total: 0 },
  attack: 3,
  defense: 20,
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Defeat: Lose one health.",
      trigger: { event: "defeated" },
      effects: [{ type: "loseHealth", controller: "friendly", amount: 1 }],
    },
  ],
};
const protectedCard: AcClashCard = {
  ...sent,
  id: "sacrifice-protected",
  name: "Protected",
  abilities: [],
};
const safe: AcClashCard = { ...protectedCard, id: "sacrifice-safe", keywords: ["safeguard"] };
const hit: AcActionCard = {
  ...white,
  id: "sacrifice-hit",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 4,
      damageType: "non-clash",
    },
  ],
};
const big: AcActionCard = {
  ...hit,
  id: "sacrifice-big",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 8,
      damageType: "non-clash",
    },
  ],
};
const bounce: AcActionCard = {
  ...white,
  id: "sacrifice-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const guard: AcActionCard = {
  ...bounce,
  id: "sacrifice-guard",
  effects: [
    {
      type: "preventSendingToOblivion",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      duration: "endOfTurn",
    },
  ],
};
const suppress: AcActionCard = {
  ...hit,
  id: "sacrifice-suppress",
  effects: [
    {
      type: "suppressAbilities",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const steal: AcActionCard = {
  ...bounce,
  id: "sacrifice-steal",
  effects: [
    {
      type: "takeControl",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "sacrifice-negate", effects: [{ type: "negate" }] };
function fixture(resources: readonly AcActionCard[] = [white, white, white], deck = 3) {
  return Spec.fromFixture({
    turnNumber: 3,
    activePlayer: "player-two",
    definitions: [
      white,
      red,
      sent,
      protectedCard,
      safe,
      hit,
      big,
      bounce,
      guard,
      suppress,
      steal,
      negate,
    ],
    playerOne: {
      clash: [sent, { card: protectedCard, ready: false }, safe],
      hand: [sacrifice],
      resource: resources,
      deck,
    },
    playerTwo: {
      clash: [sent],
      hand: [hit, big, bounce, guard, suppress, steal, negate, white],
      deck: [white, white, white],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && g.state.phase.name !== "complete")
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec, target = protectedCard) {
  g.playerTwo.play(hit, g.playerOne.at(target, "clash"));
  g.run({
    type: "respond",
    playerId: "player-one",
    cardId: g.playerOne.at(sacrifice, "hand").instanceId,
    targetId: g.playerOne.at(sent, "clash").instanceId,
    targetIds: [g.playerOne.at(target, "clash").instanceId],
  });
}
it("matches its face: Quick Counter-Play, total three including one white, with corrected text", () => {
  expect(sacrifice.cardType).toBe("action");
  if (sacrifice.cardType !== "action") throw new Error("Expected Action");
  expect(sacrifice.subtype).toBe("quick");
  expect(sacrifice.counterTags).toEqual(["counter-play"]);
  expect(sacrifice.cost).toEqual({ total: 3, pips: { white: 1 } });
  expect(sacrifice.text).toContain("another target Clash card");
});
it("sends the first friendly Clash without defeating it, protects the second, and draws before the original resolves", () => {
  const g = fixture();
  const health = g.playerOne.health();
  const firstLog = g.state.moveLog.length;
  start(g);
  settle(g);
  expect(g.playerOne.at(sent, "oblivion")).toBeDefined();
  expect(g.playerOne.health()).toBe(health);
  expect(g.playerOne.at(protectedCard, "clash").phaseDamage).toBe(0);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
  expect(g.playerOne.at(sacrifice, "oblivion")).toBeDefined();
  const logs = g.state.moveLog.slice(firstLog);
  const moved = logs.findIndex((e) => e.type === "effect.sendToOblivion");
  const draw = logs.findIndex((e) => e.type === "effect.draw");
  expect(moved).toBeGreaterThanOrEqual(0);
  expect(draw).toBeGreaterThan(moved);
});
it("prevents all later non-clash damage, not a finite amount", () => {
  const g = fixture();
  start(g);
  settle(g);
  g.playerTwo.play(big, g.playerOne.at(protectedCard, "clash"));
  settle(g);
  expect(g.playerOne.at(protectedCard, "clash").phaseDamage).toBe(0);
});
it("does not prevent clash damage", () => {
  const g = fixture();
  start(g);
  settle(g);
  g.playerTwo.attack(g.playerTwo.at(sent, "clash"), g.playerOne.at(protectedCard, "clash"));
  g.clashToDamage();
  expect(
    g.state.moveLog.some((e) => e.type === "effect.damage" && e.message.includes("3 clash damage")),
  ).toBe(true);
});
it("requires both declared targets before payment", () => {
  const g = fixture();
  g.playerTwo.play(hit, g.playerOne.at(protectedCard, "clash"));
  expect(g.playerOne.respondFail(sacrifice, g.playerOne.at(sent, "clash"))).toContain("target");
  expect(g.playerOne.at(sacrifice, "hand")).toBeDefined();
});
it("cannot declare the same Clash for the send and protection", () => {
  const g = fixture();
  g.playerTwo.play(hit, g.playerOne.at(protectedCard, "clash"));
  const id = g.playerOne.at(sent, "clash").instanceId;
  expect(
    g.fail({
      type: "respond",
      playerId: "player-one",
      cardId: g.playerOne.at(sacrifice, "hand").instanceId,
      targetId: id,
      targetIds: [id],
    }),
  ).toContain("distinct");
});
for (const index of [0, 1])
  it(`rejects an enemy Clash at declaration ${index}`, () => {
    const g = fixture();
    g.playerTwo.play(hit, g.playerOne.at(protectedCard, "clash"));
    const own = g.playerOne.at(sent, "clash").instanceId;
    const enemy = g.playerTwo.at(sent, "clash").instanceId;
    expect(
      g.fail({
        type: "respond",
        playerId: "player-one",
        cardId: g.playerOne.at(sacrifice, "hand").instanceId,
        targetId: index === 0 ? enemy : own,
        targetIds: [index === 1 ? enemy : own],
      }),
    ).toContain("legal");
  });
it("rejects a Contender in either declaration", () => {
  const g = fixture();
  g.playerTwo.play(hit, g.playerOne.at(protectedCard, "clash"));
  const own = g.playerOne.at(sent, "clash").instanceId;
  const hero = g.playerOne.contender().instanceId;
  for (const index of [0, 1])
    expect(
      g.fail({
        type: "respond",
        playerId: "player-one",
        cardId: g.playerOne.at(sacrifice, "hand").instanceId,
        targetId: index === 0 ? hero : own,
        targetIds: [index === 1 ? hero : own],
      }),
    ).toContain("legal");
});
it("friendly Safeguard remains a legal protection target", () => {
  const g = fixture();
  g.playerTwo.play(white);
  g.run({
    type: "respond",
    playerId: "player-one",
    cardId: g.playerOne.at(sacrifice, "hand").instanceId,
    targetId: g.playerOne.at(sent, "clash").instanceId,
    targetIds: [g.playerOne.at(safe, "clash").instanceId],
  });
  settle(g);
  expect(g.playerOne.at(sent, "oblivion")).toBeDefined();
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
});
for (const target of [sent, protectedCard])
  it(`if ${target.name} leaves before resolution, the whole paragraph fails`, () => {
    const g = fixture();
    start(g);
    g.playerTwo.respond(bounce, g.playerOne.at(target, "clash"));
    settle(g);
    expect(g.playerOne.at(target, "hand")).toBeDefined();
    expect(g.state.drawnThisTurn["player-one"]).toBe(0);
    if (target === protectedCard) expect(g.playerOne.at(sent, "clash")).toBeDefined();
    else expect(g.playerOne.at(protectedCard, "clash").phaseDamage).toBe(4);
  });
it("failed send under cannot-send protection gives no protection and no draw", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(guard, g.playerOne.at(sent, "clash"));
  settle(g);
  expect(g.playerOne.at(sent, "clash")).toBeDefined();
  expect(g.playerOne.at(protectedCard, "clash").phaseDamage).toBe(4);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("negating the Action prevents sending, protection, and drawing", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.at(sent, "clash")).toBeDefined();
  expect(g.playerOne.at(protectedCard, "clash").phaseDamage).toBe(4);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("a target becoming enemy before resolution makes the paragraph illegal", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(steal, g.playerOne.at(protectedCard, "clash"));
  settle(g);
  expect(g.playerOne.at(sent, "clash")).toBeDefined();
  expect(g.playerTwo.at(protectedCard, "clash").phaseDamage).toBe(4);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("suppression of the protected Clash does not remove the resolved prevention effect", () => {
  const g = fixture();
  start(g);
  settle(g);
  g.playerTwo.play(suppress, g.playerOne.at(protectedCard, "clash"));
  settle(g);
  g.playerTwo.play(big, g.playerOne.at(protectedCard, "clash"));
  settle(g);
  expect(g.playerOne.at(protectedCard, "clash").phaseDamage).toBe(0);
});
it("saved Standby retains both indexed targets", () => {
  const g = fixture();
  start(g);
  const resumed = Spec.fromState(structuredClone(g.state));
  settle(resumed);
  expect(resumed.playerOne.at(sent, "oblivion")).toBeDefined();
  expect(resumed.playerOne.at(protectedCard, "clash").phaseDamage).toBe(0);
  expect(resumed.state.drawnThisTurn["player-one"]).toBe(1);
});
for (const resources of [
  [white, white],
  [red, red, red],
])
  it("failed total or white payment leaves source and sacrifices in place", () => {
    const g = fixture(resources);
    g.playerTwo.play(hit, g.playerOne.at(protectedCard, "clash"));
    expect(
      g.fail({
        type: "respond",
        playerId: "player-one",
        cardId: g.playerOne.at(sacrifice, "hand").instanceId,
        targetId: g.playerOne.at(sent, "clash").instanceId,
        targetIds: [g.playerOne.at(protectedCard, "clash").instanceId],
      }),
    ).toBeTruthy();
    expect(g.playerOne.at(sent, "clash")).toBeDefined();
    expect(g.playerOne.at(sacrifice, "hand")).toBeDefined();
  });
it("mandatory drawing from an empty deck loses", () => {
  const g = fixture([white, white, white], 0);
  start(g);
  settle(g);
  expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-two" });
});
it("prevention expires at the end of the current turn", () => {
  const g = fixture();
  start(g);
  settle(g);
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.play(big, g.playerOne.at(protectedCard, "clash"));
  settle(g);
  expect(g.playerOne.at(protectedCard, "clash").phaseDamage).toBe(8);
});

it("cannot answer the attack window with a Counter-Play Action", () => {
  const g = fixture();
  g.playerTwo.attack(g.playerTwo.at(sent, "clash"), g.playerOne.contender());
  expect(
    g.fail({
      type: "respond",
      playerId: "player-one",
      cardId: g.playerOne.at(sacrifice, "hand").instanceId,
      targetId: g.playerOne.at(sent, "clash").instanceId,
      targetIds: [g.playerOne.at(protectedCard, "clash").instanceId],
    }),
  ).toBeTruthy();
  expect(g.playerOne.at(sacrifice, "hand")).toBeDefined();
  expect(g.playerOne.at(sent, "clash")).toBeDefined();
});

import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const action = getCard("ac-ac5-086");
const white: AcActionCard = {
  id: "pacify-white",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "pacify-body",
  name: "Body",
  cardType: "clash",
  planet: "Evelon",
  colors: ["white"],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
};
const earth: AcClashCard = { ...body, id: "pacify-earth", name: "Earth Body", planet: "eArTh" };
const unknown: AcClashCard = {
  ...body,
  id: "pacify-unknown",
  name: "No Planet",
  planet: undefined,
};
const safe: AcClashCard = { ...body, id: "pacify-safe", name: "Safe", keywords: ["safeguard"] };
const other: AcClashCard = { ...body, id: "pacify-other", name: "Other" };
const forced: AcClashCard = {
  ...other,
  id: "pacify-forced",
  name: "Forced",
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: Body must obstruct if able.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "requireObstruction",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "opponent",
            exactNames: ["Body"],
          },
        },
      ],
    },
  ],
};
const target = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
const bounce: AcActionCard = {
  ...white,
  id: "pacify-bounce",
  effects: [{ type: "returnToHand", target }],
};
const quickBounce: AcActionCard = {
  ...bounce,
  id: "pacify-quick-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const negate: AcActionCard = { ...quickBounce, id: "pacify-negate", effects: [{ type: "negate" }] };
const suppress: AcActionCard = {
  ...white,
  id: "pacify-suppress",
  effects: [{ type: "suppressAbilities", target }],
};
const steal: AcActionCard = {
  ...white,
  id: "pacify-steal",
  effects: [{ type: "takeControl", target }],
};
function fixture(resources = 2) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      white,
      body,
      earth,
      unknown,
      safe,
      other,
      forced,
      bounce,
      quickBounce,
      negate,
      suppress,
      steal,
    ],
    playerOne: {
      hand: [action, bounce, suppress, steal],
      resource: Array.from({ length: resources }, () => white),
      clash: [body, other, forced],
    },
    playerTwo: { hand: [quickBounce, negate], clash: [body, earth, unknown, safe, other] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec, card = g.playerTwo.at(body, "clash")) {
  g.playerOne.play(action, card);
  settle(g);
  return card;
}
function obstructStep(g: Spec) {
  g.playerOne.attack(g.playerOne.at(other, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
}
function opponentTurn(g: Spec) {
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
}
it("prohibits voluntary obstruction without engaging the target", () => {
  const g = fixture();
  const card = play(g);
  expect(card.ready).toBe(true);
  obstructStep(g);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "declareObstructors",
      playerId: "player-two",
      obstructorIds: [card.instanceId],
    }),
  ).toContain("cannot obstruct");
  expect(g.state).toEqual(before);
});
it("prohibits attack declarations during the opposing turn", () => {
  const g = fixture();
  const card = play(g);
  opponentTurn(g);
  const before = structuredClone(g.state);
  expect(g.playerTwo.attackFail(card, g.playerOne.contender())).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a friendly target also cannot attack or obstruct", () => {
  const g = fixture();
  const card = play(g, g.playerOne.at(body, "clash"));
  expect(g.playerOne.attackFail(card, g.playerTwo.contender())).toBeTruthy();
  opponentTurn(g);
  g.playerTwo.attack(g.playerTwo.at(other, "clash"), g.playerOne.contender());
  g.playerOne.passRound();
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "declareObstructors",
      playerId: "player-one",
      obstructorIds: [card.instanceId],
    }),
  ).toContain("cannot obstruct");
  expect(g.state).toEqual(before);
});
it("does not expire after one Obstruct Step", () => {
  const g = fixture();
  const card = play(g);
  obstructStep(g);
  g.playerTwo.passRound();
  g.clashToDamage();
  expect(card.temporaryMods.some((m) => m.preventObstructing)).toBe(true);
  opponentTurn(g);
  expect(g.playerTwo.attackFail(card, g.playerOne.contender())).toBeTruthy();
});
it("expires at the caster's next turn start", () => {
  const g = fixture();
  const card = play(g, g.playerOne.at(body, "clash"));
  opponentTurn(g);
  g.playerTwo.endTurn();
  settle(g);
  g.playerOne.turn("skip");
  expect(card.temporaryMods.some((m) => m.preventAttacking || m.preventObstructing)).toBe(false);
  g.playerOne.attack(card, g.playerTwo.contender());
  expect(g.state.clash?.attackerId).toBe(card.instanceId);
});
it("the caster's turn controls expiry after a control change", () => {
  const g = fixture();
  const card = play(g);
  g.playerOne.play(steal, card);
  settle(g);
  expect(card.controller).toBe("player-one");
  expect(g.playerOne.attackFail(card, g.playerTwo.contender())).toBeTruthy();
  opponentTurn(g);
  expect(card.temporaryMods.some((m) => m.preventObstructing)).toBe(true);
  g.playerTwo.endTurn();
  settle(g);
  expect(card.temporaryMods.some((m) => m.preventObstructing)).toBe(false);
});
it("ability suppression does not remove the continuous bans", () => {
  const g = fixture();
  const card = play(g);
  g.playerOne.play(suppress, card);
  settle(g);
  obstructStep(g);
  expect(
    g.fail({
      type: "declareObstructors",
      playerId: "player-two",
      obstructorIds: [card.instanceId],
    }),
  ).toContain("cannot obstruct");
});
it("cannot target an Earth Clash, regardless of capitalization", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(action, g.playerTwo.at(earth, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a Clash without a printed planet is not Earth", () => {
  const g = fixture();
  const card = play(g, g.playerTwo.at(unknown, "clash"));
  expect(card.temporaryMods.some((m) => m.preventObstructing)).toBe(true);
});
it("respects opposing Safeguard", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(action, g.playerTwo.at(safe, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects Contenders and insufficient resources before mutation", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(action, g.playerTwo.contender())).toBeTruthy();
  expect(g.state).toEqual(before);
  const h = fixture(1);
  const snapshot = structuredClone(h.state);
  expect(h.playerOne.playFail(action, h.playerTwo.at(body, "clash"))).toBeTruthy();
  expect(h.state).toEqual(snapshot);
});
it("leaving play clears both bans on the old object", () => {
  const g = fixture();
  const card = play(g);
  g.playerOne.play(bounce, card);
  settle(g);
  expect(g.zone(card)).toBe("hand");
  expect(card.temporaryMods).toHaveLength(0);
  opponentTurn(g);
  g.playerTwo.play(card);
  settle(g);
  g.playerTwo.attack(card, g.playerOne.contender());
  expect(g.state.clash?.attackerId).toBe(card.instanceId);
});
it("a response that removes the target prevents the bans", () => {
  const g = fixture();
  const card = g.playerTwo.at(body, "clash");
  g.playerOne.play(action, card);
  g.playerTwo.respond(quickBounce, card);
  settle(g);
  expect(g.zone(card)).toBe("hand");
  expect(card.temporaryMods).toHaveLength(0);
});
it("negation prevents both bans", () => {
  const g = fixture();
  const card = g.playerTwo.at(body, "clash");
  g.playerOne.play(action, card);
  g.playerTwo.respond(negate);
  settle(g);
  expect(card.temporaryMods).toHaveLength(0);
});
it("preserves bans and their caster through a saved state", () => {
  const g = fixture();
  const card = play(g);
  const resumed = Spec.fromState(structuredClone(g.state));
  opponentTurn(resumed);
  const saved = resumed.state.cards[card.instanceId]!;
  expect(resumed.playerTwo.attackFail(saved, resumed.playerOne.contender())).toBeTruthy();
  resumed.playerTwo.endTurn();
  settle(resumed);
  expect(saved.temporaryMods.some((m) => m.preventObstructing)).toBe(false);
});

it("cannot be auto-declared to satisfy a required obstruction", () => {
  const g = fixture();
  const card = play(g);
  g.playerOne.attack(g.playerOne.at(forced, "clash"), g.playerTwo.contender());
  expect(g.state.clash?.requiredObstructorIds).toContain(card.instanceId);
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  expect(g.state.clash?.obstructors).toHaveLength(0);
  expect(card.ready).toBe(true);
  expect(g.state.clash?.step).toBe("attackerBuff");
});

import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const shadows = getCard("ac-ac6-038");
const black: AcActionCard = {
  id: "shadow-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const attacker: AcClashCard = {
  id: "shadow-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 3 },
  attack: 3,
  defense: 8,
};
const sacrifice: AcClashCard = { ...attacker, id: "shadow-sac", name: "Sacrifice" };
const other: AcClashCard = { ...attacker, id: "shadow-other", name: "Other" };
const relic: AcAccessoryCard = {
  id: "shadow-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 4 },
};
const chosen = { type: "card", zones: ["clash", "accessory", "standby"], chosen: true } as const;
const bounce: AcActionCard = {
  ...black,
  id: "shadow-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: chosen }],
};
const negate: AcActionCard = { ...bounce, id: "shadow-negate", effects: [{ type: "negate" }] };
const protect: AcActionCard = {
  ...bounce,
  id: "shadow-protect",
  effects: [{ type: "preventSendingToOblivion", target: chosen, duration: "endOfTurn" }],
};
function fixture(cost = 3, sentCost = 3, defender = sacrifice) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      black,
      { ...attacker, cost: { total: cost } },
      { ...defender, cost: { total: sentCost } },
      other,
      relic,
      bounce,
      negate,
      protect,
    ],
    playerOne: { clash: [attacker, other], hand: [bounce, negate, protect], deck: [black, black] },
    playerTwo: {
      hand: [shadows, protect],
      clash: [defender],
      accessory: [relic],
      resource: [black, black, black],
      deck: [black, black],
    },
  });
}
function settle(g: Spec) {
  while (
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete"
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec) {
  g.playerOne.attack(g.playerOne.at(attacker, "clash"), g.playerTwo.contender());
}
function respond(g: Spec) {
  g.playerTwo.respond(shadows, g.playerOne.at(attacker, "clash"));
  settle(g);
}
function choose(g: Spec, label = "Sacrifice") {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing send choice");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error("Missing card " + label);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
}
it("matches the printed Quick Counter-Attack and two-black cost", () => {
  expect(shadows).toMatchObject({
    cardType: "action",
    subtype: "quick",
    cost: { total: 3, pips: { black: 2 } },
    counterTags: ["counter-attack"],
  });
  expect(shadows.text).toContain("If you do");
});
it.each([
  { cost: 2, sent: 3 },
  { cost: 3, sent: 3 },
  { cost: 4, sent: 3 },
])("compares attacker cost $cost against sent cost $sent", ({ cost, sent }) => {
  const g = fixture(cost, sent);
  start(g);
  respond(g);
  expect(g.playerOne.at(attacker, "clash")).toBeDefined();
  choose(g);
  expect(g.playerTwo.at(sacrifice, "oblivion")).toBeDefined();
  expect(g.playerOne.at(attacker, cost <= sent ? "oblivion" : "clash")).toBeDefined();
});
it("chooses the sacrifice during resolution after paying", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(shadows, g.playerOne.at(attacker, "clash"));
  expect(g.playerTwo.at(sacrifice, "clash")).toBeDefined();
  expect(g.playerTwo.at(black, "resource").ready).toBe(false);
  expect(g.state.pendingChoices).toHaveLength(0);
  settle(g);
  choose(g);
});
it("may send an Accessory rather than a Clash", () => {
  const g = fixture();
  start(g);
  respond(g);
  choose(g, "Relic");
  expect(g.playerTwo.at(relic, "oblivion")).toBeDefined();
  expect(g.playerOne.at(attacker, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(sacrifice, "clash")).toBeDefined();
});
it("may send a resource, using its initial cost rather than the resource it produces", () => {
  const g = fixture(1);
  start(g);
  respond(g);
  choose(g, "Black");
  expect(g.playerTwo.at(black, "oblivion")).toBeDefined();
  expect(g.playerOne.at(attacker, "clash")).toBeDefined();
});
it("may send itself while the Action is controlled in Standby", () => {
  const g = fixture();
  start(g);
  respond(g);
  choose(g, "From the Shadows");
  expect(g.playerTwo.at(shadows, "oblivion")).toBeDefined();
  expect(g.playerOne.at(attacker, "oblivion")).toBeDefined();
});
it("the untargeted sacrifice can have Safeguard", () => {
  const safe = { ...sacrifice, keywords: ["safeguard"] as const };
  const g = fixture(3, 3, safe);
  start(g);
  respond(g);
  choose(g);
  expect(g.playerTwo.at(sacrifice, "oblivion")).toBeDefined();
  expect(g.playerOne.at(attacker, "oblivion")).toBeDefined();
});
it("a prohibited sacrifice does not send the attacker", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(shadows, g.playerOne.at(attacker, "clash"));
  g.playerOne.respond(protect, g.playerTwo.at(sacrifice, "clash"));
  settle(g);
  choose(g);
  expect(g.playerOne.at(attacker, "clash")).toBeDefined();
  expect(g.playerTwo.at(sacrifice, "clash")).toBeDefined();
});
it("bounce of the declared attacker prevents the whole paragraph", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(shadows, g.playerOne.at(attacker, "clash"));
  g.playerOne.respond(bounce, g.playerOne.at(attacker, "clash"));
  settle(g);
  expect(g.playerOne.at(attacker, "hand")).toBeDefined();
  expect(g.playerTwo.at(sacrifice, "clash")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("negation prevents the sacrifice and attacker send", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(shadows, g.playerOne.at(attacker, "clash"));
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerOne.at(attacker, "clash")).toBeDefined();
  expect(g.playerTwo.at(sacrifice, "clash")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("rejects a nonattacking Clash before payment", () => {
  const g = fixture();
  start(g);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(shadows, g.playerOne.at(other, "clash"));
  expect(g.state).toEqual(before);
});
it("rejects a Contender target before payment", () => {
  const g = fixture();
  start(g);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(shadows, g.playerOne.contender());
  expect(g.state).toEqual(before);
});
it("cannot be played as a Basic Action", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerTwo.playFail(shadows, g.playerOne.at(attacker, "clash"));
  expect(g.state).toEqual(before);
});
it("saved choice keeps the declared attacker and rejects a wrong actor", () => {
  const g = fixture();
  start(g);
  respond(g);
  const saved = Spec.fromState(structuredClone(g.state));
  const c = saved.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing choice");
  const before = structuredClone(saved.state);
  saved.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: c.id,
    optionId: c.options[0].id,
  });
  expect(saved.state).toEqual(before);
  choose(saved);
  expect(saved.playerOne.at(attacker, "oblivion")).toBeDefined();
});

it("a protected attacker remains after the successful sacrifice", () => {
  const g = fixture();
  start(g);
  g.playerTwo.respond(shadows, g.playerOne.at(attacker, "clash"));
  g.playerOne.respond(protect, g.playerOne.at(attacker, "clash"));
  settle(g);
  choose(g);
  expect(g.playerOne.at(attacker, "clash")).toBeDefined();
  expect(g.playerTwo.at(sacrifice, "oblivion")).toBeDefined();
});
it("does not offer hand, deck, Oblivion, opposing cards, or Contenders for the send", () => {
  const g = fixture();
  start(g);
  respond(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Missing choice");
  expect(c.options).toHaveLength(6);
  expect([...new Set(c.options.map((option) => option.label))].sort()).toEqual([
    "Black",
    "From the Shadows",
    "Relic",
    "Sacrifice",
  ]);
});
it("zero-cost sacrifice can send a zero-cost attacker", () => {
  const g = fixture(0, 0);
  start(g);
  respond(g);
  choose(g);
  expect(g.playerOne.at(attacker, "oblivion")).toBeDefined();
});

it("a copied Action cannot offer its own copy as a physical sacrifice", () => {
  const copy: AcActionCard = {
    ...bounce,
    id: "shadow-copy",
    effects: [
      {
        type: "copyAction",
        target: { type: "card", zones: ["standby"], cardTypes: ["action"], chosen: true },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [black, attacker, other, sacrifice, copy],
    playerOne: { clash: [attacker, other], hand: [copy], deck: [black, black] },
    playerTwo: { clash: [sacrifice], hand: [shadows], resource: [black, black, black] },
  });
  start(g);
  g.playerTwo.respond(shadows, g.playerOne.at(attacker, "clash"));
  g.playerOne.respond(copy, g.playerTwo.at(shadows, "standby"));
  settle(g);
  expect(
    Object.values(g.state.cards).some((card) => card.isActionCopy && card.zone === "standby"),
  ).toBe(true);
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Missing copied choice");
  expect(choice.playerId).toBe("player-one");
  expect(choice.options.map((option) => option.label).sort()).toEqual(["Attacker", "Other"]);
  choose(g, "Other");
  expect(g.playerOne.at(other, "oblivion")).toBeDefined();
  expect(g.playerOne.at(attacker, "oblivion")).toBeDefined();
});

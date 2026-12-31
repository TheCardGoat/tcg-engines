import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const answer = getCard("ac-ac5-085");
const hero: AcContenderCard = {
  id: "field-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["white"],
  health: 30,
  attack: 0,
  defense: 0,
};
const white: AcActionCard = {
  id: "field-white",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const trap: AcAccessoryCard = {
  id: "field-trap",
  name: "Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: ["white"],
  cost: { total: 3 },
  counterTags: ["counter-play"],
  effects: [{ type: "loseHealth", controller: "opponent", amount: 4 }],
};
const cheap: AcAccessoryCard = { ...trap, id: "field-cheap", name: "Cheap", cost: { total: 2 } };
const high: AcAccessoryCard = { ...trap, id: "field-high", name: "High", cost: { total: 5 } };
const discount: AcAccessoryCard = {
  ...trap,
  id: "field-discount",
  name: "Discount",
  selfCostReduction: { amount: 2 },
};
const ambush: AcClashCard = {
  id: "field-ambush",
  name: "Ambush",
  cardType: "clash",
  colors: ["white"],
  cost: { total: 3 },
  attack: 2,
  defense: 5,
  keywords: ["ambush"],
  ambushCost: { default: { total: 0 } },
  counterTags: ["counter-play"],
};
const bounce: AcActionCard = {
  ...white,
  id: "field-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["accessory"], zones: ["accessory"], chosen: true },
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "field-negate", effects: [{ type: "negate" }] };
const targetedNegate: AcActionCard = {
  ...negate,
  id: "field-targeted-negate",
  effects: [
    {
      type: "negate",
      toZone: "sendOblivion",
      target: { type: "card", zones: ["accessory"], activating: true, chosen: true },
    },
  ],
};
const guard: AcActionCard = {
  ...negate,
  id: "field-guard",
  effects: [
    {
      type: "preventSendingToOblivion",
      target: { type: "card", zones: ["accessory"], cardTypes: ["accessory"], chosen: true },
      duration: "endOfTurn",
    },
  ],
};
const chained: AcAccessoryCard = {
  ...trap,
  id: "field-chained",
  name: "Chained",
  counterTags: ["counter-trap"],
  effects: [{ type: "loseHealth", controller: "opponent", amount: 2 }],
};
const ownNegation: AcAccessoryCard = {
  ...chained,
  id: "field-own-negation",
  name: "Own Negation",
  effects: [{ type: "negate" }] as const,
};
function fixture(
  definition: AcAccessoryCard | AcClashCard = trap,
  resources = 1,
  enemyResources = 6,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      white,
      trap,
      cheap,
      high,
      discount,
      ambush,
      bounce,
      negate,
      targetedNegate,
      guard,
      chained,
      ownNegation,
    ],
    playerOne: {
      contender: hero,
      hand: [white, answer],
      resource: Array.from({ length: resources }, () => white),
      accessory: [
        { card: chained, faceDown: true, setOnTurn: 1 },
        { card: ownNegation, faceDown: true, setOnTurn: 1 },
      ],
    },
    playerTwo: {
      contender: hero,
      hand: [bounce, negate, answer, targetedNegate, guard],
      resource: Array.from({ length: enemyResources }, () => white),
      accessory: [
        { card: definition, faceDown: true, setOnTurn: 1 },
        { card: high, faceDown: true, setOnTurn: 1 },
        { card: chained, faceDown: true, setOnTurn: 1 },
      ],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function activate(g: Spec, definition: AcAccessoryCard | AcClashCard = trap) {
  g.playerOne.play(white);
  const card = g.playerTwo.instances(definition).find((c) => c.zone === "accessory")!;
  g.playerTwo.respond(card);
  return card;
}
function cancel(g: Spec, card: ReturnType<typeof activate>) {
  g.playerOne.respond(answer, card);
  settle(g);
}
it("negates a three-cost Trap and sends its physical card to Oblivion", () => {
  const g = fixture();
  const health = g.playerOne.health();
  const card = activate(g);
  cancel(g, card);
  expect(g.playerOne.health()).toBe(health);
  expect(g.zone(card)).toBe("oblivion");
  expect(g.playerOne.at(answer, "oblivion")).toBeDefined();
  expect(g.state.standby).toHaveLength(0);
  const negation = g.state.moveLog.find(
    (entry) => entry.type === "effect.negate" && entry.message.startsWith("Trap's activated"),
  );
  const sending = g.state.moveLog.find(
    (entry) => entry.type === "effect.sendToOblivion" && entry.message.startsWith("Trap is sent"),
  );
  if (!negation || !sending) throw new Error("Expected public negation and send logs");
  expect(negation.public).toBe(true);
  expect(sending.public).toBe(true);
  expect(negation.sequence).toBeLessThan(sending.sequence);
});
it("negates a Trap with cost greater than three", () => {
  const g = fixture(high);
  const card = activate(g, high);
  cancel(g, card);
  expect(g.zone(card)).toBe("oblivion");
});
it("uses the printed initial cost even when activation was discounted", () => {
  const g = fixture(discount, 1, 1);
  const card = activate(g, discount);
  cancel(g, card);
  expect(g.zone(card)).toBe("oblivion");
});
it("targets a pending Ambush card while it functions as a Trap", () => {
  const g = fixture(ambush);
  const card = activate(g, ambush);
  cancel(g, card);
  expect(g.zone(card)).toBe("oblivion");
  expect(g.playerTwo.instances(ambush).some((c) => c.zone === "clash")).toBe(false);
});
it("rejects a two-cost activated Trap before payment", () => {
  const g = fixture(cheap);
  const card = activate(g, cheap);
  const before = structuredClone(g.state);
  expect(g.playerOne.respondFail(answer, card)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects a set Trap that is not being activated", () => {
  const g = fixture();
  activate(g);
  const inactive = g.playerTwo.at(high, "accessory");
  const before = structuredClone(g.state);
  expect(g.playerOne.respondFail(answer, inactive)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("requires an explicit target declaration", () => {
  const g = fixture();
  activate(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.respondFail(answer)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects failed payment before changing Standby", () => {
  const g = fixture(trap, 0);
  const card = activate(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.respondFail(answer, card)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("can select an earlier activated Trap instead of the most recent one", () => {
  const g = fixture(trap, 4);
  const first = activate(g);
  const own = g.playerOne.at(chained, "accessory");
  g.playerOne.respond(own);
  const health = g.playerOne.health();
  g.playerTwo.respond(answer, first);
  settle(g);
  expect(g.zone(first)).toBe("oblivion");
  expect(g.zone(own)).toBe("oblivion");
  expect(g.playerOne.health()).toBe(health);
  expect(g.playerTwo.health()).toBe(28);
});
it("can target its caster's own activated Trap", () => {
  const g = fixture(trap, 4);
  const first = activate(g);
  const own = g.playerOne.at(chained, "accessory");
  g.playerOne.respond(own);
  g.playerTwo.respond(g.playerTwo.at(chained, "accessory"));
  g.playerOne.respond(answer, own);
  settle(g);
  expect(g.zone(own)).toBe("oblivion");
  expect(g.zone(first)).toBe("oblivion");
  expect(g.playerTwo.health()).toBe(30);
});
it("negating Home Field Advantage lets the original Trap resolve", () => {
  const g = fixture();
  const card = activate(g);
  g.playerOne.respond(answer, card);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.health()).toBe(26);
  expect(g.zone(card)).toBe("oblivion");
});
it("a response that removes the declared Trap invalidates the target without canceling its old effects", () => {
  const g = fixture();
  const card = activate(g);
  g.playerOne.respond(answer, card);
  g.playerTwo.respond(bounce, card);
  settle(g);
  expect(g.zone(card)).toBe("hand");
  expect(g.playerOne.health()).toBe(26);
});
it("a Trap activation removed by an intervening negation is no longer a legal target", () => {
  const g = fixture();
  const card = activate(g);
  g.playerOne.respond(answer, card);
  g.playerTwo.respond(targetedNegate, card);
  settle(g);
  expect(g.zone(card)).toBe("oblivion");
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerOne.at(answer, "oblivion")).toBeDefined();
});
it("resolves its saved declared activation target", () => {
  const g = fixture();
  const card = activate(g);
  g.playerOne.respond(answer, card);
  const resumed = Spec.fromState(structuredClone(g.state));
  settle(resumed);
  expect(resumed.zone(resumed.state.cards[card.instanceId]!)).toBe("oblivion");
  expect(resumed.playerOne.health()).toBe(30);
  expect(resumed.state.standby).toHaveLength(0);
});
it("cannot answer a Counter - Play window", () => {
  const g = fixture();
  g.playerOne.play(white);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(answer, g.playerTwo.at(trap, "accessory"))).toContain(
    "can't answer",
  );
  expect(g.state).toEqual(before);
});

it("negates effects even when a response prevents sending the physical Trap", () => {
  const g = fixture();
  const card = activate(g);
  g.playerOne.respond(answer, card);
  g.playerTwo.respond(guard, card);
  settle(g);
  expect(g.playerOne.health()).toBe(30);
  expect(g.zone(card)).toBe("accessory");
  expect(g.state.standby).toHaveLength(0);
  expect(g.playerOne.at(answer, "oblivion")).toBeDefined();
});

import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const eclipse = getCard("ac-ac4-064"),
  iconic = getCard("ac-ac4-160");
function shadow(id: string): AcContenderCard {
  const card = getCard(id);
  if (card.cardType !== "contender") throw new Error("Expected Contender");
  return card;
}
const front: AcContenderCard = {
  ...shadow("ac-ac4-060"),
  id: "eclipse-front",
  startingFaceId: undefined,
  otherFaceId: "eclipse-back",
  abilities: [],
};
const back: AcContenderCard = {
  ...shadow("ac-ac4-002"),
  id: "eclipse-back",
  startingFaceId: undefined,
  otherFaceId: "eclipse-front",
  abilities: [],
};
const resource: AcActionCard = {
  id: "eclipse-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "eclipse-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 5,
  defense: 20,
};
const other: AcClashCard = { ...body, id: "eclipse-other", name: "Other" };
const negate: AcActionCard = {
  ...resource,
  id: "eclipse-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...negate,
  id: "eclipse-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
function fixture(face = front, card = eclipse) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [front, back, face, resource, body, other, negate, bounce],
    playerOne: {
      contender: face,
      hand: [card],
      resource: [resource],
      clash: [body, other],
      deck: [resource, resource],
    },
    playerTwo: { contender: front, hand: [negate, bounce], clash: [body], deck: [resource] },
  });
}
function step(g: Spec) {
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec, card = eclipse, target = g.playerTwo.at(body, "clash")) {
  step(g);
  g.playerOne.play(card, target);
  settle(g);
}
function answer(g: Spec, optionId = "no") {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "option") throw new Error("Missing flip");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
it.each([eclipse, iconic])(
  "$name reduces a Clash by three and draws before optional flip",
  (card) => {
    const g = fixture(front, card);
    play(g, card);
    expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(2);
    expect(g.playerOne.handCount()).toBe(1);
    expect(g.playerOne.contender().definitionId).toBe(front.id);
    answer(g, "yes");
    expect(g.playerOne.contender().definitionId).toBe(back.id);
    expect(g.playerOne.at(card, "oblivion")).toBeDefined();
  },
);
it("can decline the flip without undoing stats or draw", () => {
  const g = fixture();
  play(g);
  answer(g);
  expect(g.playerOne.contender().definitionId).toBe(front.id);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(2);
});
it("can target a friendly Clash", () => {
  const g = fixture();
  play(g, eclipse, g.playerOne.at(other, "clash"));
  answer(g);
  expect(g.playerOne.atk(g.playerOne.at(other, "clash"))).toBe(2);
});
it("can flip from Dark Absence back to Bright Beacon", () => {
  const g = fixture(back);
  play(g);
  answer(g, "yes");
  expect(g.playerOne.contender().definitionId).toBe(front.id);
});
it("reduction expires at Clash end", () => {
  const g = fixture();
  play(g);
  answer(g);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(2);
  g.clashToDamage();
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(5);
});
it.each(["friendly", "opponent"])("cannot target a %s Contender", (side) => {
  const g = fixture();
  step(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(
    eclipse,
    side === "friendly" ? g.playerOne.contender() : g.playerTwo.contender(),
  );
  expect(g.state).toEqual(before);
});
it("requires a declared Clash target", () => {
  const g = fixture();
  step(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(eclipse);
  expect(g.state).toEqual(before);
});
it.each(["Hero", "Clarity, Harbinger of Shadowlight"])(
  "rejects the unrelated Contender %s",
  (name) => {
    const g = fixture({ ...front, id: `eclipse-${name}`, name });
    step(g);
    const before = structuredClone(g.state);
    g.playerOne.playFail(eclipse, g.playerTwo.at(body, "clash"));
    expect(g.state).toEqual(before);
  },
);
it("cannot be played in Primary", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerOne.playFail(eclipse, g.playerTwo.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it("negation prevents the stat effect, draw, and optional flip", () => {
  const g = fixture();
  step(g);
  g.playerOne.play(eclipse, g.playerTwo.at(body, "clash"));
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(5);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.contender().definitionId).toBe(front.id);
});
it("losing the target before resolution prevents all following effects", () => {
  const g = fixture();
  step(g);
  g.playerOne.play(eclipse, g.playerTwo.at(body, "clash"));
  g.playerTwo.respond(bounce, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.contender().definitionId).toBe(front.id);
});
it("saved flip choice preserves the drawn card and remaining effect", () => {
  const g = fixture();
  play(g);
  const copy = Spec.fromState(structuredClone(g.state));
  answer(copy, "yes");
  expect(copy.playerOne.handCount()).toBe(1);
  expect(copy.playerOne.contender().definitionId).toBe(back.id);
  expect(g.playerOne.contender().definitionId).toBe(front.id);
});
it("flip retains Contender identity and health", () => {
  const g = fixture();
  const id = g.playerOne.contender().instanceId,
    health = g.playerOne.health();
  play(g);
  answer(g, "yes");
  expect(g.playerOne.contender().instanceId).toBe(id);
  expect(g.playerOne.health()).toBe(health);
});
it("the defending second player draws and flips their own Contender", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [front, back, resource, body],
    playerOne: { contender: front, clash: [body], deck: [resource] },
    playerTwo: { contender: front, hand: [iconic], resource: [resource], deck: [resource] },
  });
  step(g);
  g.playerOne.pass();
  g.playerTwo.play(iconic, g.playerOne.at(body, "clash"));
  settle(g);
  answer(g, "yes");
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerTwo.contender().definitionId).toBe(back.id);
  expect(g.playerOne.contender().definitionId).toBe(front.id);
});
it("the actual Bright Beacon flips to Dark Absence after the draw", () => {
  const official = shadow("ac-ac4-060");
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, body, other],
    playerOne: {
      contender: official,
      hand: [eclipse],
      resource: [resource],
      clash: [body],
      deck: [resource, resource],
    },
    playerTwo: { clash: [body] },
  });
  play(g);
  const id = g.playerOne.contender().instanceId;
  answer(g, "yes");
  expect(g.playerOne.contender().instanceId).toBe(id);
  expect(g.playerOne.contender().definitionId).toBe("ac-ac4-002");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.health()).toBe(25);
  expect(g.state.moveLog.some((l) => l.type === "contender.flip")).toBe(true);
});
it("requires a white resource before draw or flip", () => {
  const red: AcActionCard = { ...resource, id: "eclipse-red", colors: ["red"] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [front, back, body, resource, red],
    playerOne: {
      contender: front,
      hand: [eclipse],
      resource: [red],
      clash: [body],
      deck: [resource],
    },
    playerTwo: { clash: [body] },
  });
  step(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(eclipse, g.playerTwo.at(body, "clash"));
  expect(g.state).toEqual(before);
});

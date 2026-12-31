import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const ramp = getCard("ac-ac5-113");
const blue: AcActionCard = {
  id: "ramp-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...blue, id: "ramp-red", name: "Red", colors: ["red"] };
const spend: AcActionCard = {
  ...blue,
  id: "ramp-spend",
  name: "Spend",
  cost: { total: 1, pips: { blue: 1 } },
  effects: [],
};
const body: AcClashCard = {
  id: "ramp-body",
  name: "Body",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 0 },
  attack: 2,
  defense: 3,
  abilities: [
    {
      kind: "triggered",
      text: "Draw on Enter",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const rivaled: AcClashCard = {
  ...body,
  id: "ramp-rivaled",
  name: "Rivaled",
  keywords: ["rivaled"],
};
const bound: AcClashCard = { ...body, id: "ramp-bound", name: "Bound", keywords: ["bound"] };
const negate: AcActionCard = {
  ...blue,
  id: "ramp-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const engaged: AcActionCard = {
  ...blue,
  id: "ramp-engaged",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "card", zones: ["hand"], names: ["Body"], controller: "friendly" },
      destination: "resource",
      enterEngaged: true,
    },
  ],
};
function fixture(resources: readonly AcActionCard[] = [blue, blue], onlyRamp = false) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [blue, red, spend, body, rivaled, bound, negate, engaged],
    playerOne: {
      hand: onlyRamp ? [ramp] : [ramp, body, blue, spend, rivaled, bound, engaged],
      resource: [...resources, { card: bound, ready: false }],
      deck: [blue, blue],
    },
    playerTwo: { hand: [negate], deck: [blue, blue] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Expected hand selection");
  const option = choice.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
  settle(g);
}
it("uses the verified printed text and two blue payment", () => {
  expect(ramp.text).toBe("Put a card from your hand into your Resource Zone.");
  if (ramp.cardType !== "action") throw new Error("Expected Action");
  expect(ramp.cost).toEqual({ total: 2, pips: { blue: 2 } });
});
it("puts the chosen hand card into resources ready without firing Enter", () => {
  const g = fixture();
  const card = g.playerOne.at(body, "hand");
  const hand = g.playerOne.handCount();
  g.playerOne.play(ramp);
  settle(g);
  choose(g, "Body");
  expect(card.zone).toBe("resource");
  expect(card.ready).toBe(true);
  expect(card.faceDown).toBe(false);
  expect(g.playerOne.handCount()).toBe(hand - 2);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(ramp, "oblivion")).toBeDefined();
});
it("allows the new ready resource to pay for another action immediately", () => {
  const g = fixture();
  g.playerOne.play(ramp);
  settle(g);
  choose(g, "Blue");
  g.playerOne.play(spend);
  settle(g);
  expect(g.playerOne.at(spend, "oblivion")).toBeDefined();
  expect(g.playerOne.at(blue, "resource").ready).toBe(false);
});
it("resolves with no remaining hand card", () => {
  const g = fixture(undefined, true);
  g.playerOne.play(ramp);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(ramp, "oblivion")).toBeDefined();
});
it("filters Rivaled and a conflicting Bound resource from the selection", () => {
  const g = fixture();
  g.playerOne.play(ramp);
  settle(g);
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Expected modal");
  expect(choice.options.map((o) => o.label)).not.toContain("Rivaled");
  expect(choice.options.map((o) => o.label)).not.toContain("Bound");
  choose(g, "Body");
  expect(g.playerOne.at(rivaled, "hand")).toBeDefined();
  expect(g.playerOne.at(bound, "hand")).toBeDefined();
});
it("does not ask for a target at declaration", () => {
  const g = fixture();
  g.playerOne.play(ramp);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.responseWindow).toBeDefined();
  settle(g);
  choose(g, "Body");
});
it("negation prevents the hand selection and resource entry", () => {
  const g = fixture();
  g.playerOne.play(ramp);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.at(body, "hand")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(ramp, "oblivion")).toBeDefined();
});
it("resumes a saved Standby before choosing a hand card", () => {
  const g = fixture();
  g.playerOne.play(ramp);
  const loaded = Spec.fromState(structuredClone(g.state));
  settle(loaded);
  choose(loaded, "Body");
  expect(loaded.playerOne.at(body, "resource").ready).toBe(true);
});
it("resumes the saved hand selection", () => {
  const g = fixture();
  g.playerOne.play(ramp);
  settle(g);
  const loaded = Spec.fromState(structuredClone(g.state));
  choose(loaded, "Body");
  expect(loaded.playerOne.at(body, "resource").ready).toBe(true);
});
it("keeps explicit engaged Resource Zone entries engaged", () => {
  const g = fixture();
  g.playerOne.play(engaged);
  settle(g);
  expect(g.playerOne.at(body, "resource").ready).toBe(false);
});
it("rejects insufficient total resources", () => {
  const g = fixture([]);
  expect(g.playerOne.playFail(ramp)).toBeTruthy();
});
it("rejects insufficient blue resources", () => {
  const g = fixture([red, red]);
  expect(g.playerOne.playFail(ramp)).toBeTruthy();
});

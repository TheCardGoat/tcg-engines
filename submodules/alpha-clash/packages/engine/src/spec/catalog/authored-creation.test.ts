import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcCardDefinition,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const creation = getCard("ac-ac4-112");
const blue: AcActionCard = {
  id: "creation-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const a = { ...blue, id: "creation-a", name: "A" };
const b = { ...blue, id: "creation-b", name: "B" };
const c = { ...blue, id: "creation-c", name: "C" };
const first = { ...blue, id: "creation-first", name: "First" };
const next = { ...blue, id: "creation-next", name: "Next" };
const tail = { ...blue, id: "creation-tail", name: "Tail" };
const genesis: AcContenderCard = {
  id: "creation-genesis",
  name: "Genesis, Emissary of Chaos",
  cardType: "contender",
  colors: ["blue"],
  health: 30,
  attack: 1,
  defense: 0,
};
const other = { ...genesis, id: "creation-other", name: "Other" };
const bound: AcClashCard = {
  id: "creation-bound",
  name: "Bound",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 0 },
  attack: 1,
  defense: 1,
  keywords: ["bound"],
};
const enter: AcClashCard = {
  ...bound,
  id: "creation-enter",
  name: "Enter",
  keywords: [],
  abilities: [
    {
      kind: "triggered",
      text: "Enter: gain health",
      trigger: { event: "enterPlay" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
    },
  ],
};
const negate: AcActionCard = {
  ...blue,
  id: "creation-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function fixture(
  portalOpen = false,
  deck: readonly AcCardDefinition[] = [first, next, next, next, tail],
  resources: readonly AcCardDefinition[] = [a, b, c],
  hero = other,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen,
    definitions: [
      blue,
      a,
      b,
      c,
      first,
      next,
      tail,
      bound,
      enter,
      negate,
      genesis,
      other,
      ...resources,
      ...deck,
    ],
    playerOne: { contender: hero, health: 20, hand: [creation], resource: resources, deck },
    playerTwo: { contender: other, hand: [negate] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec) {
  g.playerOne.play(creation);
  settle(g);
}
function select(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Missing modal selection");
  const option = choice.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing option ${label}`);
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
  settle(g);
}
it("puts the top card into resources engaged with the Portal closed", () => {
  const g = fixture();
  play(g);
  expect(g.playerOne.at(first, "resource").ready).toBe(false);
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
    next.id,
    next.id,
    next.id,
    tail.id,
  ]);
  expect(g.state.pendingChoices).toEqual([]);
});
it.each([0, 1, 2, 3])("exchanges %s chosen resources with the Portal open", (count) => {
  const g = fixture(true);
  play(g);
  for (const resource of [a, b, c].slice(0, count)) select(g, resource.name);
  if (count < 3) select(g, "Done");
  expect(g.playerOne.instances(next).filter((card) => card.zone === "resource")).toHaveLength(
    count,
  );
  expect(
    g.playerOne
      .instances(next)
      .filter((card) => card.zone === "resource")
      .every((card) => !card.ready),
  ).toBe(true);
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
    ...Array.from({ length: 3 - count }, () => next.id),
    tail.id,
    ...[a, b, c].slice(0, count).map((card) => card.id),
  ]);
  expect(g.playerOne.at(first, "resource").ready).toBe(false);
});
it("can exchange the resource inserted by the first instruction", () => {
  const g = fixture(true);
  play(g);
  select(g, "First");
  select(g, "Done");
  expect(g.playerOne.at(next, "resource").ready).toBe(false);
  expect(g.state.deckOrder["player-one"].at(-1)).toBe(g.playerOne.at(first, "deck").instanceId);
});
it("the fourth resource cannot be selected after choosing three", () => {
  const g = fixture(true);
  play(g);
  select(g, "A");
  select(g, "B");
  select(g, "C");
  expect(g.state.pendingChoices).toEqual([]);
  expect(g.playerOne.at(first, "resource").ready).toBe(false);
});
it("does not draw or fire the inserted Clash's Enter ability", () => {
  const g = fixture(false, [enter, tail]);
  play(g);
  expect(g.playerOne.at(enter, "resource").ready).toBe(false);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.clashEnteredThisTurn["player-one"]).toBe(0);
});
it("an empty deck does not cause a draw loss", () => {
  const g = fixture(false, []);
  play(g);
  expect(g.state.phase.name).not.toBe("complete");
  expect(g.playerOne.instances(creation).filter((card) => card.zone === "oblivion")).toHaveLength(
    1,
  );
});
it("recycles bottomed resources when the first instruction empties the deck", () => {
  const g = fixture(true, [first]);
  play(g);
  select(g, "C");
  select(g, "A");
  select(g, "B");
  expect(g.state.deckOrder["player-one"]).toEqual([]);
  for (const card of [a, b, c, first]) expect(g.playerOne.at(card, "resource").ready).toBe(false);
});
it("sends a hidden Bound duplicate to Oblivion rather than leaving it in the deck", () => {
  const g = fixture(false, [bound, tail], [bound, a, b]);
  play(g);
  expect(g.playerOne.instances(bound).filter((card) => card.zone === "resource")).toHaveLength(1);
  expect(g.playerOne.instances(bound).filter((card) => card.zone === "oblivion")).toHaveLength(1);
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
    tail.id,
  ]);
});
it("sends duplicate Bound cards from the replacement instruction to Oblivion", () => {
  const g = fixture(true, [first, bound, bound, tail]);
  play(g);
  select(g, "A");
  select(g, "B");
  select(g, "Done");
  expect(g.playerOne.instances(bound).filter((card) => card.zone === "resource")).toHaveLength(1);
  expect(g.playerOne.instances(bound).filter((card) => card.zone === "oblivion")).toHaveLength(1);
  expect(g.playerOne.at(bound, "resource").ready).toBe(false);
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
    tail.id,
    a.id,
    b.id,
  ]);
});
it("the Genesis discount reduces total cost and a blue pip", () => {
  const red = { ...blue, id: "creation-red", colors: ["red"] as const };
  const g = fixture(false, [first], [a, red], genesis);
  play(g);
  expect(g.playerOne.at(first, "resource").ready).toBe(false);
});
it("does not grant the Genesis discount to another Contender", () => {
  const g = fixture(false, [first], [a, b]);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(creation)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("the discounted cost still requires a blue resource", () => {
  const red = { ...blue, id: "creation-all-red", colors: ["red"] as const };
  const g = fixture(false, [first], [red, red], genesis);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(creation)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("negation prevents both resource instructions", () => {
  const g = fixture(true);
  const before = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(creation);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toEqual(before);
  expect(g.state.pendingChoices).toEqual([]);
});
it("retains a partial resource selection in a saved state", () => {
  const g = fixture(true);
  play(g);
  select(g, "A");
  const copy = Spec.fromState(structuredClone(g.state));
  select(copy, "B");
  select(copy, "Done");
  expect(copy.playerOne.instances(next).filter((card) => card.zone === "resource")).toHaveLength(2);
  expect(g.playerOne.instances(next).filter((card) => card.zone === "resource")).toHaveLength(0);
});

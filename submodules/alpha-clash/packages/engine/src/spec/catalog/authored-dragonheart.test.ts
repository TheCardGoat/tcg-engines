import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcCardDefinition,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { projectState } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const dragon = getCard("ac-ac4-037"),
  iconic = getCard("ac-ac4-159");
const hero: AcContenderCard = {
  id: "dragon-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["green"],
  affiliation: "alpha",
  health: 30,
  attack: 1,
  defense: 0,
};
const resource: AcActionCard = {
  id: "dragon-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const pick: AcActionCard = { ...resource, id: "dragon-pick", name: "Pick" };
const other: AcActionCard = { ...resource, id: "dragon-other", name: "Other" };
const tail: AcActionCard = { ...resource, id: "dragon-tail", name: "Tail" };
const clash: AcClashCard = {
  id: "dragon-clash",
  name: "Clash",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
};
const negate: AcActionCard = {
  ...resource,
  id: "dragon-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function fixture(
  deck: readonly AcCardDefinition[] = [pick, clash, other, tail],
  contender = hero,
  card = dragon,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, contender, resource, pick, other, tail, clash, negate, ...deck],
    playerOne: { contender, hand: [card], resource: [resource], clash: [clash], deck },
    playerTwo: { contender: hero, hand: [negate], deck: [resource] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function buffStep(g: Spec) {
  g.playerOne.attack(clash, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
}
function play(g: Spec, card = dragon) {
  buffStep(g);
  g.playerOne.play(card, g.playerOne.contender());
  settle(g);
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing modal");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
}
function order(g: Spec) {
  return g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId);
}
it.each([dragon, iconic])("$name grants +2/+2 and reveals only the chosen non-Clash", (card) => {
  const g = fixture(undefined, hero, card);
  const logStart = g.state.moveLog.length;
  play(g, card);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(3);
  expect(g.playerOne.dfn(g.playerOne.contender())).toBe(2);
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing pick");
  expect(c.options.map((o) => o.label)).toEqual(["Pick", "Other", "Take no card"]);
  choose(g, "Other");
  choose(g, "Clash: bottom of deck");
  choose(g, "Pick: bottom of deck");
  settle(g);
  expect(g.playerOne.at(other, "hand")).toBeDefined();
  expect(order(g)).toEqual([tail.id, clash.id, pick.id]);
  expect(
    g.state.moveLog
      .slice(logStart)
      .filter((l) => l.type === "effect.reveal")
      .map((l) => l.message),
  ).toEqual(["Other is revealed."]);
  expect(g.playerOne.at(card, "oblivion")).toBeDefined();
});
it("may decline even when a non-Clash card exists", () => {
  const g = fixture();
  play(g);
  choose(g, "Take no card");
  for (const n of ["Other", "Clash", "Pick"]) choose(g, `${n}: bottom of deck`);
  settle(g);
  expect(g.playerOne.handCount()).toBe(0);
  expect(order(g)).toEqual([tail.id, other.id, clash.id, pick.id]);
  expect(g.state.moveLog.filter((l) => l.type === "effect.reveal")).toHaveLength(0);
});
it("a single eligible non-Clash is offered beside two Clash cards", () => {
  const b = { ...clash, id: "dragon-b", name: "B" };
  const g = fixture([clash, b, tail]);
  play(g);
  choose(g, "Tail");
  choose(g, "B: bottom of deck");
  choose(g, "Clash: bottom of deck");
  settle(g);
  expect(order(g)).toEqual([b.id, clash.id]);
});
it.each([0, 1, 2])("resolves a deck of %s cards", (size) => {
  const g = fixture([pick, other].slice(0, size));
  play(g);
  if (size) {
    choose(g, "Pick");
    if (size === 2) choose(g, "Other: bottom of deck");
  }
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(size ? 1 : 0);
  expect(order(g)).toEqual(size === 2 ? [other.id] : []);
});
it("orders three Clash cards without a pick", () => {
  const b = { ...clash, id: "dragon-b", name: "B" },
    c = { ...clash, id: "dragon-c", name: "C" };
  const g = fixture([clash, b, c, tail]);
  play(g);
  for (const n of ["C", "B", "Clash"]) choose(g, `${n}: bottom of deck`);
  settle(g);
  expect(order(g)).toEqual([tail.id, c.id, b.id, clash.id]);
});
it.each([
  { ...hero, id: "dragon-wrong-color", colors: ["red"] as const },
  { ...hero, id: "dragon-wrong-symbol", affiliation: "harbinger" as const },
  { ...hero, id: "dragon-no-symbol", affiliation: undefined },
])("rejects $id before payment", (h) => {
  const g = fixture(undefined, h);
  buffStep(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(dragon, g.playerOne.contender());
  expect(g.state).toEqual(before);
});
it("accepts a multicolor green Alpha", () => {
  const g = fixture([], { ...hero, colors: ["red", "green"] });
  play(g);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(3);
});
it.each(["opponent", "clash", "missing"])("rejects a %s target before payment", (kind) => {
  const g = fixture();
  buffStep(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(
    dragon,
    kind === "opponent"
      ? g.playerTwo.contender()
      : kind === "clash"
        ? g.playerOne.at(clash, "clash")
        : undefined,
  );
  expect(g.state).toEqual(before);
});
it("cannot be played during Primary", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerOne.playFail(dragon, g.playerOne.contender());
  expect(g.state).toEqual(before);
});
it("a negated buff grants no stats or deck choice", () => {
  const g = fixture();
  buffStep(g);
  g.playerOne.play(dragon, g.playerOne.contender());
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(1);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(order(g)).toEqual([pick.id, clash.id, other.id, tail.id]);
});
it("saved pick and order retain the examined window", () => {
  const g = fixture();
  play(g);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, "Pick");
  choose(copy, "Other: bottom of deck");
  const restored = Spec.fromState(structuredClone(copy.state));
  choose(restored, "Clash: bottom of deck");
  settle(restored);
  expect(order(restored)).toEqual([tail.id, other.id, clash.id]);
  expect(g.state.pendingChoices).toHaveLength(1);
});
it("private choices expose no deck names to opponent or spectator", () => {
  const g = fixture();
  play(g);
  expect(projectState(g.state, "player-one").pendingChoices).toHaveLength(1);
  expect(projectState(g.state, "player-two").pendingChoices).toHaveLength(0);
  expect(projectState(g.state, "spectator").pendingChoices).toHaveLength(0);
  choose(g, "Pick");
  expect(projectState(g.state, "player-two").pendingChoices).toHaveLength(0);
});
it("buff persists after the clash and expires at end of turn", () => {
  const g = fixture([]);
  play(g);
  g.clashToDamage();
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(3);
  expect(g.playerOne.dfn(g.playerOne.contender())).toBe(2);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(1);
  expect(g.playerOne.dfn(g.playerOne.contender())).toBe(0);
});
it("requires a green resource before any card is examined", () => {
  const red: AcActionCard = { ...resource, id: "dragon-red", colors: ["red"] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, clash, red, pick],
    playerOne: { contender: hero, hand: [dragon], clash: [clash], resource: [red], deck: [pick] },
  });
  buffStep(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(dragon, g.playerOne.contender());
  expect(g.state).toEqual(before);
});
it("the defending second player searches their own deck and buffs their Contender", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, clash, resource, pick, other],
    playerOne: { contender: hero, clash: [clash], deck: [other] },
    playerTwo: { contender: hero, hand: [iconic], resource: [resource], deck: [pick] },
  });
  buffStep(g);
  g.playerOne.pass();
  g.playerTwo.play(iconic, g.playerTwo.contender());
  settle(g);
  expect(projectState(g.state, "player-one").pendingChoices).toHaveLength(0);
  choose(g, "Pick");
  settle(g);
  expect(g.playerTwo.at(pick, "hand")).toBeDefined();
  expect(g.playerTwo.atk(g.playerTwo.contender())).toBe(3);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(1);
  expect(order(g)).toEqual([other.id]);
});

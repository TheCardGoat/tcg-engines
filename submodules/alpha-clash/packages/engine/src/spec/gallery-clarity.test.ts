import { expect, it } from "vite-plus/test";
import { getCard, action, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { projectState, type ProjectionViewer } from "../projection.ts";
import { effectiveKeywords } from "../state.ts";
import {
  gallery,
  red,
  green,
  blue,
  white,
  black,
  resolve,
  select,
  roundTrip,
  triggers,
} from "./nexus-helpers.ts";

const peek = gallery("ac5-070"),
  vision = gallery("ac5-071"),
  omen = gallery("ac5-072"),
  conquest = gallery("ac5-075"),
  helper = gallery("ac5-077"),
  arm = gallery("ac5-078"),
  cao = gallery("ac5-068"),
  expensive = gallery("ac5-067"),
  haven = gallery("ac5-101"),
  alert = gallery("ac5-102");
const vest = getCard("ac-ac3-023");
const weapon = accessory({
  id: "plain",
  name: "Sword",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: { black: 3 },
  abilities: [],
});
const draw = action({
  id: "draw",
  name: "Draw",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [{ type: "draw", controller: "opponent", amount: 1 }],
});
const slay = action({
  ...draw,
  id: "slay",
  name: "Slay",
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const definitions = [...stagedCardData, draw, slay, weapon];
function seen(g: Spec, id: string) {
  return (["player-one", "player-two", "spectator"] as ProjectionViewer[]).map(
    (view) =>
      projectState(g.state, view).cards.find((c) => c.instanceId === id)?.definitionId ?? null,
  );
}
it("AC5-070 keeps an opponent's top card private even from the owner while looking and does not leave it exposed", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [peek], resource: [white] },
    playerTwo: { deck: [red, blue, green] },
  });
  const [first, second] = g.state.deckOrder["player-two"];
  const hidden = [null, null, null];
  expect(seen(g, first)).toEqual(hidden);
  g.playerOne.play(peek);
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  resolve(g, "player-two");
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  const choice = g.state.pendingChoices[0];
  expect(seen(g, first)).toEqual([red.id, null, null]);
  expect(seen(g, second)).toEqual(hidden);
  g.run({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: choice.id,
    deckOrder: { top: [first], bottom: [] },
  });
  triggers(g);
  expect(seen(g, first)).toEqual(hidden);
});
it("AC5-071 exposes the opposing top to both seats and the spectator only while active", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [vision, draw, slay],
      resource: [white, white, black, red],
      deck: [green, white],
    },
    playerTwo: { deck: [blue, red, black] },
  });
  const [first, next, last] = g.state.deckOrder["player-two"],
    mine = g.state.deckOrder["player-one"][0];
  const hidden = [null, null, null];
  expect(seen(g, first)).toEqual(hidden);
  g.playerOne.play(vision);
  triggers(g);
  g = roundTrip(g);
  expect(seen(g, first)).toEqual([blue.id, blue.id, blue.id]);
  expect(seen(g, next)).toEqual(hidden);
  expect(seen(g, mine)).toEqual(hidden);
  g.playerOne.play(draw);
  triggers(g);
  expect(seen(g, first)).toEqual([null, blue.id, null]);
  expect(seen(g, next)).toEqual([red.id, red.id, red.id]);
  expect(seen(g, last)).toEqual(hidden);
  g.playerOne.play(slay, vision);
  triggers(g);
  expect(seen(g, next)).toEqual(hidden);
});
it.each([false, true])(
  "AC5-071 only prevents obstruction with matching card types (%s)",
  (same) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [vision], deck: [red, green] },
      playerTwo: { clash: [cao], deck: [same ? blue : vest, black] },
    });
    g.playerOne.attack(vision, g.playerTwo.contender());
    triggers(g);
    expect(
      g.state.moveLog.some((e) => e.type === "effect.reveal" && e.message.includes(red.name)),
    ).toBe(true);
    if (same) expect(g.playerTwo.obstructFail([cao])).toMatch(/obstruct/);
    else g.playerTwo.obstruct([cao]);
  },
);
it.each(["Clash", "Action"])(
  "AC5-072 names %s before revealing, then draws the examined card",
  (name) => {
    const g = Spec.fromFixture({
      definitions,
      playerTwo: { clash: [omen], deck: [red, green, white] },
    });
    const id = g.playerTwo.at(omen, "clash").instanceId;
    g.playerOne.endTurn();
    triggers(g);
    expect(g.state.moveLog.some((e) => e.type === "effect.reveal")).toBe(false);
    select(g, name);
    triggers(g);
    expect(
      g.state.moveLog.some((e) => e.type === "effect.reveal" && e.message.includes(red.name)),
    ).toBe(true);
    expect(g.playerTwo.hand(red)).toBeDefined();
    expect(effectiveKeywords(g.state, id).includes("safeguard")).toBe(name === "Clash");
    g.playerTwo.pass();
    g.playerTwo.endTurn();
    triggers(g);
    expect(effectiveKeywords(g.state, id)).not.toContain("safeguard");
  },
);
it.each([false, true])("AC5-075 readies once only while open (%s)", (portalOpen) => {
  const g = Spec.fromFixture({
    definitions,
    portalOpen,
    playerOne: { clash: [{ card: conquest, ready: false }] },
  });
  if (portalOpen) {
    g.playerOne.activate(conquest, 0);
    triggers(g);
  }
  expect(g.playerOne.ready(conquest)).toBe(portalOpen);
  expect(g.playerOne.activateFail(conquest, 0)).toBeTruthy();
});
it("AC5-077 retrieves a Cao Ling with initial cost at most four", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [helper], hand: [slay], oblivion: [expensive, red, cao] },
  });
  g.playerOne.play(slay, helper);
  triggers(g);
  expect(g.playerOne.zone(expensive)).toBe("oblivion");
  expect(g.playerOne.zone(cao)).toBe("hand");
});
it("AC5-078 bypasses the price but requires a friendly Rogue, and gives armed Cao Ling one attack", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [arm],
      resource: [white, white, green, blue, black],
      clash: [red, cao],
      accessory: [weapon],
    },
  });
  g.playerOne.play(arm);
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "target") throw Error("Expected Rogue target");
  expect(c.candidates).not.toContain(g.playerOne.at(red, "clash").instanceId);
  const host = g.playerOne.at(cao, "clash").instanceId;
  resolve(g, host);
  triggers(g);
  select(g, weapon.name);
  triggers(g);
  expect(g.playerOne.at(weapon, "clash").attachedTo).toBe(host);
  expect(g.playerOne.atk(cao)).toBe(2);
});
it("AC5-101 excludes all three resources used in the actual payment, including generic costs", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [haven], resource: [{ card: white, ready: false }, blue, red, black] },
  });
  g.playerOne.play(haven);
  g = roundTrip(g);
  triggers(g);
  const modal = g.state.pendingChoices[0];
  if (modal?.kind !== "modal") throw Error("Expected resource choice");
  const labels = modal.options.map((o) => o.label);
  for (const paid of [red, blue, black]) expect(labels).not.toContain(paid.name);
  select(g, white.name);
  triggers(g);
  expect(g.playerOne.ready(white)).toBe(true);
  for (const paid of [red, blue, black]) expect(g.playerOne.ready(paid)).toBe(false);
});
it("AC5-102 returns to hand during Counter - Attack before readying one resource", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [red] },
    playerTwo: {
      clash: [alert],
      resource: [
        { card: white, ready: false },
        { card: blue, ready: false },
      ],
    },
  });
  g.playerOne.attack(red, g.playerTwo.contender());
  g.playerTwo.activate(alert, 0);
  triggers(g);
  expect(g.playerTwo.hand(alert)).toBeDefined();
  select(g, white.name);
  triggers(g);
  expect(g.playerTwo.ready(white)).toBe(true);
  expect(g.playerTwo.ready(blue)).toBe(false);
});

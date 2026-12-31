import { expect, it } from "vite-plus/test";
import { action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import {
  gallery,
  staged,
  roundTrip,
  resolve,
  triggers,
  red,
  black,
  blue,
  white,
  green,
  spent,
} from "./nexus-helpers.ts";
const paul = gallery("ac5-128"),
  practice = gallery("ac5-040"),
  brave = gallery("ac5-076"),
  trying = gallery("ac5-046"),
  morph = gallery("ac7-058"),
  herald = gallery("ac6-049"),
  legion = gallery("ac6-058"),
  hunker = gallery("ac2-023"),
  genesis = gallery("ac5-103"),
  stand = gallery("ac5-069"),
  aid = gallery("ac5-129");
const exhaust = action({
  id: "exhaust",
  name: "Exhaust one",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "exhaust",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const definitions = [...stagedCardData, exhaust];
it.each([
  ["ac5-020", black, 4, 3, 5],
  ["ac5-069", white, 3, 3, 3],
  ["ac5-074", white, 5, 4, 6],
  ["ac5-096", blue, 4, 4, 5],
  ["ac5-129", red, 2, 1, 3],
  ["ac5-135", red, 3, 4, 2],
  ["ac6-057", green, 2, 2, 2],
  ["ac6-113", blue, 3, 1, 5],
] as const)(
  "%s has no printed effect and enters with its published stats",
  (code, color, total, atk, def) => {
    const card = gallery(code);
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [card], resource: Array.from({ length: total }, () => color) },
    });
    const a = g.playerOne;
    a.play(card);
    triggers(g);
    expect(a.zone(card)).toBe("clash");
    expect(a.atk(card)).toBe(atk);
    expect(a.dfn(card)).toBe(def);
    expect(spent(g)).toHaveLength(total);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it("AC5-128 draws on both sides and AC5-103 from hand does not draw", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [paul, genesis], resource: [blue, blue, red] },
  });
  g.playerOne.play(genesis);
  triggers(g);
  expect(g.playerOne.handCount()).toBe(1);
  g.playerOne.play(paul);
  triggers(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.handCount()).toBe(1);
});
it.each([false, true])(
  "AC5-040 loses three only while obstructed, AC5-076 removes only Exhaust (%s)",
  (obstruct) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [practice], hand: [exhaust] },
      playerTwo: { clash: [brave, stand, { card: aid, ready: false }] },
    });
    g.playerOne.play(exhaust, stand);
    triggers(g);
    expect(g.playerTwo.at(stand, "clash").exhausted).toBe(true);
    g.playerOne.attack(practice, g.playerTwo.contender());
    g.playerTwo.passRound();
    expect(g.playerOne.atk(practice)).toBe(3);
    g.playerTwo.obstruct(obstruct ? [brave] : []);
    if (obstruct) {
      const p = g.state.pendingChoices[0];
      if (p?.kind !== "target") throw Error("Expected an Exhaust target");
      expect(p.candidates).toEqual([g.playerTwo.at(stand, "clash").instanceId]);
      g = roundTrip(g);
      triggers(g);
    }
    expect(g.playerOne.atk(practice)).toBe(obstruct ? 0 : 3);
    expect(g.playerTwo.at(stand, "clash").exhausted).toBe(!obstruct);
    expect(g.playerTwo.ready(stand)).toBe(false);
    g.clashToDamage();
    triggers(g);
    expect(g.playerOne.atk(practice)).toBe(3);
    expect(g.playerTwo.zone(brave)).toBe("clash");
  },
);
it("AC5-046 targets a friendly or opposing Clash and expires fully", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [trying], resource: [green, green, green, green, green] },
    playerTwo: { clash: [stand] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  a.play(trying);
  b.passRound();
  resolve(g, b.at(stand, "clash").instanceId);
  triggers(g);
  expect([b.atk(stand), b.dfn(stand)]).toEqual([6, 6]);
  a.endTurn();
  triggers(g);
  b.pass();
  expect([b.atk(stand), b.dfn(stand)]).toEqual([3, 3]);
});
it("AC6-049 on Defeat loses health and draws, AC6-058 updates the Undisputed threshold", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [stand, legion, herald] },
    playerTwo: { clash: [{ card: stand, ready: false }] },
  });
  const a = g.playerOne,
    life = a.health(),
    id = a.at(legion, "clash").instanceId;
  expect(effectiveKeywords(g.state, id)).toContain("undisputed");
  a.attack(herald, g.playerTwo.at(stand, "clash"));
  g.clashToDamage();
  triggers(g);
  expect(a.zone(herald)).toBe("oblivion");
  expect(a.health()).toBe(life - 1);
  expect(a.handCount()).toBe(1);
  expect(effectiveKeywords(g.state, id)).not.toContain("undisputed");
});
it("AC7-058 must target a Synthoria Clash before engaging and the buff ends with the turn", () => {
  const g = Spec.fromFixture({ definitions, playerOne: { clash: [morph, stand, legion] } });
  const a = g.playerOne;
  expect(a.activateFail(morph, 0, stand)).toMatch(/target/);
  expect(a.ready(morph)).toBe(true);
  a.activate(morph, 0, legion);
  triggers(g);
  expect(a.ready(morph)).toBe(false);
  expect(a.atk(legion)).toBe(3);
  a.endTurn();
  triggers(g);
  g.playerTwo.pass();
  expect(a.atk(legion)).toBe(2);
});
it.each([0, 1, 3])(
  "AC2-023 Counter - Play defends only friendly Clash cards for X=%i",
  (xValue) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [aid], hand: [genesis], resource: [blue, blue] },
      playerTwo: { clash: [stand, herald], hand: [hunker], resource: [black, black, black] },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.play(genesis);
    g.run({ type: "respond", playerId: "player-two", cardId: b.hand(hunker).instanceId, xValue });
    triggers(g);
    expect(b.dfn(stand)).toBe(3 + xValue);
    expect(b.dfn(herald)).toBe(2 + xValue);
    expect(a.dfn(aid)).toBe(3);
    expect(b.zone(hunker)).toBe("oblivion");
    a.endTurn();
    triggers(g);
    b.pass();
    expect(b.dfn(stand)).toBe(3);
  },
);
it.each([
  ["ac7-195", 1, [red, red, blue]],
  ["ac7-196", 72, [green, green, red, red]],
  ["ac7-199", 72, [green, white, white]],
] as const)("%s keeps Bound and the matching role can decline the draw", (id, role, resource) => {
  for (const accept of [true, false, undefined]) {
    const card = gallery(id);
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender: staged(accept === undefined ? 108 : role), hand: [card], resource },
    });
    const a = g.playerOne;
    a.play(card);
    triggers(g);
    expect(effectiveKeywords(g.state, a.at(card, "clash").instanceId)).toContain("bound");
    if (accept !== undefined) resolve(g, accept ? "yes" : "no");
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(a.handCount()).toBe(accept ? 1 : 0);
  }
});

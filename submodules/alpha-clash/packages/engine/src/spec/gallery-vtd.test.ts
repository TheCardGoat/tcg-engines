import { it, expect } from "vite-plus/test";
import { getCard, clashCard, accessory, clashground } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
import {
  gallery,
  red,
  green,
  blue,
  black,
  triggers,
  roundTrip,
  resolve,
  select,
  spent,
} from "./nexus-helpers.ts";
const jump = gallery("vtd1-002"),
  loyal = gallery("vtd2-001"),
  gravity = gallery("st4-008"),
  war = getCard("ac-ac2-098");
const rogue = clashCard({
  id: "rogue",
  name: "Rogue",
  affiliation: "rogue",
  attack: 2,
  defense: 6,
  colors: [],
  cost: { total: 0 },
});
const foe = clashCard({ ...rogue, id: "foe", name: "Foe", affiliation: "alpha-hunter", attack: 5 });
const ground = clashground({ id: "site", name: "Site", colors: [], cost: { total: 3 } });
const blade = accessory({
  id: "blade",
  name: "Blade",
  subtype: "contender-weapon",
  attachCost: { black: 1 },
  colors: [],
  cost: { total: 2 },
  abilities: [],
});
const definitions = [...stagedCardData, rogue, foe, ground, blade];
it.each(["attach", "decline", "poor", "wrong host"])(
  "VTD1-002 recovers the declared cheap Weapon and draws only if it attaches (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: mode === "wrong host" ? loyal : war,
        clash: [rogue],
        hand: [jump],
        oblivion: [gravity, blade],
        resource: mode === "poor" ? [black, red] : [black, red, red],
        deck: [green, blue],
      },
    });
    g.playerOne.attack(rogue, g.playerTwo.contender());
    g.playerTwo.passRound();
    g.playerTwo.passRound();
    const a = g.playerOne;
    expect(g.state.clash?.step).toBe("attackerBuff");
    expect(a.playFail(jump, rogue)).toBeTruthy();
    expect(a.playFail(jump, rogue, undefined, [a.at(blade, "oblivion")])).toBeTruthy();
    expect(spent(g)).toHaveLength(0);
    a.play(jump, rogue, undefined, [a.at(gravity, "oblivion")]);
    triggers(g);
    g = roundTrip(g);
    const p = g.playerOne;
    expect(p.atk(rogue)).toBe(3);
    expect(p.dfn(rogue)).toBe(7);
    expect(p.zone(gravity)).toBe("accessory");
    expect(p.zone(blade)).toBe("oblivion");
    if (mode === "decline" || mode === "attach") {
      select(g, mode === "decline" ? "Do not attach" : gravity.name);
      triggers(g);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(p.at(gravity, "accessory").attachedTo).toBe(
      mode === "attach" ? p.contender().instanceId : undefined,
    );
    expect(spent(g)).toHaveLength(mode === "attach" ? 3 : 1);
    expect(p.handCount()).toBe(mode === "attach" ? 1 : 0);
    g.clashToDamage();
    triggers(g);
    expect(p.atk(rogue)).toBe(2);
    expect(p.dfn(rogue)).toBe(6);
  },
);
it.each(["ground", "other", "keep"])(
  "VTD2-001 can obstruct and prevent the discarded Clashground's cost (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [foe] },
      playerTwo: {
        contender: loyal,
        health: 30,
        clash: [{ card: rogue, ready: false }],
        deck: [mode === "other" ? blue : ground, red],
      },
    });
    g.playerOne.attack(foe, rogue);
    triggers(g);
    g.playerTwo.obstruct([g.playerTwo.contender()]);
    triggers(g);
    g = roundTrip(g);
    const b = g.playerTwo;
    expect(b.handCount()).toBe(1);
    resolve(g, mode === "keep" ? "no" : "yes");
    triggers(g);
    expect(b.handCount()).toBe(mode === "keep" ? 1 : 0);
    g.clashToDamage();
    triggers(g);
    expect(b.health()).toBe(mode === "ground" ? 28 : 25);
  },
);
it.each(["above", "attacked", "wait"])(
  "VTD2-001 grants stats for this turn and Daunting until the first legal attack or next turn (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: loyal,
        health: mode === "above" ? 21 : 20,
        hand: [ground],
        resource: [blue, green, black],
        clash: [rogue],
        deck: [green, red],
      },
      playerTwo: { clash: [foe], deck: [green, blue] },
    });
    g.playerOne.play(ground);
    triggers(g);
    g = roundTrip(g);
    const a = g.playerOne,
      b = g.playerTwo;
    const daunting = () =>
      effectiveKeywords(g.state, a.at(rogue, "clash").instanceId).includes("daunting");
    expect(a.atk(rogue)).toBe(mode === "above" ? 2 : 5);
    expect(a.dfn(rogue)).toBe(mode === "above" ? 6 : 9);
    expect(daunting()).toBe(mode !== "above");
    a.endTurn();
    triggers(g);
    b.pass();
    triggers(g);
    expect(a.atk(rogue)).toBe(2);
    expect(a.dfn(rogue)).toBe(6);
    expect(daunting()).toBe(mode !== "above");
    if (mode === "attacked") {
      expect(b.attackFail(foe, a.contender())).toMatch(/daunting/i);
      expect(daunting()).toBe(true);
      b.attack(foe, rogue);
      triggers(g);
      expect(daunting()).toBe(false);
    } else {
      b.endTurn();
      triggers(g);
      expect(daunting()).toBe(false);
    }
  },
);

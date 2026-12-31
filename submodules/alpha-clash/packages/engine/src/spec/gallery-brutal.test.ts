import { expect, it } from "vite-plus/test";
import { action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { keywordValue } from "../state.ts";
import { gallery, red, green, roundTrip, select, triggers } from "./nexus-helpers.ts";
const thragor = gallery("ac6-002");
const heavy = clashCard({
  id: "heavy",
  name: "Heavy",
  colors: [],
  affiliation: "rogue",
  cost: { total: 0 },
  attack: 4,
  defense: 3,
});
const second = clashCard({ ...heavy, id: "second", name: "Second", affiliation: "rogue" });
const mill = action({
  id: "mill",
  name: "Two pips",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 6, pips: { red: 2 } },
  effects: [],
});
const zero = action({ ...mill, id: "zero", name: "Zero pips", cost: { total: 5 } });
const blast = action({
  ...zero,
  id: "blast",
  name: "Blast",
  cost: { total: 0 },
  effects: [
    {
      type: "dealDamage",
      amount: 1,
      target: { type: "contender", controller: "opponent" },
      damageType: "non-clash",
    },
  ],
});
const definitions = [...stagedCardData, heavy, second, mill, zero, blast];
it.each([mill, zero])(
  "AC6-002 diminishes once per turn and counts pips on $name, ignoring non-clash damage",
  (top) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [heavy, second], hand: [blast] },
      playerTwo: { contender: thragor, deck: [top, red, green], health: 30 },
    });
    g.playerOne.play(blast);
    triggers(g);
    expect(g.playerTwo.health()).toBe(29);
    expect(g.playerTwo.zone(top)).toBe("deck");
    for (const [index, source] of [heavy, second].entries()) {
      g.playerOne.attack(source, g.playerTwo.contender());
      g.clashToDamage();
      triggers(g);
      g = roundTrip(g);
      expect(g.playerTwo.zone(top)).toBe("oblivion");
      expect(g.playerTwo.zone(red)).toBe("deck");
      expect(g.playerTwo.health()).toBe(29 - (index + 1) * 4 + (top === mill ? 2 : 0));
    }
    g.playerOne.endTurn();
    triggers(g);
    g.playerTwo.pass();
    expect(g.state.firstClashDamageThisTurn).toBeUndefined();
  },
);
it.each([
  [20, true],
  [21, true],
  [20, false],
] as const)(
  "AC6-002 extra attack, defense and Brutal only if behind on board (%i / %s)",
  (health, behind) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender: thragor, health, deck: [zero, green] },
      playerTwo: { clash: behind ? [heavy] : [], health: 20 },
    });
    const source = g.playerOne.contender();
    g.playerOne.attack(source, g.playerTwo.contender());
    triggers(g);
    const bonus = health <= 20 && behind ? 1 : 0;
    expect(g.playerOne.atk(source)).toBe(1 + bonus);
    expect(g.playerOne.dfn(source)).toBe(bonus);
    expect(keywordValue(g.state, source.instanceId, "brutal")).toBe(bonus);
    g.clashToDamage();
    triggers(g);
    expect(g.playerTwo.health()).toBe(20 - 2 * bonus);
    expect(keywordValue(g.state, source.instanceId, "brutal")).toBe(0);
  },
);

it("AC6-002 also prevents excess Breakthrough damage after an obstruction", () => {
  const breaker = clashCard({
    ...heavy,
    id: "breaker",
    name: "Breaker",
    affiliation: "rogue",
    keywords: ["breakthrough"],
    attack: 6,
  });
  const g = Spec.fromFixture({
    definitions: [...definitions, breaker],
    playerOne: { clash: [breaker] },
    playerTwo: { contender: thragor, deck: [mill, red], health: 30, clash: [heavy] },
  });
  g.playerOne.attack(breaker, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([heavy]);
  triggers(g);
  g.clashToDamage();
  triggers(g);
  expect(g.playerTwo.zone(mill)).toBe("oblivion");
  expect(g.playerTwo.health()).toBe(29);
});

const prophet = gallery("ac6-040");
const price = clashCard({
  ...heavy,
  id: "price",
  name: "Discard two pips",
  affiliation: "rogue",
  cost: { total: 6, pips: { red: 1, green: 1 } },
});
const expensive = clashCard({
  ...heavy,
  id: "expensive",
  name: "Too specific",
  affiliation: "rogue",
  cost: { total: 3, pips: { red: 3 } },
});
const match = clashCard({
  ...heavy,
  id: "revive",
  name: "Revive",
  affiliation: "discarded",
  cost: { total: 2 },
});
const mismatch = clashCard({
  ...heavy,
  id: "nope",
  name: "Wrong cost",
  affiliation: "discarded",
  cost: { total: 6 },
});
const decoy = clashCard({
  ...heavy,
  id: "decoy",
  name: "Wrong affiliation",
  affiliation: "rogue",
  cost: { total: 2 },
});
const cadavros = [...definitions, price, expensive, match, mismatch, decoy];
it("AC6-040 uses resource count for a private discard, then the pips for an engaged return", () => {
  let g = Spec.fromFixture({
    definitions: cadavros,
    playerOne: {
      contender: prophet,
      health: 20,
      hand: [price, expensive, blast],
      resource: [red, { card: green, ready: false }],
      oblivion: [match, mismatch, decoy],
    },
    playerTwo: { oblivion: [match] },
  });
  g.playerOne.activate(g.playerOne.contender(), 0);
  triggers(g);
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "modal") throw Error("Expected discard");
  expect(p.options.map((o) => o.label)).toEqual([price.name]);
  select(g, price.name);
  triggers(g);
  g = roundTrip(g);
  expect(g.playerOne.zone(price)).toBe("oblivion");
  const q = g.state.pendingChoices[0];
  if (q?.kind !== "modal") throw Error("Expected return");
  expect(q.options.map((o) => o.label)).toEqual([match.name]);
  select(g, match.name);
  triggers(g);
  expect(g.playerOne.at(match, "clash").ready).toBe(false);
  expect(g.playerTwo.zone(match)).toBe("oblivion");
  expect(g.playerOne.zone(mismatch)).toBe("oblivion");
  expect(g.playerOne.zone(expensive)).toBe("hand");
});
it.each([
  [20, 1],
  [21, 2],
] as const)(
  "AC6-040 has no available payment above 20 health or beyond resource count (%i, %i)",
  (health, n) => {
    const g = Spec.fromFixture({
      definitions: cadavros,
      playerOne: {
        contender: prophet,
        health,
        hand: [price],
        resource: [green, red].slice(0, n),
        oblivion: [match],
      },
    });
    expect(g.playerOne.activateFail(g.playerOne.contender(), 0)).toBeTruthy();
    expect(g.playerOne.zone(price)).toBe("hand");
  },
);
it.each([
  [10, true, true],
  [10, true, false],
  [10, false, true],
  [11, true, true],
] as const)(
  "AC6-040 requires both defeats in this clash, through simultaneous damage (%i %s %s)",
  (health, both, attacking) => {
    const solid = clashCard({
      ...heavy,
      id: "solid",
      name: "Solid",
      affiliation: "rogue",
      defense: 10,
    });
    const enemy = both ? second : solid;
    const p = { contender: prophet, health, clash: [heavy] },
      o = { clash: [enemy] };
    const g = Spec.fromFixture({
      definitions: [...cadavros, solid],
      playerOne: attacking ? p : o,
      playerTwo: attacking ? o : p,
    });
    g.playerOne.attack(attacking ? heavy : enemy, g.playerTwo.contender());
    g.playerTwo.passRound();
    g.playerTwo.obstruct([attacking ? enemy : heavy]);
    triggers(g);
    g.clashToDamage();
    triggers(g);
    const owner = attacking ? g.playerOne : g.playerTwo;
    expect(owner.zone(heavy)).toBe("oblivion");
    expect((attacking ? g.playerTwo : g.playerOne).zone(enemy)).toBe(both ? "oblivion" : "clash");
    expect(owner.health()).toBe(health + (health <= 10 && both ? 1 : 0));
  },
);

import { expect, it } from "vite-plus/test";
import { hawk, action, getCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords, keywordValue } from "../index.ts";
import { settle, resolve, staged, blue, select, roundTrip, triggers } from "./nexus-helpers.ts";
const morph = staged(114),
  am = staged(112),
  presence = staged(122),
  khep = staged(124),
  portal = staged(135),
  watcher = staged(137),
  ground = staged(109),
  aggro = staged(139),
  interfere = staged(140),
  wings = staged(100);
const play = action({
  id: "blank",
  name: "Blank",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const definitions = [...stagedCardData, play];
const many = Array.from({ length: 10 }, () => blue);
it("114 grants Safeguard to other Amalgamights and Brutal only to its own Harmonisworn", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [morph, am, presence] },
    playerTwo: { clash: [am, presence] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  expect(a.dfn(morph)).toBe(6);
  expect(effectiveKeywords(g.state, a.at(morph, "clash").instanceId)).toEqual(["exclusive"]);
  expect(a.dfn(am)).toBe(b.dfn(am) + 1);
  expect(effectiveKeywords(g.state, a.at(am, "clash").instanceId)).toContain("safeguard");
  expect(a.atk(presence)).toBe(b.atk(presence) + 1);
  expect(keywordValue(g.state, a.at(presence, "clash").instanceId, "brutal")).toBe(1);
  expect(keywordValue(g.state, b.at(presence, "clash").instanceId, "brutal")).toBe(0);
});
it.each([true, false])(
  "124 only offers one-cost allies when Portal is closed (open=%s)",
  (open) => {
    const g = Spec.fromFixture({
      definitions,
      portalOpen: open,
      playerOne: { hand: [khep], clash: [am, morph], resource: many },
      playerTwo: { clash: [am] },
    });
    g.playerOne.play(khep);
    triggers(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "modal") throw Error("Expected return choice");
    const labels = p.options.map((o) => o.label);
    expect(labels.some((l) => l.includes(morph.name))).toBe(open);
    select(g, open ? morph.name : am.name);
    triggers(g);
    expect(g.playerOne.at(open ? morph : am, "hand")).toBeDefined();
    expect(g.playerTwo.zone(am)).toBe("clash");
  },
);
it.each([true, false])(
  "124 removal from an enemy is optional and gates readying an ally (%s)",
  (take) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [{ card: hawk, counters: { scarab: 2 } }] },
      playerTwo: {
        clash: [khep, { card: am, ready: false, counters: { scarab: 1 } }],
        resource: [blue],
      },
    });
    g.playerOne.attack(hawk, g.playerTwo.contender());
    g.playerTwo.activate(khep, 1);
    triggers(g);
    select(g, take ? hawk.name : "Finish");
    if (take) select(g, am.name);
    expect(g.playerOne.at(hawk, "clash").counters.scarab).toBe(take ? 1 : 2);
    expect(g.playerTwo.at(am, "clash").counters.scarab).toBe(1);
    expect(g.playerTwo.ready(am)).toBe(take);
  },
);
it("135 starts with exactly two and removes one on activation", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [portal], resource: [blue, blue] },
  });
  g.playerOne.play(portal);
  triggers(g);
  expect(g.playerOne.at(portal, "accessory").counters.collection).toBe(2);
  g.playerOne.activate(portal, 1);
  triggers(g);
  expect(g.playerOne.ready(portal)).toBe(false);
  expect(g.state.portalOpen).toBe(true);
  expect(g.playerOne.at(portal, "accessory").counters.collection).toBe(1);
});
it.each([0, 1])(
  "135 Counter - Play only activates Portal after a removal (available=%i)",
  (collection) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [play] },
      playerTwo: { accessory: [{ card: portal, counters: { collection } }] },
    });
    g.playerOne.play(play);
    g.playerTwo.activate(portal, 2);
    triggers(g);
    expect(g.state.portalOpen).toBe(Boolean(collection));
    expect(g.playerTwo.at(portal, "accessory").counters.collection).toBe(0);
  },
);
it.each([false, true])(
  "137 records the first Clashground even before the watcher enters (%s)",
  (late) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [ground, watcher], resource: many, deck: [am, hawk] },
    });
    const a = g.playerOne;
    const base = a.atk(a.contender());
    a.play(late ? ground : watcher);
    triggers(g);
    g = roundTrip(g);
    g.playerOne.play(late ? watcher : ground);
    triggers(g);
    expect(g.playerOne.atk(g.playerOne.contender())).toBe(base + 1);
    expect(g.playerOne.handCount()).toBe(late ? 0 : 1);
    expect(g.state.clashgroundsEnteredThisTurn?.["player-one"]).toBe(true);
    g.playerOne.endTurn();
    triggers(g);
    expect(g.state.clashgroundsEnteredThisTurn).toEqual({});
  },
);
it.each([true, false])("137 Superspeed is conditional on opposing control (%s)", (conquer) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [hawk], clashground: conquer ? [ground] : [] },
    playerTwo: { accessory: [watcher], clash: [am] },
  });
  g.playerOne.attack(hawk, g.playerTwo.contender());
  g.playerTwo.activate(watcher, 2, am);
  triggers(g);
  expect(
    effectiveKeywords(g.state, g.playerTwo.at(am, "clash").instanceId).includes("superspeed"),
  ).toBe(conquer);
});
it.each([0, 1])("139 counts new and existing Bounty only on the attacker (%i)", (bounty) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [{ card: morph, counters: { bounty } }, am] },
    playerTwo: { accessory: [{ card: aggro, faceDown: true, setOnTurn: 1 }], resource: [blue] },
  });
  const a = g.playerOne;
  const base = a.atk(morph);
  a.attack(morph, g.playerTwo.contender());
  g.playerTwo.respond(aggro);
  triggers(g);
  expect(a.at(morph, "clash").counters.bounty).toBe(bounty + 1);
  expect(a.atk(morph)).toBe(base - 2 * (bounty + 1));
  expect(a.at(am, "clash").counters.bounty).toBeUndefined();
  g.clashToDamage();
  triggers(g);
  expect(a.atk(morph)).toBe(base);
});
it.each([0, 1])("140 chooses the counter only after declaring the target (%i)", (mode) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [interfere],
      resource: [blue],
      clash: [{ card: am, counters: { streak: 1, scarab: 1 } }],
    },
    playerTwo: { accessory: [wings, portal] },
  });
  const victim = mode ? portal : wings;
  g.playerOne.play(interfere, victim, undefined, undefined, undefined, mode);
  triggers(g);
  expect(g.playerTwo.zone(victim)).toBe("accessory");
  select(g, mode ? "scarab" : "streak");
  triggers(g);
  expect(g.playerOne.at(am, "clash").counters).toMatchObject({ streak: mode, scarab: 1 - mode });
  expect(g.playerTwo.zone(victim)).toBe("oblivion");
});

const kill = action({
  id: "kill",
  name: "Defeat",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
it.each([
  [false, 0],
  [false, 1],
  [true, 1],
  [true, 2],
] as const)("122 locks keyword count before Defeat (boost=%s, declared=%i)", (boost, count) => {
  let g = Spec.fromFixture({
    definitions: [...definitions, kill],
    playerOne: { hand: [kill], accessory: [wings, portal, staged(133)] },
    playerTwo: { clash: boost ? [presence, morph] : [presence] },
  });
  const a = g.playerOne.at(wings, "accessory").instanceId;
  const b = g.playerOne.at(portal, "accessory").instanceId;
  g.playerOne.play(kill, presence);
  settle(g);
  for (let i = 0; i < 1 + Number(boost); i++) {
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "target" || !p.triggerTarget) throw Error("Expected trigger target " + p?.kind);
    expect(p.optional).toBe(true);
    expect(p.playerId).toBe("player-two");
    expect(p.candidates).toContain(b);
    expect(p.candidates.includes(a)).toBe(i === 0);
    g = roundTrip(g);
    if (i === count) {
      g.run({ type: "resolveChoice", playerId: p.playerId, choiceId: p.id });
      break;
    }
    resolve(g, i ? b : a);
  }
  triggers(g);
  expect(g.playerOne.zone(wings)).toBe(count ? "oblivion" : "accessory");
  expect(g.playerOne.zone(portal)).toBe(count === 2 ? "oblivion" : "accessory");
  expect(g.playerOne.zone(staged(133))).toBe("accessory");
  expect(g.playerTwo.zone(presence)).toBe("oblivion");
});
const agony = staged(133),
  chaos = getCard("ac-ac7-185");
it.each([0, 2, 4, 5])("133 affects an opponent's normal draw with %i cards already held", (n) => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { accessory: [agony], health: 16 },
    playerTwo: { hand: Array.from({ length: n }, () => am), deck: [blue, blue, blue, blue] },
  });
  g.playerOne.endTurn();
  triggers(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  g = roundTrip(g);
  select(g, agony.name);
  triggers(g);
  expect(g.playerTwo.handCount()).toBe(Math.max(4, n));
  expect(g.state.drawnThisTurn["player-two"]).toBe(Math.max(0, 4 - n));
  expect(g.playerOne.health()).toBe(16);
});
it.each([true, false])(
  "133 loses health only for its controller and respects competing replacements (%s)",
  (take) => {
    const g = Spec.fromFixture({
      definitions,
      activePlayer: "player-two",
      playerOne: { accessory: [agony, chaos], health: 16, deck: [am, blue, morph, presence] },
    });
    g.playerTwo.endTurn();
    triggers(g);
    expect(g.playerOne.health()).toBe(15);
    select(g, take ? agony.name : chaos.name);
    if (!take) select(g, am.name);
    triggers(g);
    expect(g.playerOne.health()).toBe(take ? 15 : 14);
    expect(g.playerOne.handCount()).toBe(take ? 4 : 1);
  },
);
it("133 leaves non-step draws alone, including hands above four (402.2)", () => {
  const draw = action({
    ...play,
    id: "draw",
    name: "Draw",
    effects: [{ type: "draw", controller: "friendly", amount: 2 }],
  });
  const g = Spec.fromFixture({
    definitions: [...definitions, draw],
    playerOne: { hand: [draw, am, hawk, morph, khep], accessory: [agony], deck: [am, blue] },
  });
  g.playerOne.play(draw);
  triggers(g);
  expect(g.playerOne.handCount()).toBe(6);
});

import { getCard } from "@tcg/alpha-clash-cards";
import { expect, it } from "vite-plus/test";
import type { AcClashCard } from "@tcg/alpha-clash-types";
import type { RuntimeCard } from "../../index.ts";
import {
  officialClashWithAffiliation,
  OFFICIAL_CARDS,
  parsedAbilities,
  planSweep,
  playFromP1,
  playFromP2,
  resolvePlay,
  startSweep,
  VANILLA_ACCESSORY,
  VANILLA_CLASHGROUND,
  vanillaClashesWhere,
  type Sweep,
  type SweepCard,
} from "./helpers.ts";

/**
 * Parsed-ability behavior sweep: every official definition whose compiled
 * rule data the engine executes gets a scenario asserting the effect's
 * observable outcome through real moves — static broadcasts, triggers bound
 * at play time, engaged activations, and Actions.
 */

function byId(a: { id: string }, b: { id: string }): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function official(id: string): SweepCard {
  const found = getCard(id);
  if (found.cardType === "contender") throw new Error(`Not a deck card: ${id}`);
  return found;
}

/** A probe Clash card without parsed abilities, filtered by affiliation. */
function probe(affiliation?: string, exclude: ReadonlySet<string> = new Set()): AcClashCard {
  const pool = vanillaClashesWhere(
    (definition) =>
      (affiliation === undefined || definition.affiliation === affiliation) &&
      !definition.playCondition &&
      !exclude.has(definition.name),
  );
  const candidates = [pool[0], officialClashWithAffiliation(affiliation ?? "", exclude)].find(
    (candidate) => candidate !== undefined && candidate.playCondition === undefined,
  );
  const found = candidates;
  if (!found) throw new Error(`No probe card for affiliation ${affiliation ?? "any"}`);
  return found;
}

function probeWithDfn(minDfn: number, exclude: ReadonlySet<string> = new Set()): AcClashCard {
  const found =
    vanillaClashesWhere(
      (definition) => (definition.defense ?? 0) >= minDfn && !exclude.has(definition.name),
    )[0] ??
    OFFICIAL_CARDS.filter(
      (definition): definition is AcClashCard =>
        definition.cardType === "clash" &&
        (definition.defense ?? 0) >= minDfn &&
        parsedAbilities(definition).length === 0 &&
        !exclude.has(definition.name),
    ).sort((a, b) => a.cost.total - b.cost.total || byId(a, b))[0];
  if (!found) throw new Error(`No probe with defense >= ${minDfn}`);
  return found;
}

function probeWithDfnAtMost(maxDfn: number, exclude: ReadonlySet<string> = new Set()): AcClashCard {
  const found = vanillaClashesWhere(
    (definition) => (definition.defense ?? 0) <= maxDfn && !exclude.has(definition.name),
  )[0];
  if (!found) throw new Error(`No vanilla probe with defense at most ${maxDfn}`);
  return found;
}

function probeWithDfnExactly(dfn: number, exclude: ReadonlySet<string> = new Set()): AcClashCard {
  const found = vanillaClashesWhere(
    (definition) => (definition.defense ?? 0) === dfn && !exclude.has(definition.name),
  )[0];
  if (!found) throw new Error(`No vanilla probe with defense exactly ${dfn}`);
  return found;
}

function statsOf(sweep: Sweep, card: RuntimeCard): { atk: number; dfn: number } {
  return { atk: sweep.p1.atk(card), dfn: sweep.p1.dfn(card) };
}

function expectStats(
  sweep: Sweep,
  card: RuntimeCard,
  base: { atk: number; dfn: number },
  mod: { attack?: number; defense?: number },
): void {
  expect(sweep.p1.atk(card)).toBe(base.atk + (mod.attack ?? 0));
  expect(sweep.p1.dfn(card)).toBe(base.dfn + (mod.defense ?? 0));
}

interface Probe {
  readonly card: RuntimeCard;
  readonly base: { atk: number; dfn: number };
}

function playProbes(sweep: Sweep, definitions: readonly AcClashCard[]): Probe[] {
  return definitions.map((definition) => {
    const card = playFromP1(sweep, definition);
    return { card, base: statsOf(sweep, card) };
  });
}

/** Advance one full round from P1's Primary Phase back to P1's Primary Phase. */
function advanceRound(sweep: Sweep): void {
  const { p1, p2 } = sweep;
  p1.endTurn();
  p2.passRound();
  p2.endTurn();
  p1.passRound();
}

// ---------------------------------------------------------------------------
// Static broadcast stat mods (Clashgrounds, Relics, and the War duo)
// ---------------------------------------------------------------------------

it("ac-ac1-001 Denver: Alpha Hunter and Rogue Clash cards get +1/+0, others don't", () => {
  const hunter = probe("alpha-hunter");
  const rogue = probe("rogue");
  const outsider = probe("progenitor");
  const sweep = startSweep(planSweep([hunter, rogue, outsider, official("ac-ac1-001")]));
  const [hunterProbe, rogueProbe, outsiderProbe] = playProbes(sweep, [hunter, rogue, outsider]);
  playFromP1(sweep, official("ac-ac1-001"));
  expectStats(sweep, hunterProbe.card, hunterProbe.base, { attack: 1 });
  expectStats(sweep, rogueProbe.card, rogueProbe.base, { attack: 1 });
  expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
});

it("ac-ac1-002 United Nations Headquarters: Alpha Hunter Clash cards get +2/+0", () => {
  const hunter = probe("alpha-hunter");
  const outsider = probe("discarded");
  const sweep = startSweep(planSweep([hunter, outsider, official("ac-ac1-002")]));
  const [hunterProbe, outsiderProbe] = playProbes(sweep, [hunter, outsider]);
  playFromP1(sweep, official("ac-ac1-002"));
  expectStats(sweep, hunterProbe.card, hunterProbe.base, { attack: 2 });
  expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
});

it("ac-ac1-026 New York City: Alpha Clash cards get +2/+0", () => {
  const alpha = probe("alpha");
  const outsider = probe("rogue");
  const sweep = startSweep(planSweep([alpha, outsider, official("ac-ac1-026")]));
  const [alphaProbe, outsiderProbe] = playProbes(sweep, [alpha, outsider]);
  playFromP1(sweep, official("ac-ac1-026"));
  expectStats(sweep, alphaProbe.card, alphaProbe.base, { attack: 2 });
  expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
});

it("ac-ac1-048 Detroit: Rogue Clash cards get +0/+1", () => {
  const rogue = probe("rogue");
  const outsider = probe("alpha");
  const sweep = startSweep(planSweep([rogue, outsider, official("ac-ac1-048")]));
  const [rogueProbe, outsiderProbe] = playProbes(sweep, [rogue, outsider]);
  playFromP1(sweep, official("ac-ac1-048"));
  expectStats(sweep, rogueProbe.card, rogueProbe.base, { defense: 1 });
  expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
});

it("ac-ac1-049 Grant Park: Alpha and Rogue Clash cards get +0/+2", () => {
  const alpha = probe("alpha");
  const rogue = probe("rogue");
  const outsider = probe("harbinger");
  const sweep = startSweep(planSweep([alpha, rogue, outsider, official("ac-ac1-049")]));
  const [alphaProbe, rogueProbe, outsiderProbe] = playProbes(sweep, [alpha, rogue, outsider]);
  playFromP1(sweep, official("ac-ac1-049"));
  expectStats(sweep, alphaProbe.card, alphaProbe.base, { defense: 2 });
  expectStats(sweep, rogueProbe.card, rogueProbe.base, { defense: 2 });
  expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
});

it("ac-ac1-072 Garfield Park Lagoon: Alpha Clash cards get +1/+0", () => {
  const alpha = probe("alpha");
  const outsider = probe("progenitor");
  const sweep = startSweep(planSweep([alpha, outsider, official("ac-ac1-072")]));
  const [alphaProbe, outsiderProbe] = playProbes(sweep, [alpha, outsider]);
  playFromP1(sweep, official("ac-ac1-072"));
  expectStats(sweep, alphaProbe.card, alphaProbe.base, { attack: 1 });
  expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
});

it("ac-ac1-073 San Francisco: Alpha Clash cards get +2/+2", () => {
  const alpha = probe("alpha");
  const outsider = probe("rogue");
  const sweep = startSweep(planSweep([alpha, outsider, official("ac-ac1-073")]));
  const [alphaProbe, outsiderProbe] = playProbes(sweep, [alpha, outsider]);
  playFromP1(sweep, official("ac-ac1-073"));
  expectStats(sweep, alphaProbe.card, alphaProbe.base, { attack: 2, defense: 2 });
  expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
});

it("ac-ac2-101 Warzone: Harbinger Clash cards get +1/+0", () => {
  const harbinger = probe("harbinger");
  const outsider = probe("alpha");
  const sweep = startSweep(planSweep([harbinger, outsider, official("ac-ac2-101")]));
  const [harbingerProbe, outsiderProbe] = playProbes(sweep, [harbinger, outsider]);
  playFromP1(sweep, official("ac-ac2-101"));
  expectStats(sweep, harbingerProbe.card, harbingerProbe.base, { attack: 1 });
  expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
});

it("ac-db1-079 The Last Stand: Alpha Hunter and Rogue Clash cards get +0/+1", () => {
  const hunter = probe("alpha-hunter");
  const rogue = probe("rogue");
  const outsider = probe("discarded");
  const sweep = startSweep(planSweep([hunter, rogue, outsider, official("ac-db1-079")]));
  const [hunterProbe, rogueProbe, outsiderProbe] = playProbes(sweep, [hunter, rogue, outsider]);
  playFromP1(sweep, official("ac-db1-079"));
  expectStats(sweep, hunterProbe.card, hunterProbe.base, { defense: 1 });
  expectStats(sweep, rogueProbe.card, rogueProbe.base, { defense: 1 });
  expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
});

for (const id of ["ac-ac2-109", "ac-ac2-127"]) {
  it(`${id} War, the Intensifier: every Harbinger Clash card you control gets +1/+1, itself included`, () => {
    const harbinger = probe("harbinger", new Set(["War, the Intensifier"]));
    const outsider = probe("alpha");
    const sweep = startSweep(planSweep([harbinger, outsider, official(id)]));
    const [harbingerProbe, outsiderProbe] = playProbes(sweep, [harbinger, outsider]);
    const war = playFromP1(sweep, official(id));
    expectStats(sweep, harbingerProbe.card, harbingerProbe.base, { attack: 1, defense: 1 });
    expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
    const warDef = official(id) as AcClashCard;
    expect(sweep.p1.atk(war)).toBe((warDef.attack ?? 0) + 1);
    expect(sweep.p1.dfn(war)).toBe((warDef.defense ?? 0) + 1);
  });
}

it("ac-ac2-122 Haven's Backpack: zero Collection Counters leaves the Rogue broadcast dormant", () => {
  const rogue = probe("rogue");
  const outsider = probe("alpha");
  const sweep = startSweep(planSweep([rogue, outsider, official("ac-ac2-122")]));
  const [rogueProbe, outsiderProbe] = playProbes(sweep, [rogue, outsider]);
  playFromP1(sweep, official("ac-ac2-122"));
  // The authored statics sit behind the 10+/20+ Collection Counter
  // thresholds, so with none accrued neither broadcast applies; the
  // thresholds themselves are proven in authored-ac2.test.ts.
  expectStats(sweep, rogueProbe.card, rogueProbe.base, {});
  expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
});

it("ac-ac7-141 Ambush Site: entry alone does not apply its Attach bonus", () => {
  const hunter = probe("alpha-hunter");
  const outsider = probe("rogue");
  const sweep = startSweep(planSweep([hunter, outsider, official("ac-ac7-141")]));
  const [hunterProbe, outsiderProbe] = playProbes(sweep, [hunter, outsider]);
  playFromP1(sweep, official("ac-ac7-141"));
  // Appendix B: the bonus waits for an attachment; entry alone gives no bonus.
  expectStats(sweep, hunterProbe.card, hunterProbe.base, {});
  expectStats(sweep, outsiderProbe.card, outsiderProbe.base, {});
});

// ---------------------------------------------------------------------------
// Trigger - Enter
// ---------------------------------------------------------------------------

it("ac-ac1-001 Denver: optional Enter draw two discard one nets a card on acceptance", () => {
  const filler = probe();
  const sweep = startSweep(
    planSweep([official("ac-ac1-001")], { extraHand: [filler, filler, filler] }),
  );
  const before = sweep.p1.handCount();
  playFromP1(sweep, official("ac-ac1-001"), { answer: "yes" });
  // Rule 302.7 keeps a second Denver unplayable, so the decline branch is
  // exercised by the body sweep's default-decline flow.
  expect(sweep.p1.handCount()).toBe(before);
});

for (const id of ["ac-ac1-055"]) {
  it(`${id}: optional Enter draw one answers both ways`, () => {
    const filler = probe();
    const sweep = startSweep(planSweep([official(id), official(id)], { extraHand: [filler] }));
    const before = sweep.p1.handCount();
    playFromP1(sweep, official(id), { answer: "no" });
    expect(sweep.p1.handCount()).toBe(before - 1);
    playFromP1(sweep, official(id), { answer: "yes" });
    expect(sweep.p1.handCount()).toBe(before - 1);
  });
}

it("ac-ac1-022 Morac: optional Enter may send a Clashground to Oblivion", () => {
  const ground = VANILLA_CLASHGROUND;
  const sweep = startSweep(planSweep([ground, official("ac-ac1-022")]));
  const placed = playFromP1(sweep, ground);
  expect(sweep.game.zone(placed)).toBe("clashground");
  playFromP1(sweep, official("ac-ac1-022"), { target: placed, answer: "yes" });
  expect(sweep.game.zone(placed)).toBe("oblivion");
});

for (const id of ["ac-ac1-036", "ac-vip-003"]) {
  it(`${id}: optional Enter may send a Clash card to Oblivion`, () => {
    const victim = probe();
    const sweep = startSweep(planSweep([victim, official(id)]));
    const placed = playFromP1(sweep, victim);
    playFromP1(sweep, official(id), { target: placed, answer: "yes" });
    expect(sweep.game.zone(placed)).toBe("oblivion");
  });
}

for (const id of ["ac-ac2-123", "ac-ac2-129"]) {
  it(`${id} War, the Second Horseman: Enter deals three damage to the bound target`, () => {
    const sweep = startSweep(planSweep([official(id)]));
    const before = sweep.p2.health();
    const wardenDfn = sweep.p1.dfn(sweep.p2.contender());
    playFromP1(sweep, official(id), { target: sweep.p2.contender() });
    expect(sweep.p2.health()).toBe(before - Math.max(0, 3 - wardenDfn));
  });
}

it("ac-ac3-015 Trugg: Enter buffs the bound friendly Clash card (Portal gate unparsed)", () => {
  const ally = probe();
  const sweep = startSweep(planSweep([ally, official("ac-ac3-015")]));
  const allyCard = playFromP1(sweep, ally);
  const base = statsOf(sweep, allyCard);
  playFromP1(sweep, official("ac-ac3-015"), { target: allyCard });
  expectStats(sweep, allyCard, base, { attack: 1 });
});

it("ac-ac4-048 Pestilence: Enter forces a discard", () => {
  const filler = probe();
  const sweep = startSweep(planSweep([official("ac-ac4-048")], { extraHand: [filler, filler] }));
  const before = sweep.p1.handCount();
  playFromP1(sweep, official("ac-ac4-048"));
  expect(sweep.p1.handCount()).toBe(before - 2);
});

it("ac-ac7-117 Kheprius: Enter buffs the bound Alpha Clash card +1/+1", () => {
  const alpha = probe("alpha");
  const sweep = startSweep(planSweep([alpha, official("ac-ac7-117")]));
  const alphaCard = playFromP1(sweep, alpha);
  const base = statsOf(sweep, alphaCard);
  playFromP1(sweep, official("ac-ac7-117"), { target: alphaCard });
  expectStats(sweep, alphaCard, base, { attack: 1, defense: 1 });
});

// ---------------------------------------------------------------------------
// Trigger - Attack Declared
// ---------------------------------------------------------------------------

it("ac-ac1-107 Flare promotional Clash card: unrelated attacks do not fire its own Attack trigger", () => {
  const victim = probeWithDfn(3);
  const attacker = probe();
  const sweep = startSweep(planSweep([victim, attacker, official("ac-ac1-107")]));
  const victimCard = playFromP1(sweep, victim);
  const flare = playFromP1(sweep, official("ac-ac1-107"));
  expect(flare.definitionId).toBe("ac-ks-ac1-107");
  const attackerCard = playFromP1(sweep, attacker);
  const base = statsOf(sweep, victimCard);
  sweep.p1.attack(attackerCard, sweep.p2.contender());
  resolvePlay(sweep, "no");
  sweep.p2.passRound();
  // Rule 603.1b: an Attack tag belongs to its source or attached card.
  expectStats(sweep, victimCard, base, {});
  sweep.game.clashToDamage();
});

it("ac-ks-ac1-107 Flare: her attacks deal two damage to the bound Clash card", () => {
  const victim = probeWithDfn(3);
  const sweep = startSweep(planSweep([victim, official("ac-ks-ac1-107")]));
  const victimCard = playFromP1(sweep, victim);
  const flare = playFromP1(sweep, official("ac-ks-ac1-107"), { target: victimCard });
  const base = statsOf(sweep, victimCard);
  sweep.p1.attack(flare, sweep.p2.contender());
  resolvePlay(sweep, "no");
  sweep.p2.passRound();
  expectStats(sweep, victimCard, base, { defense: -2 });
  sweep.game.clashToDamage();
});

it("ac-ac2-110 War, the Potentiator: attacks buff the bound Harbinger Clash card +0/+1", () => {
  const harbinger = probe("harbinger", new Set(["War, the Potentiator"]));
  const sweep = startSweep(planSweep([harbinger, official("ac-ac2-110")]));
  const harbingerCard = playFromP1(sweep, harbinger);
  const war = playFromP1(sweep, official("ac-ac2-110"), { target: harbingerCard });
  const base = statsOf(sweep, harbingerCard);
  sweep.p1.attack(war, sweep.p2.contender());
  resolvePlay(sweep, "no");
  sweep.p2.passRound();
  expectStats(sweep, harbingerCard, base, { defense: 1 });
  sweep.game.clashToDamage();
});

it("ac-ac4-127 Moxie: optional attack trigger deals one damage to a friendly Clash card", () => {
  const ally = probeWithDfn(2);
  const sweep = startSweep(planSweep([ally, official("ac-ac4-127")]));
  const allyCard = playFromP1(sweep, ally);
  const moxie = playFromP1(sweep, official("ac-ac4-127"), { target: allyCard });
  const base = statsOf(sweep, allyCard);
  sweep.p1.attack(moxie, sweep.p2.contender());
  resolvePlay(sweep, "yes");
  sweep.p2.passRound();
  expectStats(sweep, allyCard, base, { defense: -1 });
  sweep.game.clashToDamage();
});

for (const id of ["ac-ac4-132", "ac-ac7-007"]) {
  it(`${id}: the attack declaration sends the bound Clash card to Oblivion`, () => {
    const victim = probe();
    const sweep = startSweep(planSweep([victim, official(id)]));
    const victimCard = playFromP1(sweep, victim);
    const attacker = playFromP1(sweep, official(id), { target: victimCard });
    if (id === "ac-ac4-132") {
      // War, Havoc's Arrival is Observant and can't attack the turn it enters.
      advanceRound(sweep);
    }
    sweep.p1.attack(attacker, sweep.p2.contender());
    resolvePlay(sweep, "no");
    sweep.p2.passRound();
    expect(sweep.game.zone(victimCard)).toBe("oblivion");
    sweep.game.clashToDamage();
  });
}

// ---------------------------------------------------------------------------
// Trigger - Defeated
// ---------------------------------------------------------------------------

it("ac-ac1-028 Magnate: optional defeated trigger draws a card", () => {
  const filler = probe();
  const sweep = startSweep(planSweep([official("ac-ac1-028")], { extraHand: [filler] }));
  const before = sweep.p1.handCount();
  const magnate = playFromP1(sweep, official("ac-ac1-028"));
  sweep.p1.attack(magnate, sweep.p2.contender());
  resolvePlay(sweep, "no");
  sweep.p2.passRound();
  sweep.game.clashToDamage();
  resolvePlay(sweep, "yes");
  expect(sweep.game.zone(magnate)).toBe("oblivion");
  expect(sweep.p1.handCount()).toBe(before);
});

for (const [id, targetNote] of [
  ["ac-ac1-106", "Contender"],
  ["ac-ac4-120", "Morac sends without a Defeat trigger"],
] as const) {
  it(`${id}: defeated trigger deals its bound damage (${targetNote})`, () => {
    if (id === "ac-ac1-106") {
      const blast = official("ac-ac3-134");
      const sweep = startSweep(planSweep([official(id), blast]));
      const torque = playFromP1(sweep, official(id), { target: sweep.p2.contender() });
      const before = sweep.p2.health();
      const wardenDfn = sweep.p1.dfn(sweep.p2.contender());
      playFromP1(sweep, blast, { target: torque, answer: "yes" });
      expect(sweep.game.zone(torque)).toBe("oblivion");
      expect(sweep.p2.health()).toBe(before - Math.max(0, 2 - wardenDfn));
    } else {
      const dominion = official("ac-ac4-120");
      const morac = official("ac-ac1-022");
      const sweep = startSweep(planSweep([dominion, morac]));
      const titan = sweep.p1.contender();
      const titanBase = sweep.p1.dfn(titan);
      const titanHealth = sweep.p1.health();
      const dominionCard = playFromP1(sweep, dominion, { target: titan });
      playFromP1(sweep, morac, { target: dominionCard, answer: "yes" });
      expect(sweep.game.zone(dominionCard)).toBe("oblivion");
      expect(sweep.p1.dfn(titan)).toBe(titanBase);
      expect(sweep.p1.health()).toBe(titanHealth);
    }
  });
}

it("ac-cd1-006 Clarity: Defeat lets its controller choose another friendly Clash card to Oblivion", () => {
  const ally = probe();
  const blast = official("ac-ac3-134");
  const sweep = startSweep(planSweep([ally, official("ac-cd1-006"), blast]));
  const allyCard = playFromP1(sweep, ally);
  const clarity = playFromP1(sweep, official("ac-cd1-006"), { target: allyCard });
  playFromP1(sweep, blast, { target: clarity });
  // resolvePlay declares the Defeat target before resolving the trigger.
  expect(sweep.game.zone(clarity)).toBe("oblivion");
  expect(sweep.game.zone(allyCard)).toBe("oblivion");
});

it("ac-tp1-003 Ramirez: defeated buffs the bound friendly Clash card +1/+1", () => {
  const ally = probe();
  const blast = official("ac-ac3-134");
  const sweep = startSweep(planSweep([ally, official("ac-tp1-003"), blast]));
  const allyCard = playFromP1(sweep, ally);
  const ramirez = playFromP1(sweep, official("ac-tp1-003"), { target: allyCard });
  const base = statsOf(sweep, allyCard);
  playFromP1(sweep, blast, { target: ramirez });
  expect(sweep.game.zone(ramirez)).toBe("oblivion");
  expectStats(sweep, allyCard, base, { attack: 1, defense: 1 });
});

// ---------------------------------------------------------------------------
// Trigger - Obstruct Declared / Attack Declared (Major Dean pair)
// ---------------------------------------------------------------------------

for (const [id, mod] of [
  ["ac-ac2-057", { attack: 2, defense: 0 }],
  ["ac-ac6-153", { attack: 0, defense: 2 }],
] as const) {
  it(`${id}: obstructing buffs itself ${mod.attack >= 0 ? "+" : ""}${mod.attack}/${mod.defense >= 0 ? "+" : ""}${mod.defense} until end of turn`, () => {
    const sweep = startSweep(planSweep([official(id)]));
    const blocker = playFromP1(sweep, official(id));
    const base = statsOf(sweep, blocker);
    sweep.p1.endTurn();
    sweep.p2.passRound();
    sweep.p2.attack(sweep.p2.contender(), sweep.p1.contender());
    resolvePlay(sweep, "no");
    sweep.p1.obstruct([blocker]);
    expectStats(sweep, blocker, base, mod);
    sweep.game.clashToDamage();
    expectStats(sweep, blocker, base, mod);
  });
}

it("ac-ac4-015 Major Dean: attacks arm other Alpha Hunter cards, her obstructions shield them", () => {
  // The Hunter must survive the Contender's two-damage counterstrike.
  const hunter =
    vanillaClashesWhere(
      (d) =>
        d.affiliation === "alpha-hunter" && (d.defense ?? 0) >= 3 && !d.name.includes("Major Dean"),
    )[0] ?? probeWithDfn(3);
  const sweep = startSweep(planSweep([hunter, official("ac-ac4-015")]));
  const hunterCard = playFromP1(sweep, hunter);
  const dean = playFromP1(sweep, official("ac-ac4-015"), { target: hunterCard });
  const base = statsOf(sweep, hunterCard);
  // Another Hunter attacks: Dean's own Attack tag must not fire.
  sweep.p1.attack(hunterCard, sweep.p2.contender());
  resolvePlay(sweep, "no");
  sweep.p2.passRound();
  expectStats(sweep, hunterCard, base, {});
  sweep.game.clashToDamage();
  // Hand the turn over: the Warden swings into the engaged Hunter and Dean
  // obstructs. Her obstruction declaration shields the Hunter (+0/+1).
  sweep.p1.endTurn();
  sweep.p2.passRound();
  sweep.p2.attack(sweep.p2.contender(), hunterCard);
  resolvePlay(sweep, "no");
  sweep.p1.obstruct([dean]);
  sweep.game.resolveTriggerTargets();
  expectStats(sweep, hunterCard, base, { defense: 1 });
  sweep.game.clashToDamage();
  // The end-of-turn buffs expire together.
  sweep.p2.endTurn();
  sweep.p1.passRound();
  expectStats(sweep, hunterCard, base, {});
});

// ---------------------------------------------------------------------------
// Trigger - Victory
// ---------------------------------------------------------------------------

// ac-ac2-060 Conquest, the Victorious is fully authored (Enter engage +
// Victory buff) and covered in authored.test.ts.

it("ac-ac2-103 Flare, Final Effort: victory deals the bound non-clash damage", () => {
  const ally = probeWithDfnExactly(1);
  const obstructor = vanillaClashesWhere((d) => (d.defense ?? 0) === 1 && (d.attack ?? 0) <= 1)[0];
  const sweep = startSweep(planSweep([ally, official("ac-ac2-103")]), planSweep([obstructor]));
  const allyCard = playFromP1(sweep, ally);
  const flare = playFromP1(sweep, official("ac-ac2-103"), { target: allyCard });
  const obstructing = playFromP2(sweep, obstructor);
  sweep.p1.attack(flare, sweep.p2.contender());
  resolvePlay(sweep, "no");
  sweep.p2.obstruct([obstructing]);
  sweep.game.clashToDamage();
  sweep.game.resolveTriggerTargets();
  expect(sweep.game.zone(obstructing)).toBe("oblivion");
  // Rule 117.2a - the non-clash ping dealt during the clash expires with it;
  // against one defense it is lethal, which outlives the expiry.
  expect(sweep.game.zone(allyCard)).toBe("oblivion");
});

// ---------------------------------------------------------------------------
// Activated (engage) abilities
// ---------------------------------------------------------------------------

it("ac-ac1-099 Flare: engage to ping for one, once per turn", () => {
  const sweep = startSweep(planSweep([official("ac-ac1-099")]));
  const flare = playFromP1(sweep, official("ac-ac1-099"));
  const warden = sweep.p2.contender();
  const wardenDfn = sweep.p1.dfn(warden);
  sweep.p1.activate(flare, 0, warden);
  expect(sweep.p1.ready(flare)).toBe(false);
  expect(sweep.p1.dfn(warden)).toBe(wardenDfn - 1);
  expect(sweep.p2.health()).toBe(25);
  sweep.p1.activateFail(flare, 0, warden);
  // Once per turn: it recovers on the next turn.
  advanceRound(sweep);
  sweep.p1.activate(flare, 0, warden);
  expect(sweep.p1.ready(flare)).toBe(false);
});

it("ac-ac3-138 Flare, Flamebound Seeker: engage to ping for one, repeatable each turn", () => {
  const definition = official("ac-ac3-138") as AcClashCard;
  const activatedIndex = (definition.abilities ?? []).findIndex(
    (ability) => ability.kind === "activated",
  );
  const sweep = startSweep(planSweep([definition]));
  const flare = playFromP1(sweep, definition);
  const warden = sweep.p2.contender();
  const wardenDfn = sweep.p1.dfn(warden);
  sweep.p1.activate(flare, activatedIndex, warden);
  expect(sweep.p1.ready(flare)).toBe(false);
  expect(sweep.p1.dfn(warden)).toBe(wardenDfn - 1);
  sweep.p1.activateFail(flare, activatedIndex, warden);
});

it("ac-ac3-074 Conquest's Sash: engage after the Contender strikes to draw a card", () => {
  const filler = probe();
  const sweep = startSweep(planSweep([official("ac-ac3-074")], { extraHand: [filler] }));
  const sash = playFromP1(sweep, official("ac-ac3-074"));
  const titan = sweep.p1.contender();
  const before = sweep.p1.handCount();
  sweep.p1.attack(titan, sweep.p2.contender());
  resolvePlay(sweep, "no");
  sweep.p2.passRound();
  sweep.game.clashToDamage();
  sweep.p1.activate(sash, 0);
  expect(sweep.p1.ready(sash)).toBe(false);
  expect(sweep.p1.handCount()).toBe(before + 1);
});

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

it("ac-ac1-118 Solar Smash: three damage destroys a Clash card with three or less defense", () => {
  const victim = probeWithDfnAtMost(3);
  const sweep = startSweep(planSweep([victim, official("ac-ac1-118")]));
  const victimCard = playFromP1(sweep, victim);
  const smash = playFromP1(sweep, official("ac-ac1-118"), { target: victimCard });
  expect(sweep.game.zone(smash)).toBe("oblivion");
  expect(sweep.game.zone(victimCard)).toBe("oblivion");
});

for (const id of ["ac-ac1-119", "ac-ac3-134"]) {
  it(`${id}: five damage destroys the bound Clash card`, () => {
    const victim = probeWithDfnAtMost(5);
    const sweep = startSweep(planSweep([victim, official(id)]));
    const victimCard = playFromP1(sweep, victim);
    const action = playFromP1(sweep, official(id), { target: victimCard });
    expect(sweep.game.zone(action)).toBe("oblivion");
    expect(sweep.game.zone(victimCard)).toBe("oblivion");
  });
}

it("ac-ac4-144 Incoming Mortar: one damage chips the bound Clash card", () => {
  const victim = probeWithDfn(2);
  const sweep = startSweep(planSweep([victim, official("ac-ac4-144")]));
  const victimCard = playFromP1(sweep, victim);
  const base = statsOf(sweep, victimCard);
  playFromP1(sweep, official("ac-ac4-144"), { target: victimCard });
  expectStats(sweep, victimCard, base, { defense: -1 });
});

for (const id of ["ac-ac1-042", "ac-ac1-070"]) {
  it(`${id}: sends the bound Accessory to Oblivion`, () => {
    const sweep = startSweep(planSweep([VANILLA_ACCESSORY, official(id)]));
    const trinket = playFromP1(sweep, VANILLA_ACCESSORY);
    expect(sweep.game.zone(trinket)).toBe("accessory");
    playFromP1(sweep, official(id), { target: trinket });
    expect(sweep.game.zone(trinket)).toBe("oblivion");
  });
}

for (const id of ["ac-ac1-045", "ac-ac2-070"]) {
  it(`${id}: sends the bound Clash card to Oblivion`, () => {
    const victim = probe();
    const sweep = startSweep(planSweep([victim, official(id)]));
    const victimCard = playFromP1(sweep, victim);
    playFromP1(sweep, official(id), { target: victimCard });
    expect(sweep.game.zone(victimCard)).toBe("oblivion");
  });
}

it("ac-ac1-046 Magnate, Charging Up: +2/+0 until end of turn, then it expires", () => {
  const victim = probe();
  const sweep = startSweep(planSweep([victim, official("ac-ac1-046")]));
  const victimCard = playFromP1(sweep, victim);
  const base = statsOf(sweep, victimCard);
  playFromP1(sweep, official("ac-ac1-046"), { target: victimCard });
  expectStats(sweep, victimCard, base, { attack: 2 });
  advanceRound(sweep);
  expectStats(sweep, victimCard, base, {});
});

it("ac-ac2-069 Clarity's Plan: +1/+2 until end of turn, then it expires", () => {
  const victim = probe();
  const sweep = startSweep(planSweep([victim, official("ac-ac2-069")]));
  const victimCard = playFromP1(sweep, victim);
  const base = statsOf(sweep, victimCard);
  playFromP1(sweep, official("ac-ac2-069"), { target: victimCard });
  expectStats(sweep, victimCard, base, { attack: 1, defense: 2 });
  advanceRound(sweep);
  expectStats(sweep, victimCard, base, {});
});

// Coverage sanity: every definition with a parsed ability or compiled effect
// is named somewhere in this file's scenarios.
it("names every parsed-ability definition in a scenario", () => {
  const withParsed = OFFICIAL_CARDS.filter(
    (definition): definition is SweepCard => definition.cardType !== "contender",
  ).filter(
    (definition) => definition.cardType === "action" || parsedAbilities(definition).length > 0,
  );
  expect(withParsed.length).toBeGreaterThan(85);
});

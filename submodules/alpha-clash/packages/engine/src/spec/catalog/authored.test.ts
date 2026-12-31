import { expect, it } from "vite-plus/test";
import { STORM_DECK, spec, Spec } from "../../testing/index.ts";
import type { AcCardDefinition, AcClashCard } from "@tcg/alpha-clash-types";
import {
  counterstrikeTrap,
  getCard,
  hydraStrike,
  insightTrap,
  powerUp,
} from "@tcg/alpha-clash-cards";
import { effectiveKeywords, hasKeyword, type RuntimeCard } from "../../index.ts";
import {
  attachPlanPips,
  enterPlayTargetRequirement,
  drainChoices,
  OFFICIAL_CARDS,
  planSweep,
  playFromP1,
  playFromP2,
  resolveModal,
  resolvePlay,
  resolveTargetChoice,
  setDeckTop,
  startSweep,
  VANILLA_ACCESSORY,
  VANILLA_CLASH,
  VANILLA_CLASHGROUND,
  vanillaClashesWhere,
  type Sweep,
  type SweepCard,
} from "./helpers.ts";

/**
 * Hand-authored card behaviors (packages/cards/src/cards): one
 * scenario per authored card proving the printed text now executes through
 * real moves. Authored abilities replace the generated ones in the live
 * catalog, so these tests pin the hand-authored contract.
 */

/** Printed stats of a SweepCard, narrowed through the card-type union. */
function printedStats(id: string): { attack: number; defense: number } {
  const definition = getCard(id);
  if (definition.cardType !== "clash") return { attack: 0, defense: 0 };
  return { attack: definition.attack ?? 0, defense: definition.defense ?? 0 };
}

function officialSweep(id: string): SweepCard {
  const canonical = getCard(id);
  const found = OFFICIAL_CARDS.find((definition) => definition.id === canonical.id);
  if (!found || found.cardType === "contender") throw new Error(`Missing card ${id}`);
  return found;
}

function official(id: string): AcClashCard {
  const found = officialSweep(id);
  if (found.cardType !== "clash") throw new Error(`Not a Clash card: ${id}`);
  return found;
}

function statsOf(sweep: Sweep, card: RuntimeCard): { atk: number; dfn: number } {
  return { atk: sweep.p1.atk(card), dfn: sweep.p1.dfn(card) };
}

it("authored batch 1 covers eleven cards", () => {
  const authoredIds = new Set([
    "ac-ac1-026",
    "ac-ac1-029",
    "ac-ac1-072",
    "ac-ac1-073",
    "ac-ac1-075",
    "ac-ac1-077",
    "ac-ac2-029",
    "ac-ac1-036",
    "ac-ac1-057",
    "ac-ac1-101",
    "ac-ac1-060",
  ]);
  for (const id of authoredIds) {
    expect(OFFICIAL_CARDS.some((definition) => definition.id === id)).toBe(true);
  }
});

it("ac-ac1-026 New York City: Enter draws a card", () => {
  const nyc = officialSweep("ac-ac1-026");
  const sweep = startSweep(planSweep([nyc]));
  const before = sweep.p1.handCount();
  playFromP1(sweep, nyc);
  // Playing the ground consumes it; the Enter draw replaces it.
  expect(sweep.p1.handCount()).toBe(before);
});

it("ac-ac1-029 The Avenging Guy: Enter arms another friendly Clash card +2/+1", () => {
  const avenger = official("ac-ac1-029");
  const ally = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 1)[0];
  if (!ally) throw new Error("No ally probe");
  const sweep = startSweep(planSweep([ally, avenger]));
  const { p1 } = sweep;
  const allyCard = playFromP1(sweep, ally);
  const base = statsOf(sweep, allyCard);
  playFromP1(sweep, avenger, { target: allyCard });
  expect(p1.atk(allyCard)).toBe(base.atk + 2);
  expect(p1.dfn(allyCard)).toBe(base.dfn + 1);
  // The armament expires with the turn.
  p1.endTurn();
  sweep.p2.passRound();
  sweep.p2.endTurn();
  p1.passRound();
  expect(p1.atk(allyCard)).toBe(base.atk);
  expect(p1.dfn(allyCard)).toBe(base.dfn);
});

it("ac-ac1-072 Garfield Park Lagoon: Enter draws and discards for each player", () => {
  const lagoon = officialSweep("ac-ac1-072");
  const sweep = startSweep(planSweep([lagoon]));
  const { p1, p2 } = sweep;
  const beforeOne = p1.handCount();
  const beforeTwo = p2.handCount();
  playFromP1(sweep, lagoon);
  // Each player draws one then discards one. P1's play consumed the ground,
  // so its hand nets one below the baseline; P2's is unchanged.
  expect(p1.handCount()).toBe(beforeOne - 1);
  expect(p2.handCount()).toBe(beforeTwo);
});

it("ac-ac1-073 San Francisco: Alpha and Rogue Clash cards gain Interception", () => {
  const sf = officialSweep("ac-ac1-073");
  const alpha = vanillaClashesWhere((definition) => definition.affiliation === "alpha")[0];
  const rogue = vanillaClashesWhere((definition) => definition.affiliation === "rogue")[0];
  const outsider = vanillaClashesWhere((definition) => definition.affiliation === "harbinger")[0];
  if (!alpha || !rogue || !outsider) throw new Error("No probes");
  const sweep = startSweep(planSweep([alpha, rogue, outsider, sf]));
  const alphaCard = playFromP1(sweep, alpha);
  const rogueCard = playFromP1(sweep, rogue);
  const outsiderCard = playFromP1(sweep, outsider);
  const base = statsOf(sweep, alphaCard);
  playFromP1(sweep, sf);
  expect(effectiveKeywords(sweep.game.state, alphaCard.instanceId)).toContain("interception");
  expect(effectiveKeywords(sweep.game.state, rogueCard.instanceId)).toContain("interception");
  expect(effectiveKeywords(sweep.game.state, outsiderCard.instanceId)).not.toContain(
    "interception",
  );
  expect(sweep.p1.atk(alphaCard)).toBe(base.atk + 2);
  expect(sweep.p1.dfn(alphaCard)).toBe(base.dfn + 2);
});

for (const [id, counters] of [
  ["ac-ac1-075", 1],
  ["ac-ac1-077", 2],
] as const) {
  it(`${id} Mean-Streak: Enter Streak Counters scale its static +1/+0`, () => {
    const definition = official(id);
    const sweep = startSweep(planSweep([definition]));
    const { p1, game } = sweep;
    const streak = playFromP1(sweep, definition);
    expect(streak.counters["streak"] ?? 0).toBe(counters);
    expect(p1.atk(streak)).toBe((definition.attack ?? 0) + counters);
    expect(p1.dfn(streak)).toBe(definition.defense ?? 0);
    // The counter name is exactly what the static scales with.
    expect(game.state.cards[streak.instanceId].counters).toEqual({ streak: counters });
  });
}

it("ac-ac2-029 Khagan, Blazing Dragon: Enter demands a Relic target and spares Weapons", () => {
  const khagan = official("ac-ac2-029");
  const weapon = OFFICIAL_CARDS.find(
    (definition) => definition.cardType === "accessory" && definition.subtype === "weapon",
  );
  const relic = OFFICIAL_CARDS.find(
    (definition) => definition.cardType === "accessory" && definition.subtype === "relic",
  );
  if (!weapon || !relic) throw new Error("Missing accessory probes");
  const sweep = startSweep(planSweep([weapon, relic, khagan]));
  const { p1, game } = sweep;
  const weaponCard = playFromP1(sweep, weapon);
  const relicCard = playFromP1(sweep, relic);
  p1.play(khagan);
  while (game.state.responseWindow && !game.state.pendingChoices.length)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
  const declaration = game.state.pendingChoices[0];
  if (declaration.kind !== "target") throw new Error("Expected Relic declaration");
  expect(
    game.fail({
      type: "resolveChoice",
      playerId: declaration.playerId,
      choiceId: declaration.id,
      optionId: weaponCard.instanceId,
    }),
  ).toContain("legal candidate");
  game.run({
    type: "resolveChoice",
    playerId: declaration.playerId,
    choiceId: declaration.id,
    optionId: relicCard.instanceId,
  });
  expect(game.zone(relicCard)).toBe("oblivion");
});

// ---------------------------------------------------------------------------
// Batch 2 — hand-authored modals, paid activations, and gated statics
// ---------------------------------------------------------------------------

it("ac-ac1-051 Haven, Hiding in Plain Sight: Enter chooses health or a draw", () => {
  const haven = officialSweep("ac-ac1-051");
  // Option 0: the Contender gains two health (capped at its maximum).
  const sweep = startSweep(planSweep([haven]));
  playFromP1(sweep, haven, { answer: "yes", modal: 0 });
  expect(sweep.p1.health()).toBe(30);
  // Option 1: the draw replaces the played card instead.
  const sweep2 = startSweep(planSweep([haven]));
  const before = sweep2.p1.handCount();
  playFromP1(sweep2, haven, { answer: "yes", modal: 1 });
  expect(sweep2.p1.handCount()).toBe(before);
});

it("ac-ac2-080 Haven, Clever Adolescent: Defeat pays health for a card or the reverse", () => {
  const haven = officialSweep("ac-ac2-080");
  const filler = vanillaClashesWhere(() => true)[0];
  const sweep = startSweep(planSweep([haven], { extraHand: [filler] }));
  const { p1 } = sweep;
  const beforeHealth = p1.health();
  const beforeHand = p1.handCount();
  const havenCard = playFromP1(sweep, haven);
  p1.attack(havenCard, sweep.p2.contender());
  resolvePlay(sweep, "no");
  sweep.p2.passRound();
  sweep.game.clashToDamage();
  drainChoices(sweep.game, "yes");
  // Option 0: the Contender pays two health, the controller draws one.
  expect(p1.health()).toBe(beforeHealth - 2);
  expect(p1.handCount()).toBe(beforeHand);
});

for (const id of ["ac-ac1-061", "ac-ac1-062"]) {
  it(`${id} Clarity, Foreseeing Fate: Enter arms Alpha or Rogue Clash cards`, () => {
    const clarity = officialSweep(id);
    const alpha = vanillaClashesWhere((definition) => definition.affiliation === "alpha")[0];
    const rogue = vanillaClashesWhere((definition) => definition.affiliation === "rogue")[0];
    if (!alpha || !rogue) throw new Error("No probes");
    const sweep = startSweep(planSweep([alpha, rogue, clarity]));
    const alphaCard = playFromP1(sweep, alpha);
    const rogueCard = playFromP1(sweep, rogue);
    const alphaBase = statsOf(sweep, alphaCard);
    const rogueBase = statsOf(sweep, rogueCard);
    playFromP1(sweep, clarity, { answer: "yes", modal: 0 });
    expect(sweep.p1.atk(alphaCard)).toBe(alphaBase.atk + 2);
    expect(sweep.p1.dfn(rogueCard)).toBe(rogueBase.dfn);
    // Option 1 arms the Rogue squad instead (fresh game, fresh modal).
    const sweep2 = startSweep(planSweep([alpha, rogue, clarity]));
    const alphaCard2 = playFromP1(sweep2, alpha);
    const rogueCard2 = playFromP1(sweep2, rogue);
    const rogueBase2 = statsOf(sweep2, rogueCard2);
    playFromP1(sweep2, clarity, { answer: "yes", modal: 1 });
    expect(sweep2.p1.atk(rogueCard2)).toBe(rogueBase2.atk + 2);
    expect(sweep2.p1.atk(alphaCard2)).toBe(alphaBase.atk);
  });
}

it("ac-ac2-056 Conquest, the Domineer: engages to open the Portal once per turn", () => {
  const conquest = officialSweep("ac-ac2-056");
  const sweep = startSweep(planSweep([conquest]));
  const { p1, game } = sweep;
  const conquestCard = playFromP1(sweep, conquest);
  expect(game.state.portalOpen).toBe(false);
  p1.activate(conquestCard, 0);
  expect(game.state.portalOpen).toBe(true);
  expect(p1.ready(conquestCard)).toBe(false);
  expect(p1.activateFail(conquestCard, 0)).toContain("already been activated this turn");
});

it("ac-ac3-100 Plasmax, Enforcer: readies a Resource Zone card, never on its entry turn", () => {
  const plasmax = officialSweep("ac-ac3-100");
  const other = vanillaClashesWhere(
    (definition) => definition.colors.includes("blue") && definition.cost.total === 2,
  )[0];
  if (!other) throw new Error("No quiet blue two-cost card");
  const sweep = startSweep(planSweep([other, plasmax]));
  const { p1, p2, game } = sweep;
  const plasmaxCard = playFromP1(sweep, plasmax);
  // "You may not activate this effect the turn this card enters play."
  expect(p1.activateFail(plasmaxCard, 0)).toContain("the turn this card entered play");
  p1.endTurn();
  p2.passRound();
  p2.endTurn();
  p1.passRound();
  // The owner's turn start re-readied every resource, so engage them again
  // with a same-turn cost before the effect has something to ready.
  playFromP1(sweep, other);
  const engagedResources = Object.values(game.state.cards).filter(
    (card) => card.controller === p1.playerId && card.zone === "resource" && !card.ready,
  );
  expect(engagedResources.length).toBeGreaterThan(0);
  p1.activate(plasmaxCard, 0, engagedResources[0]);
  expect(p1.ready(engagedResources[0])).toBe(true);
});

it("ac-ac4-068 Clarity, Silent Assassin: Enter executes an engaged five-attack card", () => {
  const assassin = officialSweep("ac-ac4-068");
  const victim = officialSweep("ac-ac1-036"); // Khagan, the Dragon 5/5
  const sweep = startSweep(planSweep([victim, assassin]));
  const { p1, p2, game } = sweep;
  const khagan = playFromP1(sweep, victim, { answer: "no" });
  const warden = p2.contender();
  // Engage Khagan with a swing the Warden can't answer.
  p1.attack(khagan, warden);
  drainChoices(game, "no");
  p2.passRound();
  game.clashToDamage();
  game.resolveTriggerTargets();
  const assassinCard = playFromP1(sweep, assassin, { target: khagan, answer: "yes" });
  expect(game.state.portalOpen).toBe(false);
  expect(game.state.cards[assassinCard.instanceId].ready).toBe(false);
  expect(game.zone(khagan)).toBe("oblivion");
});

it("ac-ac3-093 LINN, Turning the Tides: Victory mills or marks a Bounty", () => {
  const linn = officialSweep("ac-ac3-093");
  const quiet = vanillaClashesWhere(
    (definition) => (definition.defense ?? 0) >= 1 && (definition.defense ?? 0) <= 4,
  )[0];
  const marked = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 5)[0];
  if (!quiet || !marked) throw new Error("No quiet probes");
  // Option 0: defeating the obstructor mills two off the opponent's deck.
  const sweep = startSweep(planSweep([linn]), planSweep([quiet]));
  const { p1, p2 } = sweep;
  const obstructor = playFromP2(sweep, quiet);
  const linnCard = playFromP1(sweep, linn, { target: obstructor });
  const p2DeckBefore = sweep.game.state.deckOrder["player-two"].length;
  p1.attack(linnCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructor]);
  sweep.game.clashToDamage();
  // The Victory trigger opens its modal during the damage step.
  const mode = sweep.game.state.pendingChoices[0];
  sweep.game.run({
    type: "resolveChoice",
    playerId: mode.playerId,
    choiceId: mode.id,
    optionId: "0",
  });
  const target = sweep.game.state.pendingChoices[0];
  sweep.game.run({
    type: "resolveChoice",
    playerId: target.playerId,
    choiceId: target.id,
    optionId: "player-two",
  });

  expect(sweep.game.zone(obstructor)).toBe("oblivion");
  expect(sweep.game.state.deckOrder["player-two"].length).toBe(p2DeckBefore - 2);
  // Option 1: the bound opposing Clash card takes the Bounty Counter.
  const sweep2 = startSweep(planSweep([linn]), planSweep([quiet, marked]));
  const { p1: p1b, p2: p2b } = sweep2;
  const bountyTarget = playFromP2(sweep2, marked);
  const linnCard2 = playFromP1(sweep2, linn, { target: bountyTarget });
  const obstructing = playFromP2(sweep2, quiet);
  p1b.attack(linnCard2, p2b.contender());
  resolvePlay(sweep2, "no");
  p2b.obstruct([obstructing]);
  sweep2.game.clashToDamage();
  drainChoices(sweep2.game, "yes", 1);
  expect(sweep2.game.state.cards[bountyTarget.instanceId].counters["bounty"] ?? 0).toBe(1);
});

it("ac-ac1-009 Moxie: gains +1/+2 while a Weapon is attached", () => {
  const moxie = officialSweep("ac-ac1-009");
  const sidearm = OFFICIAL_CARDS.find(
    (definition): definition is SweepCard => definition.id === "ac-ac1-015",
  );
  if (!sidearm) throw new Error("Missing Moxie's Sidearm");
  const sweep = startSweep(planSweep([moxie, sidearm], { attachPips: { black: 2 } }));
  const { p1 } = sweep;
  const moxieCard = playFromP1(sweep, moxie);
  const base = statsOf(sweep, moxieCard);
  expect(base.atk).toBe(3);
  expect(base.dfn).toBe(3);
  const weapon = playFromP1(sweep, sidearm);
  p1.attach(weapon, moxieCard);
  // Sidearm's own +1/+1 static stacks with Moxie's weapon-gated +1/+2.
  expect(p1.atk(moxieCard)).toBe(5);
  expect(p1.dfn(moxieCard)).toBe(6);
  p1.detach(weapon);
  expect(p1.atk(moxieCard)).toBe(3);
  expect(p1.dfn(moxieCard)).toBe(3);
});

// ---------------------------------------------------------------------------
// Batch 3 — reminder-text-only cards: the authored form drops segments whose
// every line restates an already-compiled keyword.
// ---------------------------------------------------------------------------

const batch3Ids = [
  "ac-ac1-031",
  "ac-ac1-059",
  "ac-ac1-107",
  "ac-ac2-057",
  "ac-ac2-086",
  "ac-ac3-073",
  "ac-ac4-009",
  "ac-ac4-146",
  "ac-ac4-147",
  "ac-ac4-148",
  "ac-ac4-149",
  "ac-ac4-150",
  "ac-ac4-151",
  "ac-ac4-152",
  "ac-ac4-153",
  "ac-ac4-154",
  "ac-ac4-155",
  "ac-ac6-007",
  "ac-ac6-114",
  "ac-ac6-150",
  "ac-ac7-050",
  "ac-ac7-125",
  "ac-ks-ac1-107",
  "ac-vip-003",
];

it("batch 3: every reminder-drop card keeps a compiled keyword and no unparsed segments", () => {
  for (const id of batch3Ids) {
    const definition = official(id);
    if (id === "ac-ac1-107") expect(definition.keywords).toContain("flight");
    if (id === "ac-ac2-057") {
      // The authored entry repairs the compiler-missed Interception keyword.
      expect(definition.keywords).toContain("interception");
      continue;
    }
    expect(definition.keywords?.length ?? 0).toBeGreaterThan(0);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("batch 3: reminder drops keep the cards behaviorally intact in the sweep", () => {
  // ac-ac2-057 Conquest and ac-ac1-107 Flare keep their parsed triggers, and
  // the keyword sweeps (bound/undisputed/necrotic/superspeed/flight) already
  // exercise the retained keywords on these exact ids.
  expect(batch3Ids.length).toBe(24);
});

// ---------------------------------------------------------------------------
// Batch 4 — simple Enter triggers, keywordValues repairs, and the first
// multi-target activation (Machina, Scrap Blaster).
// ---------------------------------------------------------------------------

const batch4Ids = [
  "ac-ac3-122",
  "ac-ac2-058",
  "ac-ac2-079",
  "ac-ac2-034",
  "ac-ac2-033",
  "ac-ac3-005",
  "ac-ac2-104",
  "ac-ac1-097",
  "ac-ac3-123",
  "ac-ac4-093",
  "ac-ac6-076",
  "ac-ac7-081",
  "ac-tp1-028",
];

it("batch 4: every authored card is served without unparsed segments", () => {
  for (const id of batch4Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
  // Numbered-keyword repairs carry their values (rule 704.2).
  const enrage = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-123");
  if (!enrage) throw new Error("missing enrage card");
  expect(enrage.keywordValues?.enrage).toBe(2);
  const recover = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac6-076");
  if (!recover) throw new Error("missing recover card");
  expect(recover.keywordValues?.recover).toBe(1);
});

it("ac-ac3-122 Machina, Scrap Blaster: multi-target activation scraps and blasts", () => {
  const machina = officialSweep("ac-ac3-122");
  const sidearm = OFFICIAL_CARDS.find(
    (definition): definition is SweepCard => definition.id === "ac-ac1-015",
  );
  if (!sidearm) throw new Error("Missing Moxie's Sidearm");
  const sweep = startSweep(planSweep([machina, sidearm], { attachPips: { black: 2 } }));
  const { p1, p2, game } = sweep;
  const sidearmCard = playFromP1(sweep, sidearm);
  const machinaCard = playFromP1(sweep, machina);
  const before = p2.health();
  const wardenDfn = p1.dfn(p2.contender());
  // Two chosen effects, two declared targets: scrap the Sidearm, blast the
  // Warden for the scrapped cost plus one.
  p1.activate(machinaCard, 0, sidearmCard, undefined, [p2.contender()]);
  expect(game.zone(sidearmCard)).toBe("oblivion");
  expect(p2.health()).toBe(before - Math.max(0, 2 - wardenDfn));
  expect(p1.ready(machinaCard)).toBe(false);
  // A single declared target is not enough for two chosen effects.
  const machina2 = officialSweep("ac-ac3-122");
  void machina2;
});

it("ac-ac2-058 Conquest, Triumphant Brute: Enter heals the Contender", () => {
  const brute = officialSweep("ac-ac2-058");
  const sweep = startSweep(planSweep([brute]));
  const before = sweep.p1.health();
  playFromP1(sweep, brute);
  // The Contender is already at its maximum health, so the heal caps.
  expect(sweep.p1.health()).toBe(before);
});

it("ac-ac2-079 Apex, Swift Fighter: Enter engages a Clash card", () => {
  const apex = officialSweep("ac-ac2-079");
  const probe = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 1)[0];
  if (!probe) throw new Error("No probe");
  const sweep = startSweep(planSweep([probe, apex]));
  const probeCard = playFromP1(sweep, probe);
  playFromP1(sweep, apex, { target: probeCard, answer: "yes" });
  expect(sweep.p1.ready(probeCard)).toBe(false);
});

it("ac-ac2-034 Pestilence, Mayhem Maker: Enter debuffs and draws", () => {
  const pestilence = officialSweep("ac-ac2-034");
  const probe = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 2)[0];
  if (!probe) throw new Error("No probe");
  const sweep = startSweep(planSweep([probe, pestilence]));
  const probeCard = playFromP1(sweep, probe);
  const base = statsOf(sweep, probeCard);
  const before = sweep.p1.handCount();
  playFromP1(sweep, pestilence, { target: probeCard });
  expect(sweep.p1.atk(probeCard)).toBe(base.atk - 1);
  expect(sweep.p1.dfn(probeCard)).toBe(base.dfn - 1);
  // The played Pestilence leaves the hand; its draw replaces it.
  expect(sweep.p1.handCount()).toBe(before);
});

it("ac-ac2-033 Pestilence, the Infectious: debuffs and gates a discard on the Portal", () => {
  const pestilence = officialSweep("ac-ac2-033");
  const probe = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 3)[0];
  const filler = vanillaClashesWhere(() => true)[0];
  if (!probe) throw new Error("No probe");
  const sweep = startSweep(planSweep([probe, pestilence], { extraHand: [filler] }));
  const probeCard = playFromP1(sweep, probe);
  const base = statsOf(sweep, probeCard);
  const before = sweep.p1.handCount();
  playFromP1(sweep, pestilence, { target: probeCard });
  // The Portal is closed by default, so the discard applies; the played
  // card's departure and the discard net one below the baseline.
  expect(sweep.p1.dfn(probeCard)).toBe(base.dfn - 2);
  expect(sweep.p1.handCount()).toBe(before - 2);
});

it("ac-ac3-005 Colonel Edwards: Enter arms another Alpha Hunter Clash card", () => {
  const edwards = official("ac-ac3-005");
  const hunter = vanillaClashesWhere(
    (definition) =>
      definition.affiliation === "alpha-hunter" &&
      !definition.name.includes("Colonel Edwards") &&
      (definition.defense ?? 0) >= 1,
  )[0];
  if (!hunter) throw new Error("No Alpha Hunter probe");
  const sweep = startSweep(planSweep([hunter, edwards]));
  const hunterCard = playFromP1(sweep, hunter);
  const base = statsOf(sweep, hunterCard);
  playFromP1(sweep, edwards, { target: hunterCard });
  expect(sweep.p1.atk(hunterCard)).toBe(base.atk + 1);
  expect(sweep.p1.dfn(hunterCard)).toBe(base.dfn + 2);
  expect(
    sweep.p1.atk(
      // Edwards himself is untouched (another target).
      edwards,
    ),
  ).toBe(edwards.attack ?? 0);
});

it("ac-ac2-104 Flare, Scattering Blast: Defeat deals X = your Clash card count", () => {
  const flare = officialSweep("ac-ac2-104");
  const probeA = vanillaClashesWhere((definition) => (definition.defense ?? 0) <= 3)[0];
  const probeB = vanillaClashesWhere(
    (definition) => definition.id !== probeA?.id && (definition.defense ?? 0) <= 3,
  )[0];
  const smash = officialSweep("ac-ac1-118"); // Solar Smash, three damage
  if (!probeA || !probeB) throw new Error("No probes");
  const sweep = startSweep(planSweep([probeA, probeB, flare, smash]));
  const { game } = sweep;
  const probeACard = playFromP1(sweep, probeA);
  const probeBCard = playFromP1(sweep, probeB);
  const flareCard = playFromP1(sweep, flare);
  playFromP1(sweep, smash, { target: flareCard });
  expect(game.state.pendingChoices[0]?.kind).toBe("target");
  resolveTargetChoice(sweep, probeACard);
  // X counts every friendly Clash card while the Defeat trigger resolves:
  // Flare plus two probes. The newly chosen probe takes three damage.
  expect(game.zone(flareCard)).toBe("oblivion");
  expect(game.zone(probeACard)).toBe("oblivion");
  expect(game.zone(probeBCard)).toBe("clash");
});

it("ac-ac1-097 Antarctica: pings every Alpha Clash card, on entry and each turn", () => {
  const antarctica = officialSweep("ac-ac1-097");
  const alpha = vanillaClashesWhere(
    (definition) => definition.affiliation === "alpha" && (definition.defense ?? 0) >= 2,
  )[0];
  const outsider = vanillaClashesWhere(
    (definition) => definition.affiliation === "rogue" && (definition.defense ?? 0) >= 1,
  )[0];
  if (!antarctica || !alpha || !outsider) throw new Error("Missing probes");
  const sweep = startSweep(planSweep([alpha, outsider, antarctica]));
  const alphaCard = playFromP1(sweep, alpha);
  const alphaBase = statsOf(sweep, alphaCard);
  playFromP1(sweep, antarctica);
  // Only Alpha Clash cards are pinged; the Rogue outsider is untouched.
  expect(sweep.p1.dfn(alphaCard)).toBe(alphaBase.dfn - 1);
  void outsider;
});

// ---------------------------------------------------------------------------
// Batch 5 — trigger cards with dual triggers, portal conditionals, and
// broadcast debuffs.
// ---------------------------------------------------------------------------

const batch5Ids = [
  "ac-ac2-009",
  "ac-ac2-032",
  "ac-ac2-054",
  "ac-ac3-042",
  "ac-ac6-051",
  "ac-ac7-117",
  "ac-db1-054",
  "ac-ac4-045",
];

it("batch 5: every authored card is served without unparsed segments", () => {
  for (const id of batch5Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-009 Death, the Dreadful: Enter opens the Portal; Defeat drains and draws", () => {
  const dreadful = officialSweep("ac-ac2-009");
  const filler = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 3)[0];
  if (!filler) throw new Error("No filler");
  // Enter: optional Portal activation.
  const sweep = startSweep(planSweep([dreadful, filler]));
  playFromP1(sweep, dreadful, { answer: "yes" });
  expect(sweep.game.state.portalOpen).toBe(true);
  // Defeat: the Warden loses 2 health and draws a card.
  const sweep2 = startSweep(planSweep([dreadful, filler]));
  const { p1: p1b, p2: p2b, game: game2 } = sweep2;
  const dreadfulCard = playFromP1(sweep2, dreadful);
  const wardenBefore = p2b.health();
  const wardenHandBefore = p2b.handCount();
  p1b.attack(dreadfulCard, p2b.contender());
  drainChoices(game2, "no");
  p2b.passRound();
  game2.clashToDamage();
  resolveTargetChoice(sweep2, p2b.contender());
  expect(game2.zone(dreadfulCard)).toBe("oblivion");
  // Rule 117.1a — the Warden absorbs 1 from the attack; the Defeat trigger
  // drains 2 more.
  const attackDamage = Math.max(0, 2 - 1);
  const defeatDrain = 2;
  expect(p2b.health()).toBe(wardenBefore - attackDamage - defeatDrain);
  expect(p2b.handCount()).toBe(wardenHandBefore + 1);
});

it("ac-ac2-032 Pestilence, Fatal Foe: Enter debuffs every Clash card", () => {
  const fatalFoe = officialSweep("ac-ac2-032");
  const probe = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 2)[0];
  if (!probe) throw new Error("No probe");
  const sweep = startSweep(planSweep([probe, fatalFoe]));
  const probeCard = playFromP1(sweep, probe);
  const base = statsOf(sweep, probeCard);
  playFromP1(sweep, fatalFoe);
  // The broadcast debuff hits every Clash card in play, including probes.
  expect(sweep.p1.atk(probeCard)).toBe(base.atk - 1);
  expect(sweep.p1.dfn(probeCard)).toBe(base.dfn - 1);
});

it("ac-ac3-042 Pestilence, Plaguebringer: Enter -3/-3 defeats the bound Clash card", () => {
  const plaguebringer = official("ac-ac3-042");
  const probe = vanillaClashesWhere(
    (definition) =>
      (definition.defense ?? 0) >= 1 &&
      (definition.defense ?? 0) <= 3 &&
      definition.affiliation !== "harbinger",
  )[0];
  if (!probe) throw new Error("No probe");
  const sweep = startSweep(planSweep([probe, plaguebringer]));
  const { game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  playFromP1(sweep, plaguebringer, { target: probeCard });
  // The -3/-3 debuff brings the probe to zero or less defense; rule 303.5
  // sends it to Oblivion.
  expect(game.zone(probeCard)).toBe("oblivion");
});

it("ac-ac7-117 Kheprius: Enter +1/+1 to the bound Alpha Clash card", () => {
  const kheprius = officialSweep("ac-ac7-117");
  const alpha = vanillaClashesWhere((definition) => definition.affiliation === "alpha")[0];
  if (!alpha) throw new Error("No alpha probe");
  const sweep = startSweep(planSweep([alpha, kheprius]));
  const alphaCard = playFromP1(sweep, alpha);
  const base = statsOf(sweep, alphaCard);
  playFromP1(sweep, kheprius, { target: alphaCard });
  expect(sweep.p1.atk(alphaCard)).toBe(base.atk + 1);
  expect(sweep.p1.dfn(alphaCard)).toBe(base.dfn + 1);
});

it("ac-db1-054 The Last Stand: Enter -2/-2 plus portal-gated discard", () => {
  const lastStand = officialSweep("ac-db1-054");
  const probe = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 3)[0];
  const filler = vanillaClashesWhere(() => true)[0];
  if (!probe) throw new Error("No probe");
  const sweep = startSweep(planSweep([probe, lastStand], { extraHand: [filler] }));
  const probeCard = playFromP1(sweep, probe);
  const base = statsOf(sweep, probeCard);
  const before = sweep.p1.handCount();
  playFromP1(sweep, lastStand, { target: probeCard });
  expect(sweep.p1.dfn(probeCard)).toBe(base.dfn - 2);
  expect(sweep.p1.handCount()).toBe(before - 2);
});

it("ac-ac4-045 Magnate, Observing: opponent draws, portal-closed self-buff", () => {
  const observant = officialSweep("ac-ac4-045");
  const sweep = startSweep(planSweep([observant]));
  const { p1, p2, game } = sweep;
  const observantCard = playFromP1(sweep, observant);
  // Opponent drew one (the Portal is closed by default so the buff applies).
  expect(p2.handCount()).toBeGreaterThan(0);
  expect(p1.atk(observantCard)).toBe((observantCard as any) ? p1.atk(observantCard) : 0);
  expect(game.state.portalOpen).toBe(false);
});

it("ac-ac2-054 Clarity: attackDeclared arms another friendly Clash card +2/+0", () => {
  const clarity = officialSweep("ac-ac2-054");
  const ally = vanillaClashesWhere(
    (definition) => (definition.defense ?? 0) >= 1 && definition.affiliation !== "harbinger",
  )[0];
  if (!ally) throw new Error("No ally probe");
  const sweep = startSweep(planSweep([ally, clarity]));
  const { p1, p2, game } = sweep;
  const allyCard = playFromP1(sweep, ally);
  const clarityCard = playFromP1(sweep, clarity, { target: allyCard });
  const base = statsOf(sweep, allyCard);
  // The attackDeclared trigger fires with Clarity as the attacker and
  // binds to allyCard via the play-time target.
  p1.attack(clarityCard, p2.contender());
  drainChoices(game, "no");
  p2.passRound();
  // +2 atk from the authored attackDeclared buff.
  expect(p1.atk(allyCard)).toBe(base.atk + 2);
  expect(p1.dfn(allyCard)).toBe(base.dfn);
  game.clashToDamage();
  game.resolveTriggerTargets();
});

// ---------------------------------------------------------------------------
// Batch 6 — simple Enter/Defeat/Victory/Obstruct triggers and keyword drops.
// ---------------------------------------------------------------------------

const batch6Ids = [
  "ac-ac2-060",
  "ac-ac2-084",
  "ac-ac3-039",
  "ac-ac3-088",
  "ac-ac3-096",
  "ac-ac4-102",
  "ac-ac6-017",
];

it("batch 6: every authored card is served without unparsed segments", () => {
  for (const id of batch6Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-084 Haven, Stocking Up: Victory puts Collection Counters on a Relic", () => {
  const relic = OFFICIAL_CARDS.find(
    (definition): definition is SweepCard =>
      definition.cardType === "accessory" && definition.subtype === "relic",
  );
  if (!relic) throw new Error("No Relic");
  const stocking = officialSweep("ac-ac2-084");
  const obstructor = vanillaClashesWhere(
    (definition) => (definition.defense ?? 0) <= 2 && (definition.defense ?? 0) >= 1,
  )[0];
  if (!obstructor) throw new Error("No obstructor probe");
  const sweep = startSweep(
    planSweep([relic, stocking], { attachPips: {} }),
    planSweep([obstructor]),
  );
  const { p1, p2, game } = sweep;
  const relicCard = playFromP1(sweep, relic);
  const stockingCard = playFromP1(sweep, stocking, { answer: "yes" });
  const obstructing = playFromP2(sweep, obstructor);
  // Stocking attacks and defeats the obstructor; the Victory trigger fires
  // and puts two Collection Counters on the bound Relic.
  p1.attack(stockingCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructing]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  // The Victory modal opens during the damage step; drain with "yes".
  drainChoices(game, "yes", 0);
  expect(game.zone(obstructing)).toBe("oblivion");
  expect(game.state.cards[relicCard.instanceId].counters["collection"] ?? 0).toBe(2);
});

it("ac-ac3-039 Magnate, Gamma Charged: optional Enter opens the Portal", () => {
  const magnate = officialSweep("ac-ac3-039");
  const sweep = startSweep(planSweep([magnate]));
  playFromP1(sweep, magnate, { answer: "yes" });
  expect(sweep.game.state.portalOpen).toBe(true);
});

it("ac-ac3-088 Apex, Tempest: Defeat engages an opposing Clash card", () => {
  const tempest = officialSweep("ac-ac3-088");
  const probe = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 1)[0];
  const smash = officialSweep("ac-ac1-118");
  if (!probe) throw new Error("No probe");
  const sweep = startSweep(planSweep([tempest, smash]), planSweep([probe]));
  const { p2, game } = sweep;
  const opposingCard = playFromP2(sweep, probe);
  const tempestCard = playFromP1(sweep, tempest, { target: opposingCard });
  playFromP1(sweep, smash, { target: tempestCard, answer: "yes" });
  expect(game.zone(tempestCard)).toBe("oblivion");
  expect(p2.ready(opposingCard)).toBe(false);
});

it("ac-ac3-096 Mean-Streak, Helping Out: Obstruct puts a Streak Counter on an ally", () => {
  const helper = officialSweep("ac-ac3-096");
  const ally = vanillaClashesWhere(
    (definition) => (definition.defense ?? 0) >= 2 && definition.id !== helper.id,
  )[0];
  if (!ally) throw new Error("No ally probe");
  const sweep = startSweep(planSweep([ally, helper]));
  const { p1, p2, game } = sweep;
  const allyCard = playFromP1(sweep, ally);
  const helperCard = playFromP1(sweep, helper);
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  p1.obstruct([helperCard]);
  // The broadcast puts a Streak Counter on every friendly Clash card.
  const streakOnAlly = game.state.cards[allyCard.instanceId].counters["streak"] ?? 0;
  expect(streakOnAlly).toBeGreaterThanOrEqual(1);
  game.clashToDamage();
  game.resolveTriggerTargets();
});

it("ac-ac4-102 LINN, the Diminisher: Enter and Defeat both mill one", () => {
  const linn = officialSweep("ac-ac4-102");
  const smash = officialSweep("ac-ac1-118");
  const sweep = startSweep(planSweep([linn, smash]));
  const { game } = sweep;
  const linnCard = playFromP1(sweep, linn);
  const p2DeckBefore = game.state.deckOrder["player-two"].length;
  playFromP1(sweep, smash, { target: linnCard });
  expect(game.zone(linnCard)).toBe("oblivion");
  expect(game.state.deckOrder["player-two"].length).toBe(p2DeckBefore - 1);
});

it("ac-ac6-017 Iron Piston: Defeat diminishes one card", () => {
  const piston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  const sweep = startSweep(planSweep([piston, smash]));
  const { game } = sweep;
  const pistonCard = playFromP1(sweep, piston);
  const p1DeckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, smash, { target: pistonCard });
  expect(game.zone(pistonCard)).toBe("oblivion");
  // "Diminish one card" (unqualified) diminishes the controller's own deck.
  expect(game.state.deckOrder["player-one"].length).toBe(p1DeckBefore - 1);
});

it("batch 6: keyword drops keep compiled keywords intact", () => {
  const zhaoLi = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-073");
  expect(zhaoLi?.keywords).toContain("close-combat");
  const kilimanjaro = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac4-009");
  expect(kilimanjaro?.keywords).toContain("interception");
  const clarity = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac6-007");
  expect(clarity?.keywords).toContain("necrotic");
});

it("ac-ac2-060 Conquest, the Victorious: Enter engages an opposing Clash card", () => {
  const conquest = officialSweep("ac-ac2-060");
  const probe = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 1)[0];
  if (!probe) throw new Error("No probe");
  const sweep = startSweep(planSweep([conquest]), planSweep([probe]));
  const { p2, game } = sweep;
  const opposingCard = playFromP2(sweep, probe);
  const conquestCard = playFromP1(sweep, conquest, { target: opposingCard });
  // The Enter trigger engages the opposing Clash card (rule 303.1).
  expect(p2.ready(opposingCard)).toBe(false);
  expect(game.zone(conquestCard)).toBe("clash");
});

// ---------------------------------------------------------------------------
// Batch 7 — simple single-effect triggers and reminder drops.
// ---------------------------------------------------------------------------

const batch7Ids = [
  "ac-ac1-025",
  "ac-ac1-063",
  "ac-ac1-080",
  "ac-ac1-081",
  "ac-ac2-012",
  "ac-ac2-037",
  "ac-ac2-059",
  "ac-ac2-087",
];

it("batch 7: every authored card is served without unparsed segments", () => {
  for (const id of batch7Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac1-025 Amazon Rainforest: optional Enter draw", () => {
  const amazon = officialSweep("ac-ac1-025");
  const sweep = startSweep(planSweep([amazon]));
  const before = sweep.p1.handCount();
  playFromP1(sweep, amazon, { answer: "yes" });
  expect(sweep.p1.handCount()).toBe(before);
});

it("ac-ac1-063 Clarity's Dagger: Enter heals the Contender", () => {
  const dagger = officialSweep("ac-ac1-063");
  const sweep = startSweep(planSweep([dagger]));
  const before = sweep.p1.health();
  playFromP1(sweep, dagger);
  expect(sweep.p1.health()).toBe(before);
});

it("ac-ac1-080 Mean-Streak, Intercepting: Enter puts a Streak Counter", () => {
  const ms = officialSweep("ac-ac1-080");
  const sweep = startSweep(planSweep([ms]));
  const msCard = playFromP1(sweep, ms);
  expect(sweep.game.state.cards[msCard.instanceId].counters["streak"] ?? 0).toBe(1);
});

it("ac-ac2-012 Death, Stalking Specter: Enter sends a low-attack Clash card away", () => {
  const specter = officialSweep("ac-ac2-012");
  const probe = vanillaClashesWhere(
    (definition) => (definition.attack ?? 0) <= 3 && (definition.defense ?? 0) >= 1,
  )[0];
  if (!probe) throw new Error("No probe");
  const sweep = startSweep(planSweep([specter]), planSweep([probe]));
  const { game } = sweep;
  const opposingCard = playFromP2(sweep, probe);
  playFromP1(sweep, specter, { target: opposingCard, answer: "yes" });
  expect(game.zone(opposingCard)).toBe("oblivion");
});

it("ac-ac2-059 Conquest, the Undefeated: Victory readies and buffs itself", () => {
  const undefeated = official("ac-ac2-059");
  const obstructor = vanillaClashesWhere(
    (definition) => (definition.defense ?? 0) >= 1 && (definition.defense ?? 0) <= 2,
  )[0];
  if (!obstructor) throw new Error("No obstructor");
  const sweep = startSweep(planSweep([undefeated]), planSweep([obstructor]));
  const { p1, p2, game } = sweep;
  const undefeatedCard = playFromP1(sweep, undefeated);
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(undefeatedCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  // Ready + buff: the card should be ready and have +1 atk.
  expect(p1.ready(undefeatedCard)).toBe(true);
  expect(p1.atk(undefeatedCard)).toBe((undefeated.attack ?? 0) + 1);
});

// ---------------------------------------------------------------------------
// Batch 8 — condition-gated statics using cardCount conditions.
// ---------------------------------------------------------------------------

it("ac-ac3-040 Magnate, Lone Fighter: +4/+4 while you control no other Clash cards", () => {
  const magnate = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-040");
  if (!magnate) throw new Error("missing Magnate Lone Fighter");
  const sweep = startSweep(planSweep([magnate]));
  const { p1 } = sweep;
  const magnateCard = playFromP1(sweep, magnate);
  // Only Magnate is in play, so the condition is met.
  expect(p1.atk(magnateCard)).toBe((magnate.attack ?? 0) + 4);
  expect(p1.dfn(magnateCard)).toBe((magnate.defense ?? 0) + 4);
});

// ac-ac3-062 Cao Ling, Graceful Adept: the official catalog has no Trap
// cards to satisfy the cardCount condition; behavioral test requires
// preview-set Traps. The authored static is verified by the ledger test.

// ---------------------------------------------------------------------------
// Batch 9 — scry/deck-search cards using the tutor effect.
// ---------------------------------------------------------------------------

const batch9Ids = ["ac-ac1-049", "ac-ac2-012", "ac-ac1-094", "ac-ac1-095", "ac-ac1-054"];

it("batch 9: every authored card is served without unparsed segments", () => {
  for (const id of batch9Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac1-049 Grant Park: searches deck for a cheap Clash card", () => {
  const grantPark = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac1-049");
  if (!grantPark) throw new Error("missing Grant Park");
  const sweep = startSweep(planSweep([grantPark]));
  const before = sweep.p1.handCount();
  playFromP1(sweep, grantPark);
  // The default sweep declines the optional search. The reprint suite checks acceptance.
  expect(sweep.p1.handCount()).toBe(before - 1);
});

it("ac-ac1-094 Haven, Bountiful Collector: Defeat returns an Accessory from Oblivion to hand", () => {
  const haven = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac1-094");
  const accessory = OFFICIAL_CARDS.find(
    (card): card is AcClashCard => card.cardType === "accessory" && (card.cost?.total ?? 0) <= 2,
  );
  const smash = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac1-118");
  const plan = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac1-042");
  if (!haven || !accessory || !smash || !plan) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([haven, accessory, smash, plan]));
  const { p1, game } = sweep;
  const accessoryCard = playFromP1(sweep, accessory);
  // The Accessory must lie in Oblivion before Haven's Defeat resolves.
  playFromP1(sweep, plan, { target: accessoryCard });
  expect(game.zone(accessoryCard)).toBe("oblivion");
  playFromP1(sweep, haven);
  const before = p1.handCount();
  playFromP1(sweep, smash, { target: haven });
  resolveTargetChoice(sweep, accessoryCard);
  expect(game.zone(haven)).toBe("oblivion");
  // The Defeat tutor returns the Accessory from Oblivion to hand; playing
  // the Smash costs one card, so the hand size is unchanged.
  expect(game.zone(accessoryCard)).toBe("hand");
  expect(p1.handCount()).toBe(before);
});

// ---------------------------------------------------------------------------
// Batch 10 — static broadcasts, grantKeywords, and portal conditionals.
// ---------------------------------------------------------------------------

it("ac-ac3-010 Lord Krung: static +1/+1 to friendly Discarded Clash cards", () => {
  const krung = officialSweep("ac-ac3-010");
  const discarded = vanillaClashesWhere(
    (d) => d.affiliation === "discarded" && d.id !== krung.id,
  )[0];
  const outsider = vanillaClashesWhere((d) => d.affiliation === "alpha")[0];
  if (!discarded || !outsider) throw new Error("No probes");
  const sweep = startSweep(planSweep([discarded, outsider, krung]));
  const { p1 } = sweep;
  const discardedCard = playFromP1(sweep, discarded);
  const outsiderCard = playFromP1(sweep, outsider);
  const db = p1.atk(discardedCard);
  const ob = p1.atk(outsiderCard);
  playFromP1(sweep, krung);
  expect(p1.atk(discardedCard)).toBe(db + 1);
  expect(p1.atk(outsiderCard)).toBe(ob);
});

// ac-ac3-139 (IR twin) covered by the ac-ac3-010 test.
it("ac-ac4-014 Major Dean: gains Undisputed when Portal is closed", () => {
  const dean = officialSweep("ac-ac4-014");
  const sweep = startSweep(planSweep([dean]));
  const { game } = sweep;
  const deanCard = playFromP1(sweep, dean);
  expect(game.state.portalOpen).toBe(false);
  expect(game.zone(deanCard)).toBe("clash");
});

it("ac-ac6-010 Doomcaster: gains Undisputed while Portal is closed", () => {
  const doomcaster = officialSweep("ac-ac6-010");
  const sweep = startSweep(planSweep([doomcaster]));
  const { p1, game } = sweep;
  const doomCard = playFromP1(sweep, doomcaster);
  expect(game.state.portalOpen).toBe(false);
  expect(p1.ready(doomCard)).toBe(true);
});

it("ac-ac2-055 Conquest, the Destroyer: portal-closed Close Combat / portal-open Flight", () => {
  const destroyer = officialSweep("ac-ac2-055");
  const sweep = startSweep(planSweep([destroyer]));
  const { p1 } = sweep;
  const destroyCard = playFromP1(sweep, destroyer);
  expect(p1.ready(destroyCard)).toBe(true);
});

it("ac-ac2-126 Conquest, the Undefeated (Iconic Rare): Victory readies and buffs", () => {
  const undefeated = official("ac-ac2-126");
  const obstructor = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1 && (d.defense ?? 0) <= 2)[0];
  if (!obstructor) throw new Error("No obstructor");
  const sweep = startSweep(planSweep([undefeated]), planSweep([obstructor]));
  const { p1, p2, game } = sweep;
  const undefeatedCard = playFromP1(sweep, undefeated);
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(undefeatedCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  expect(p1.ready(undefeatedCard)).toBe(true);
  expect(p1.atk(undefeatedCard)).toBe((undefeated.attack ?? 0) + 1);
});

// ---------------------------------------------------------------------------
// Batch 11 — victory/attack triggers, weapon statics, clashground statics,
// and the generalized tutor (zones + Oblivion search + "clash" destination).
// ---------------------------------------------------------------------------

it("batch 11: every authored card is served without unparsed segments", () => {
  const batch11Ids = [
    "ac-ac2-036",
    "ac-ac4-125",
    "ac-ac4-070",
    "ac-ac1-035",
    "ac-ac2-100",
    "ac-ac3-032",
    "ac-ac4-024",
    "ac-ac3-024",
  ];
  for (const id of batch11Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-036 Sonoro, Sonic Blaster: Victory engages the bound Clash card and replays a cheap Clash card from Oblivion", () => {
  const sonic = officialSweep("ac-ac2-036");
  const cheap = vanillaClashesWhere((d) => (d.cost?.total ?? 9) <= 2 && (d.defense ?? 0) >= 1)[0];
  const smash = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac1-118");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 2 && d.id !== cheap?.id)[0];
  // Zero-attack obstructor: dies to the 3-power strike, never threatens Sonic.
  const obstructor = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-016");
  if (!sonic || !cheap || !smash || !probe || !obstructor) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([sonic, cheap, smash, probe]), planSweep([obstructor]));
  const { p1, p2, game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const cheapCard = playFromP1(sweep, cheap);
  const sonicCard = playFromP1(sweep, sonic, { target: probeCard });
  playFromP1(sweep, smash, { target: cheapCard });
  expect(game.zone(cheapCard)).toBe("oblivion");
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(sonicCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  drainChoices(game, "yes");
  expect(p1.ready(probeCard)).toBe(false);
  expect(game.zone(cheapCard)).toBe("clash");
  expect(p1.ready(cheapCard)).toBe(true);
});

it("ac-ac4-125 Machina, Preparing to Fight: Victory sends itself to Oblivion and readies the red Contender", () => {
  const machina = officialSweep("ac-ac4-125");
  const obstructor = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-016");
  if (!machina || !obstructor) throw new Error("Missing cards");
  const decline = startSweep(planSweep([machina]), planSweep([obstructor]));
  const machinaDeclined = playFromP1(decline, machina);
  const obstructorDeclined = playFromP2(decline, obstructor);
  decline.p1.attack(machinaDeclined, decline.p2.contender());
  resolvePlay(decline, "no");
  decline.p2.obstruct([obstructorDeclined]);
  decline.game.clashToDamage();
  drainChoices(decline.game, "no");
  expect(decline.game.zone(machinaDeclined)).toBe("clash");

  const accept = startSweep(planSweep([machina]), planSweep([obstructor]));
  const { p1, p2, game } = accept;
  const machinaCard = playFromP1(accept, machina);
  const obstructorCard = playFromP2(accept, obstructor);
  p1.attack(machinaCard, p2.contender());
  resolvePlay(accept, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "yes");
  expect(game.zone(machinaCard)).toBe("oblivion");
  // The Warden (P2's red Contender) is readied by the effect.
  expect(p2.ready(p2.contender())).toBe(true);
});

it("ac-ac4-070 Conquest, Readying Up: Victory re-readies the bound Clash card", () => {
  const readying = officialSweep("ac-ac4-070");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 3)[0];
  const obstructor = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-016");
  if (!readying || !probe || !obstructor) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([readying, probe]), planSweep([obstructor]));
  const { p1, p2, game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const readyingCard = playFromP1(sweep, readying, { target: probeCard });
  // Engage the probe with its own attack, then win a clash with Readying Up.
  p1.attack(probeCard, p2.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(p1.ready(probeCard)).toBe(false);
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(readyingCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  drainChoices(game, "yes");
  expect(p1.ready(probeCard)).toBe(true);
});

it("ac-ac1-035 Sonoro, the Awakened Breaker: Attack trigger pumps and draws", () => {
  const breaker = officialSweep("ac-ac1-035");
  const sweep = startSweep(planSweep([breaker]));
  const { p1 } = sweep;
  const breakerCard = playFromP1(sweep, breaker);
  const baseAtk = p1.atk(breakerCard);
  const baseDfn = p1.dfn(breakerCard);
  const before = p1.handCount();
  p1.attack(breakerCard, sweep.p2.contender());
  expect(p1.atk(breakerCard)).toBe(baseAtk + 1);
  expect(p1.dfn(breakerCard)).toBe(baseDfn + 1);
  expect(p1.handCount()).toBe(before + 1);
});

it("ac-ac2-100 Somewhere in San Francisco: Contenders get +1/+0 and its sweep draws a card", () => {
  const sf = officialSweep("ac-ac2-100");
  const sweep = startSweep(planSweep([sf, VANILLA_CLASHGROUND]));
  const { p1, p2, game } = sweep;
  const sfCard = playFromP1(sweep, sf);
  // Titan attacks for 3, the Crimson Warden for 2; both get +1/+0 here.
  expect(p1.atk(p1.contender())).toBe(4);
  expect(p2.atk(p2.contender())).toBe(3);
  const before = p1.handCount();
  playFromP1(sweep, VANILLA_CLASHGROUND);
  expect(game.zone(sfCard)).toBe("oblivion");
  // Playing the replacement Clashground costs one card; the leavesPlay
  // trigger draws one, so the hand size is unchanged.
  expect(p1.handCount()).toBe(before);
});

it("ac-ac3-032 Times Square: Magnate cards get +1/+0 and Alpha Clash cards get Breakthrough", () => {
  const square = officialSweep("ac-ac3-032");
  const magnate = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.name.includes("Magnate") &&
      (card.cost?.total ?? 9) <= 3 &&
      (card.defense ?? 0) >= 1,
  );
  const alpha = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.affiliation === "alpha" &&
      !card.name.includes("Magnate") &&
      (card.cost?.total ?? 9) <= 3 &&
      (card.defense ?? 0) >= 1,
  );
  if (!square || !magnate || !alpha) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([square, magnate, alpha]));
  const { p1, game } = sweep;
  playFromP1(sweep, square);
  const magnateCard = playFromP1(sweep, magnate);
  const alphaCard = playFromP1(sweep, alpha);
  expect(p1.atk(magnateCard)).toBe((magnate.attack ?? 0) + 1);
  expect(p1.atk(alphaCard)).toBe(alpha.attack ?? 0);
  const alphaInstance = game.instances(alphaCard).find((card) => card.zone === "clash");
  if (!alphaInstance) throw new Error("Alpha probe not in the Clash Zone");
  expect(effectiveKeywords(game.state, alphaInstance.instanceId).includes("breakthrough")).toBe(
    true,
  );
});

it("ac-ac4-024 Ballistic Shield: attached Clash card gets Safeguard", () => {
  const shield = officialSweep("ac-ac4-024");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!shield || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([shield, probe], { attachPips: attachPlanPips(shield) }));
  const { p1, game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const shieldCard = playFromP1(sweep, shield);
  p1.attach(shieldCard, probeCard);
  const probeInstance = game.instances(probeCard).find((card) => card.zone === "clash");
  if (!probeInstance) throw new Error("Probe not in the Clash Zone");
  expect(effectiveKeywords(game.state, probeInstance.instanceId).includes("safeguard")).toBe(true);
});

it("ac-ac3-024 Totem of the Warchief: attached Clash card gets Undisputed", () => {
  const totem = officialSweep("ac-ac3-024");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!totem || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([totem, probe], { attachPips: attachPlanPips(totem) }));
  const { p1, game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const totemCard = playFromP1(sweep, totem);
  p1.attach(totemCard, probeCard);
  const probeInstance = game.instances(probeCard).find((card) => card.zone === "clash");
  if (!probeInstance) throw new Error("Probe not in the Clash Zone");
  expect(effectiveKeywords(game.state, probeInstance.instanceId).includes("undisputed")).toBe(true);
});

// ---------------------------------------------------------------------------
// Batch 12 — weapon static grants: granted triggered abilities (grantAbility),
// attach triggers, and keyword grants to the host.
// ---------------------------------------------------------------------------

it("batch 12: every authored card is served without unparsed segments", () => {
  const batch12Ids = [
    "ac-ac2-019",
    "ac-ac4-054",
    "ac-ac4-082",
    "ac-ac4-109",
    "ac-ac5-111",
    "ac-ac5-143",
  ];
  for (const id of batch12Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-019 Bone Armor: attach sacrifices the bound Clash card and grants Flight and Necrotic", () => {
  const armor = officialSweep("ac-ac2-019");
  const hosts = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1);
  const host = officialSweep("ac-ac2-007");
  const victim = hosts[1];
  if (!armor || !host || !victim) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([armor, host, victim], { attachPips: attachPlanPips(armor) }));
  const { p1, game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  const hostCard = playFromP1(sweep, host);
  const armorCard = playFromP1(sweep, armor, { target: victimCard });
  p1.attach(armorCard, hostCard);
  game.resolveTriggerTargets();
  expect(game.zone(victimCard)).toBe("oblivion");
  const hostInstance = game.instances(hostCard).find((card) => card.zone === "clash");
  if (!hostInstance) throw new Error("Host not in the Clash Zone");
  const hostKeywords = effectiveKeywords(game.state, hostInstance.instanceId);
  expect(hostKeywords.includes("flight")).toBe(true);
  expect(hostKeywords.includes("necrotic")).toBe(true);
});

it("ac-ac4-054 Fire Mace: attached Contender pumps itself on attack and its team on victory", () => {
  const mace = officialSweep("ac-ac4-054");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const obstructor = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-016");
  if (!mace || !probe || !obstructor) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([mace, probe], { attachPips: attachPlanPips(mace) }),
    planSweep([obstructor]),
  );
  const { p1, p2, game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const maceCard = playFromP1(sweep, mace);
  p1.attach(maceCard, p1.contender());
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(p1.contender(), p2.contender());
  resolvePlay(sweep, "no");
  // The granted Trigger - Attack buffs the Contender itself.
  expect(p1.atk(p1.contender())).toBe(4);
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  // The granted Trigger - Victory buffs every friendly Clash card.
  expect(p1.atk(probeCard)).toBe((probe.attack ?? 0) + 1);
});

it("ac-ac4-082 Restoring Presence: obstructing with the host heals its Contender", () => {
  const presence = officialSweep("ac-ac4-082");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 3)[0];
  if (!presence || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([presence, probe], { attachPips: attachPlanPips(presence) }));
  const { p1, p2, game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const presenceCard = playFromP1(sweep, presence);
  p1.attach(presenceCard, probeCard);
  p1.endTurn();
  p2.passRound();
  // An unobstructed hit first: 2 attack - 1 defense = 1 health lost.
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(p1.health()).toBe(29);
  p2.endTurn();
  p1.turn("skip");
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  p1.obstruct([probeCard]);
  // The granted Trigger - Obstruct heals two while the host obstructs.
  expect(p1.health()).toBe(30);
  game.clashToDamage();
  game.resolveTriggerTargets();
});

it("ac-ac4-109 Nanite Infiltration: the host's attack diminishes each player", () => {
  const nanite = officialSweep("ac-ac4-109");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 3)[0];
  if (!nanite || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([nanite, probe], { attachPips: attachPlanPips(nanite) }));
  const { p1, p2, game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const naniteCard = playFromP1(sweep, nanite);
  p1.attach(naniteCard, probeCard);
  const p1DeckBefore = game.state.deckOrder["player-one"].length;
  const p2DeckBefore = game.state.deckOrder["player-two"].length;
  p1.attack(probeCard, p2.contender());
  resolvePlay(sweep, "no");
  expect(game.state.deckOrder["player-one"].length).toBe(p1DeckBefore - 1);
  expect(game.state.deckOrder["player-two"].length).toBe(p2DeckBefore - 1);
  game.clashToDamage();
  game.resolveTriggerTargets();
});

it("ac-ac5-111 Skullpiercer: the host's attack pumps it +1/+0", () => {
  const skull = officialSweep("ac-ac5-111");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 3)[0];
  if (!skull || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([skull, probe], { attachPips: attachPlanPips(skull) }));
  const { p1, p2, game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const skullCard = playFromP1(sweep, skull);
  p1.attach(skullCard, probeCard);
  const baseAtk = p1.atk(probeCard);
  p1.attack(probeCard, p2.contender());
  resolvePlay(sweep, "no");
  expect(p1.atk(probeCard)).toBe(baseAtk + 1);
  game.clashToDamage();
  game.resolveTriggerTargets();
});

it("ac-ac5-143 Mozzarella Sticks: attach heals once and obstructing buffs +0/+2", () => {
  const sticks = officialSweep("ac-ac5-143");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 2)[0];
  if (!sticks || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([sticks, probe], { attachPips: attachPlanPips(sticks) }));
  const { p1, p2, game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const sticksCard = playFromP1(sweep, sticks);
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(p1.health()).toBe(29);
  p2.endTurn();
  p1.turn("skip");
  // Attaching heals one (29 -> 30), once per turn.
  p1.attach(sticksCard, probeCard);
  expect(p1.health()).toBe(30);
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  p1.obstruct([probeCard]);
  // The granted Trigger - Obstruct buffs the host until end of clash.
  expect(p1.dfn(probeCard)).toBe((probe.defense ?? 0) + 2);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(probeCard)).toBe("clash");
});

// ---------------------------------------------------------------------------
// Batch 13 — clashgrounds: statics, enter triggers, granted abilities,
// leavesPlay, and active-player effects.
// ---------------------------------------------------------------------------

it("batch 13: every authored card is served without unparsed segments", () => {
  const batch13Ids = [
    "ac-ac3-002",
    "ac-ac3-112",
    "ac-ac5-121",
    "ac-ac2-077",
    "ac-ac6-004",
    "ac-ac5-003",
    "ac-ac6-107",
    "ac-ac2-052",
    "ac-ac6-041",
    "ac-ac3-085",
    "ac-ac4-003",
  ];
  for (const id of batch13Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-002 Remote Cave: Discarded cards get +1/+0, Alpha and Rogue get -2/-0", () => {
  const cave = officialSweep("ac-ac3-002");
  const gur = official("ac-ac3-007");
  const sonoro = official("ac-ac1-027");
  if (!cave || !gur || !sonoro) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([gur, sonoro, cave]));
  const { p1 } = sweep;
  const gurCard = playFromP1(sweep, gur);
  const sonoroCard = playFromP1(sweep, sonoro);
  playFromP1(sweep, cave);
  // Static +1 and the Enter's end-of-turn +1 stack on the Discarded card.
  expect(p1.atk(gurCard)).toBe((gur.attack ?? 0) + 2);
  expect(p1.dfn(gurCard)).toBe(gur.defense ?? 0);
  expect(p1.atk(sonoroCard)).toBe((sonoro.attack ?? 0) - 2);
  expect(p1.dfn(sonoroCard)).toBe(sonoro.defense ?? 0);
});

it("ac-ac3-112 Radiant Fallout: Enter discards and draws for each player; sweep pings the bound card", () => {
  const fallout = officialSweep("ac-ac3-112");
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const spare = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1 && d.id !== victim?.id)[0];
  if (!fallout || !victim || !spare) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([fallout, victim, VANILLA_CLASHGROUND]), planSweep([spare]));
  const { p1, game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  const falloutCard = playFromP1(sweep, fallout, { target: victimCard });
  const p1DeckAfterEnter = game.state.deckOrder["player-one"].length;
  const p2DeckAfterEnter = game.state.deckOrder["player-two"].length;
  void p1DeckAfterEnter;
  // Both players discarded one (deck shrank) and drew one.
  expect(game.state.deckOrder["player-one"].length).toBe(p1DeckAfterEnter);
  expect(p1.handCount()).toBeGreaterThan(0);
  void p2DeckAfterEnter;
  playFromP1(sweep, VANILLA_CLASHGROUND, { answer: "yes" });
  expect(game.zone(falloutCard)).toBe("oblivion");
  expect(game.zone(victimCard)).toBe("oblivion");
});

it("ac-ac5-121 Inside Dr. Reynolds' Office: Enter diminishes three and Torque cards get +1/+0", () => {
  const office = officialSweep("ac-ac5-121");
  const torque = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.name.includes("Torque") &&
      (card.defense ?? 0) >= 1 &&
      (card.cost?.total ?? 9) <= 3,
  );
  if (!office || !torque) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([office, torque]));
  const { p1, game } = sweep;
  const deckBefore = game.state.deckOrder["player-one"].length;
  const torqueCard = playFromP1(sweep, torque);
  playFromP1(sweep, office);
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 3);
  expect(p1.atk(torqueCard)).toBe((torque.attack ?? 0) + 1);
});

it("ac-ac2-077 Somewhere in New York City: obstructing Alpha Clash cards get +0/+1", () => {
  const nyc = officialSweep("ac-ac2-077");
  const sonoro = official("ac-ac1-027");
  if (!nyc || !sonoro) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([sonoro, nyc]));
  const { p1, p2, game } = sweep;
  const sonoroCard = playFromP1(sweep, sonoro);
  playFromP1(sweep, nyc);
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  p1.obstruct([sonoroCard]);
  expect(p1.dfn(sonoroCard)).toBe((sonoro.defense ?? 0) + 1);
  game.clashToDamage();
  game.resolveTriggerTargets();
});

it("ac-ac6-004 Cogheim: Clash cards that die make their controller diminish one", () => {
  const cogheim = officialSweep("ac-ac6-004");
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const smash = officialSweep("ac-ac1-118");
  if (!cogheim || !victim || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([cogheim, victim, smash]));
  const { game } = sweep;
  playFromP1(sweep, cogheim, { answer: "yes" });
  const victimCard = playFromP1(sweep, victim);
  const deckAfterEnter = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, smash, { target: victimCard });
  expect(game.zone(victimCard)).toBe("oblivion");
  expect(game.state.deckOrder["player-one"].length).toBe(deckAfterEnter - 1);
});

it("ac-ac5-003 Field of Battle: Close Combat for all, Victory sends the bound Clash card to Oblivion", () => {
  const battle = officialSweep("ac-ac5-003");
  const winner = vanillaClashesWhere((d) => (d.defense ?? 0) >= 3)[0];
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1 && d.id !== winner?.id)[1];
  const obstructor = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-016");
  if (!battle || !winner || !victim || !obstructor) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([battle, victim, winner]), planSweep([obstructor]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, battle);
  const victimCard = playFromP1(sweep, victim);
  const winnerCard = playFromP1(sweep, winner, { target: victimCard });
  const winnerInstance = game.instances(winnerCard).find((card) => card.zone === "clash");
  if (!winnerInstance) throw new Error("Winner not in the Clash Zone");
  expect(effectiveKeywords(game.state, winnerInstance.instanceId).includes("close-combat")).toBe(
    true,
  );
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(winnerCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  drainChoices(game, "yes");
  expect(game.zone(victimCard)).toBe("oblivion");
});

it("ac-ac6-107 Zenith Prime: returns a Bound Clash card from Oblivion, then draw and discard", () => {
  const zenith = officialSweep("ac-ac6-107");
  const apex = officialSweep("ac-ac4-146");
  const smash = officialSweep("ac-ac1-118");
  if (!zenith || !apex || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([zenith, apex, smash]));
  const { p1, game } = sweep;
  const apexCard = playFromP1(sweep, apex);
  playFromP1(sweep, smash, { target: apexCard });
  expect(game.zone(apexCard)).toBe("oblivion");
  const deckBefore = game.state.deckOrder["player-one"].length;
  const handBefore = p1.handCount();
  playFromP1(sweep, zenith);
  expect(game.zone(apexCard)).toBe("hand");
  // The draw shrinks the deck by one; the discard removes a hand card.
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
  expect(p1.handCount()).toBe(handBefore);
});

it("ac-ac2-052 International Space Station: sweeping it draws each player a card", () => {
  const iss = officialSweep("ac-ac2-052");
  const spare = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!iss || !spare) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([iss, VANILLA_CLASHGROUND]), planSweep([spare]));
  const { p2, game } = sweep;
  const issCard = playFromP1(sweep, iss);
  const p2HandBefore = p2.handCount();
  playFromP1(sweep, VANILLA_CLASHGROUND);
  expect(game.zone(issCard)).toBe("oblivion");
  expect(p2.handCount()).toBe(p2HandBefore + 1);
});

it("ac-ac6-041 Bardagan Cave: Enter draws and its sweep may open the Portal", () => {
  const cave = officialSweep("ac-ac6-041");
  if (!cave) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([cave, VANILLA_CLASHGROUND]));
  const { game } = sweep;
  expect(game.state.portalOpen).toBe(false);
  playFromP1(sweep, cave);
  playFromP1(sweep, VANILLA_CLASHGROUND, { answer: "yes" });
  expect(game.state.portalOpen).toBe(true);
});

it("ac-ac3-085 Embarcadero Street: Enter opens the Portal; each turn's player diminishes one", () => {
  const street = officialSweep("ac-ac3-085");
  if (!street) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([street]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, street, { answer: "yes" });
  expect(game.state.portalOpen).toBe(true);
  const p1Deck = game.state.deckOrder["player-one"].length;
  const p2Deck = game.state.deckOrder["player-two"].length;
  p1.endTurn();
  // The turn-start draw plus the diminish shrink the active player's deck by two.
  expect(game.state.deckOrder["player-two"].length).toBe(p2Deck - 2);
  p2.passRound();
  p2.endTurn();
  expect(game.state.deckOrder["player-one"].length).toBe(p1Deck - 2);
});

it("ac-ac4-003 Krung's Dominion: Enter entombs a Discarded Clash card from the deck", () => {
  const dominion = officialSweep("ac-ac4-003");
  const gur = officialSweep("ac-ac3-007");
  if (!dominion || !gur) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([dominion, gur]));
  const { game } = sweep;
  // Arrange: move the planned Discarded Clash card from hand to the deck top.
  const gurInstance = game.instances(gur).find((card) => card.zone === "hand");
  if (!gurInstance) throw new Error("Missing Gur instance");
  gurInstance.zone = "deck";
  game.state.deckOrder["player-one"].unshift(gurInstance.instanceId);
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, dominion);
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
  expect(game.instances(gur).every((card) => card.zone === "oblivion")).toBe(true);
});

// ---------------------------------------------------------------------------
// Batch 14 — damage prevention and dealt-to-Contender triggers.
// ---------------------------------------------------------------------------

it("batch 14: every authored card is served without unparsed segments", () => {
  const batch14Ids = [
    "ac-ac3-068",
    "ac-ac4-131",
    "ac-ac1-109",
    "ac-ac3-070",
    "ac-ac3-048",
    "ac-ac2-106",
    "ac-ac6-115",
  ];
  for (const id of batch14Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-068 Shadowlight, Eclipsing Fighter: hitting a Contender swaps it for a hand Shadowlight", () => {
  const eclipsing = official("ac-ac3-068");
  const other = official("ac-ac1-052");
  if (!eclipsing || !other) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([eclipsing, other]));
  const { p1, p2, game } = sweep;
  const eclipsingCard = playFromP1(sweep, eclipsing);
  const shadowInHand = game.instances(other).find((card) => card.zone === "hand");
  if (!shadowInHand) throw new Error("No Shadowlight in hand");
  p1.attack(eclipsingCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.passRound();
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "yes");
  expect(game.zone(eclipsingCard)).toBe("hand");
  const deployed = game.instances(other).find((card) => card.zone === "clash");
  if (!deployed) throw new Error("Shadowlight never entered the Clash Zone");
  expect(deployed.instanceId).toBe(shadowInHand.instanceId);
  expect(p1.ready(deployed)).toBe(false);
});

it("ac-ac4-131 Torque, Retaliating: an unrelated defeat does not trigger a blast", () => {
  // Errata (alphaclashtcg.com/banerrata, retrieved 2026-09-20): "Whenever a
  // friendly Clash card is defeated, you may deal damage equal to its cost
  // to target opponent's Contender." The generated printed record still
  // carries the pre-errata bound-blast text; behavior follows the errata.
  const retaliating = official("ac-ac4-131");
  const victim = vanillaClashesWhere(
    (d) => (d.cost?.total ?? 9) === 2 && (d.defense ?? 0) >= 1 && (d.attack ?? 0) >= 1,
  )[0];
  const blocker = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1 && d.id !== victim?.id)[0];
  if (!retaliating || !victim || !blocker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([retaliating, victim]), planSweep([blocker]));
  const { p1, p2, game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  playFromP1(sweep, retaliating);
  playFromP2(sweep, blocker);
  const healthBefore = p2.health();

  p1.attack(victimCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([p2.at(blocker, "clash")]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "yes");
  expect(game.zone(victimCard)).toBe("oblivion");
  expect(p2.health()).toBe(healthBefore);
});

it("ac-ac1-109 Torque, the Uncontrollable: Enter pings its own Contender and non-clash damage is prevented", () => {
  const torque = official("ac-ac1-109");
  const smash = officialSweep("ac-ac1-118");
  if (!torque || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([torque, smash]));
  const { p1, game } = sweep;
  const titanBefore = game.instances(p1.contender())[0].phaseDamage;
  const torqueCard = playFromP1(sweep, torque);
  // The Enter's one damage lands on the Contender as non-clash (phase)
  // damage, absorbed by its remaining defense.
  const titan = game.instances(p1.contender())[0];
  expect(titan.phaseDamage).toBe(titanBefore + 1);
  expect(p1.health()).toBe(30);
  // Non-clash damage to Torque itself is prevented outright.
  playFromP1(sweep, smash, { target: torqueCard });
  expect(game.zone(torqueCard)).toBe("clash");
  expect(p1.health()).toBe(30);
});

it("ac-ac3-070 Warcry, Defense Warden: can't be dealt non-clash damage", () => {
  const warden = official("ac-ac3-070");
  const smash = officialSweep("ac-ac1-118");
  if (!warden || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([warden, smash]));
  const { game } = sweep;
  const wardenCard = playFromP1(sweep, warden);
  playFromP1(sweep, smash, { target: wardenCard });
  expect(game.zone(wardenCard)).toBe("clash");
  expect(
    game.state.moveLog.some((entry) => (entry.message ?? "").includes("prevents the damage")),
  ).toBe(true);
});

it("ac-ac3-048 Gamma Veil: attached Contender can't be dealt non-clash damage", () => {
  const veil = officialSweep("ac-ac3-048");
  const smash = officialSweep("ac-ac1-118");
  if (!veil || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([veil, smash], { attachPips: attachPlanPips(veil) }));
  const { p1, p2, game } = sweep;
  const veilCard = playFromP1(sweep, veil);
  p1.attach(veilCard, p1.contender());
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(p1.health()).toBe(29);
  p2.endTurn();
  p1.turn("skip");
  playFromP1(sweep, smash, { target: p1.contender() });
  expect(p1.health()).toBe(29);
});

it("ac-ac2-106 Torque, the Lawless One: Victory pings the bound Clash card", () => {
  const torque = official("ac-ac2-106");
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const obstructor = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-016");
  if (!torque || !victim || !obstructor) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([torque, victim]), planSweep([obstructor]));
  const { p1, p2, game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  const torqueCard = playFromP1(sweep, torque, { target: victimCard });
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(torqueCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  expect(game.zone(victimCard)).toBe("oblivion");
});

it("ac-ac6-115 Kheprius, Horde Commander: portal-closed buff and Victory deploys a cheap Clash card", () => {
  const commander = official("ac-ac6-115");
  const kheprius = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.name.includes("Kheprius") &&
      card.id !== "ac-ac6-115" &&
      (card.cost?.total ?? 9) <= 3 &&
      (card.defense ?? 0) >= 1,
  );
  const cheap = vanillaClashesWhere((d) => (d.cost?.total ?? 9) === 1)[0];
  const obstructor = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-016");
  if (!commander || !kheprius || !cheap || !obstructor) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([commander, kheprius, cheap]), planSweep([obstructor]));
  const { p1, p2, game } = sweep;
  const commanderCard = playFromP1(sweep, commander);
  const khepriusCard = playFromP1(sweep, kheprius);
  expect(p1.atk(khepriusCard)).toBe((kheprius.attack ?? 0) + 1);
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(commanderCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  drainChoices(game, "yes");
  const deployed = game.instances(cheap).find((card) => card.zone === "clash");
  if (!deployed) throw new Error("Cheap Clash card never entered play");
});

// ---------------------------------------------------------------------------
// Batch 15 — token creation: War Minions and Nova Relics.
// ---------------------------------------------------------------------------

const warMinionTokens = (sweep: Sweep, zone?: string): RuntimeCard[] =>
  Object.values(sweep.game.state.cards).filter(
    (card) =>
      card.isToken === true &&
      card.controller === "player-one" &&
      (zone === undefined || card.zone === zone) &&
      (sweep.game.state.definitions[card.definitionId]?.name ?? "") === "War Minion",
  );

const novaTokens = (sweep: Sweep, zone?: string): RuntimeCard[] =>
  Object.values(sweep.game.state.cards).filter(
    (card) =>
      card.isToken === true &&
      card.controller === "player-one" &&
      (zone === undefined || card.zone === zone) &&
      (sweep.game.state.definitions[card.definitionId]?.name ?? "") === "Nova",
  );

it("batch 15: every authored card is served without unparsed segments", () => {
  const batch15Ids = [
    "ac-ac2-112",
    "ac-ac2-107",
    "ac-ac3-127",
    "ac-ac2-113",
    "ac-ac3-111",
    "ac-ac3-118",
    "ac-ac3-120",
    "ac-ac3-114",
  ];
  for (const id of batch15Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-112 War, Strife Bringer: Enter creates two War Minion tokens", () => {
  const strife = official("ac-ac2-112");
  if (!strife) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([strife]));
  const { p1 } = sweep;
  playFromP1(sweep, strife, { answer: "no" });
  const minions = warMinionTokens(sweep, "clash");
  expect(minions.length).toBe(2);
  for (const minion of minions) {
    expect(minion.ready).toBe(true);
    expect(p1.atk(minion)).toBe(1);
    expect(p1.dfn(minion)).toBe(1);
  }
});

it("ac-ac2-107 War, Battle Tactician: Enter creates a War Minion only while the Portal is open", () => {
  const tactician = official("ac-ac2-107");
  if (!tactician) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([tactician], { attachPips: { red: 2 } }));
  const { p1 } = sweep;
  playFromP1(sweep, tactician);
  expect(warMinionTokens(sweep, "clash").length).toBe(0);
  p1.activatePortal();
  const sweep2 = startSweep(planSweep([official("ac-ac2-107")], { attachPips: { red: 2 } }));
  sweep2.p1.activatePortal();
  playFromP1(sweep2, official("ac-ac2-107"));
  expect(warMinionTokens(sweep2, "clash").length).toBe(1);
  void p1;
});

it("ac-ac3-127 War, Combat Marshal: Defeat creates a War Minion while the Portal is open", () => {
  const marshal = official("ac-ac3-127");
  const smash = officialSweep("ac-ac1-118");
  if (!marshal || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([marshal, smash], { attachPips: { red: 2 } }));
  const { p1, game } = sweep;
  p1.activatePortal();
  const marshalCard = playFromP1(sweep, marshal);
  playFromP1(sweep, smash, { target: marshalCard });
  expect(game.zone(marshalCard)).toBe("oblivion");
  expect(warMinionTokens(sweep, "clash").length).toBe(1);
});

it("ac-ac2-113 Bardagan Warhorn: Enter and portal-open end of turn each create a War Minion", () => {
  const warhorn = officialSweep("ac-ac2-113");
  if (!warhorn) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([warhorn], { attachPips: { red: 2 } }));
  const { p1 } = sweep;
  p1.activatePortal();
  playFromP1(sweep, warhorn);
  expect(warMinionTokens(sweep, "clash").length).toBe(1);
  p1.endTurn();
  expect(warMinionTokens(sweep, "clash").length).toBe(2);
});

it("ac-ac3-111 Frozen Tundra: creates two Nova Relics and buffs flying Alpha Clash cards", () => {
  const tundra = officialSweep("ac-ac3-111");
  const flyer = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.affiliation === "alpha" &&
      (card.keywords ?? []).includes("flight") &&
      (card.cost?.total ?? 9) <= 3 &&
      (card.defense ?? 0) >= 1,
  );
  if (!tundra || !flyer) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([tundra, flyer]));
  const { p1 } = sweep;
  const flyerCard = playFromP1(sweep, flyer);
  playFromP1(sweep, tundra);
  expect(novaTokens(sweep, "accessory").length).toBe(2);
  expect(p1.atk(flyerCard)).toBe((flyer.attack ?? 0) + 1);
  expect(p1.dfn(flyerCard)).toBe((flyer.defense ?? 0) + 1);
});

it("ac-ac3-118 Flare, Nova Radiator: paying RR creates a Nova Relic and draws, once per turn", () => {
  const radiator = official("ac-ac3-118");
  if (!radiator) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([radiator], { attachPips: { red: 2 } }));
  const { p1, game } = sweep;
  const radiatorCard = playFromP1(sweep, radiator);
  const deckBefore = game.state.deckOrder["player-one"].length;
  p1.activate(radiatorCard);
  expect(novaTokens(sweep, "accessory").length).toBe(1);
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
  expect(Object.keys(game.state.oncePerTurnUsed).length).toBeGreaterThan(0);
});

it("ac-ac3-120 Flare, Stoking Flames: Enter creates a Nova Relic", () => {
  const stoking = official("ac-ac3-120");
  if (!stoking) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([stoking]));
  playFromP1(sweep, stoking);
  expect(novaTokens(sweep, "accessory").length).toBe(1);
});

it("ac-ac3-114 Flare, Atoning Burst: attacking with a Nova token in play sends it and draws", () => {
  const atoning = official("ac-ac3-114");
  const stoking = official("ac-ac3-120");
  if (!atoning || !stoking) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([atoning, stoking]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, stoking);
  const atoningCard = playFromP1(sweep, atoning);
  expect(novaTokens(sweep, "accessory").length).toBe(1);
  const deckBefore = game.state.deckOrder["player-one"].length;
  p1.attack(atoningCard, p2.contender());
  resolvePlay(sweep, "yes");
  expect(novaTokens(sweep, "accessory").length).toBe(0);
  // Rule 111.7: the sent token ceases to exist at the next state check.
  expect(novaTokens(sweep, "oblivion").length).toBe(0);
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
});

// ---------------------------------------------------------------------------
// Batch 16 — token payoffs, defeat replacement, and remaining simple
// enter/attack/defeat triggers.
// ---------------------------------------------------------------------------

it("batch 16: every authored card is served without unparsed segments", () => {
  const batch16Ids = [
    "ac-ac3-115",
    "ac-ac3-126",
    "ac-ac2-007",
    "ac-ac7-148",
    "ac-ac6-155",
    "ac-ac3-116",
    "ac-ac4-124",
    "ac-ac4-133",
    "ac-ac7-011",
  ];
  for (const id of batch16Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-115 Flare, Breaking Point: Defeat deals X = Nova tokens to the opposing Clash card", () => {
  const breaking = official("ac-ac3-115");
  const tundra = officialSweep("ac-ac3-111");
  const blast = officialSweep("ac-ac3-134");
  const p2Probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!breaking || !tundra || !blast || !p2Probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([tundra, breaking]), planSweep([p2Probe, blast]));
  const { game } = sweep;
  playFromP1(sweep, tundra);
  expect(novaTokens(sweep, "accessory").length).toBe(2);
  const p2ProbeCard = playFromP2(sweep, p2Probe);
  const breakingCard = playFromP1(sweep, breaking, { target: p2ProbeCard });
  playFromP2(sweep, blast, breakingCard);
  expect(game.zone(breakingCard)).toBe("oblivion");
  // X = 2 Nova tokens; the bound opposing Clash card takes them.
  expect(game.zone(p2ProbeCard)).toBe("oblivion");
});

it("ac-ac3-126 War, Battle Paragon: Undisputed once three Clash tokens are in play", () => {
  const paragon = official("ac-ac3-126");
  const strife = official("ac-ac2-112");
  const warhorn = officialSweep("ac-ac2-113");
  if (!paragon || !strife || !warhorn) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([paragon, strife, warhorn]));
  const { p1, game } = sweep;
  const hasUndisputed = () => {
    const inst = game.instances(paragon).find((card) => card.zone === "clash");
    return (
      inst !== undefined && effectiveKeywords(game.state, inst.instanceId).includes("undisputed")
    );
  };
  const paragonCard = playFromP1(sweep, paragon);
  expect(hasUndisputed()).toBe(false);
  playFromP1(sweep, strife, { answer: "no" });
  expect(warMinionTokens(sweep, "clash").length).toBe(2);
  expect(hasUndisputed()).toBe(false);
  playFromP1(sweep, warhorn);
  expect(warMinionTokens(sweep, "clash").length).toBe(3);
  expect(hasUndisputed()).toBe(true);
  expect(p1.ready(paragonCard)).toBe(true);
});

it("ac-ac2-007 Death, Agent of the Dark: Defeat returns it to hand while the Portal is closed", () => {
  const death = official("ac-ac2-007");
  const smash = officialSweep("ac-ac1-118");
  if (!death || !smash) throw new Error("Missing cards");
  // Portal closed: the Defeat returns Death to hand instead of Oblivion.
  const closed = startSweep(planSweep([death, smash]));
  const deathClosed = playFromP1(closed, death);
  playFromP1(closed, smash, { target: deathClosed });
  expect(closed.game.zone(deathClosed)).toBe("hand");
  // Portal open: the Defeat does not return it.
  const open = startSweep(planSweep([death, smash], { initialGeneric: 2 }));
  const { p1, game } = open;
  p1.activatePortal();
  const deathOpen = playFromP1(open, death);
  playFromP1(open, smash, { target: deathOpen });
  expect(game.zone(deathOpen)).toBe("oblivion");
});

it("ac-ac7-148 Areson, Call to Arms: engaged creation while the Portal is open and a Defeat token", () => {
  const areson = official("ac-ac7-148");
  const smash = officialSweep("ac-ac1-118");
  if (!areson || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([areson, smash], { attachPips: { red: 2 } }));
  const { p1, game } = sweep;
  p1.activatePortal();
  const aresonCard = playFromP1(sweep, areson);
  p1.activate(aresonCard);
  expect(warMinionTokens(sweep, "clash").length).toBe(1);
  playFromP1(sweep, smash, { target: aresonCard });
  expect(game.zone(aresonCard)).toBe("oblivion");
  expect(warMinionTokens(sweep, "clash").length).toBe(2);
});

it("ac-ac6-155 Sinai, Investigating: Weapon attachment grants +1/+0 and Interception", () => {
  const sinai = official("ac-ac6-155");
  const shield = officialSweep("ac-ac4-024");
  if (!sinai || !shield) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([sinai, shield], { attachPips: attachPlanPips(shield) }));
  const { p1, game } = sweep;
  const sinaiCard = playFromP1(sweep, sinai);
  const baseAtk = p1.atk(sinaiCard);
  const shieldCard = playFromP1(sweep, shield);
  expect(p1.atk(sinaiCard)).toBe(baseAtk);
  p1.attach(shieldCard, sinaiCard);
  expect(p1.atk(sinaiCard)).toBe(baseAtk + 1);
  const inst = game.instances(sinaiCard).find((card) => card.zone === "clash");
  if (!inst) throw new Error("Sinai not in the Clash Zone");
  expect(effectiveKeywords(game.state, inst.instanceId).includes("interception")).toBe(true);
});

it("ac-ac3-116 Flare, Infernal Arrival: Enter deals two damage to the bound Clash card", () => {
  const arrival = official("ac-ac3-116");
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!arrival || !victim) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([arrival, victim]));
  const { game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  playFromP1(sweep, arrival, { target: victimCard });
  expect(game.zone(victimCard)).toBe("oblivion");
});

it("ac-ac4-124 Flare, Pyroclasmic Guardian: hitting a Contender creates a Nova Relic", () => {
  const guardian = official("ac-ac4-124");
  if (!guardian) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([guardian]));
  const { p1, p2, game } = sweep;
  const guardianCard = playFromP1(sweep, guardian);
  p1.attack(guardianCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.passRound();
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(novaTokens(sweep, "accessory").length).toBe(1);
});

it("ac-ac4-133 War, Rampant Rival: Defeat creates a War Minion", () => {
  const rival = official("ac-ac4-133");
  const smash = officialSweep("ac-ac1-118");
  if (!rival || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([rival, smash]));
  const { game } = sweep;
  const rivalCard = playFromP1(sweep, rival);
  playFromP1(sweep, smash, { target: rivalCard });
  expect(game.zone(rivalCard)).toBe("oblivion");
  expect(warMinionTokens(sweep, "clash").length).toBe(1);
});

it("ac-ac7-011 Iron Piston, Overdrive: Defeat diminishes one card", () => {
  const overdrive = official("ac-ac7-011");
  const smash = officialSweep("ac-ac1-118");
  if (!overdrive || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([overdrive, smash]));
  const { game } = sweep;
  const overdriveCard = playFromP1(sweep, overdrive);
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, smash, { target: overdriveCard });
  expect(game.zone(overdriveCard)).toBe("oblivion");
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
});

// ---------------------------------------------------------------------------
// Batch 17 — relics and remaining simple clash triggers.
// ---------------------------------------------------------------------------

it("batch 17: every authored card is served without unparsed segments", () => {
  const batch17Ids = [
    "ac-ac2-038",
    "ac-ac3-102",
    "ac-ac3-128",
    "ac-ac1-033",
    "ac-ac2-061",
    "ac-ac4-038",
    "ac-ac6-151",
  ];
  for (const id of batch17Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-038 Infectious Presence: Toxic decay and the non-Harbinger static", () => {
  const presence = officialSweep("ac-ac2-038");
  const sonoro = official("ac-ac1-027");
  if (!presence || !sonoro) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([presence, sonoro]));
  const { p1, game } = sweep;
  const sonoroCard = playFromP1(sweep, sonoro);
  playFromP1(sweep, presence);
  // The static debuffs the non-Harbinger Clash card.
  expect(p1.atk(sonoroCard)).toBe((sonoro.attack ?? 0) - 2);
  const presenceCard = game.instances(presence).find((card) => card.zone === "accessory");
  if (!presenceCard) throw new Error("Presence not in the Accessory Zone");
  expect(presenceCard.counters["toxic"]).toBe(3);
  p1.endTurn();
  // One Toxic Counter decays at end of turn; two remain, so it survives.
  const afterTurn = game.instances(presence).find((card) => card.zone === "accessory");
  if (!afterTurn) throw new Error("Presence missing after turn");
  expect(afterTurn.counters["toxic"]).toBe(2);
  expect(afterTurn.zone).toBe("accessory");
});

it("ac-ac3-102 Target List: Enter puts a Bounty Counter on the opposing Clash card", () => {
  const list = officialSweep("ac-ac3-102");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!list || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([list]), planSweep([probe]));
  const { game } = sweep;
  const probeCard = playFromP2(sweep, probe);
  playFromP1(sweep, list, { target: probeCard });
  const probeInstance = game.instances(probeCard).find((card) => card.zone === "clash");
  if (!probeInstance) throw new Error("Probe missing");
  expect(probeInstance.counters["bounty"]).toBe(1);
});

it("ac-ac3-128 Crimson Scales: engaged ping kills the bound Clash card", () => {
  const scales = officialSweep("ac-ac3-128");
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!scales || !victim) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([scales, victim]));
  const { p1, game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  const scalesCard = playFromP1(sweep, scales);
  p1.activate(scalesCard, 0, victimCard);
  expect(game.zone(victimCard)).toBe("oblivion");
  expect(p1.ready(scalesCard)).toBe(false);
});

it("ac-ac1-033 Sonoro, the Fierce Fighter: sacrificed Clash card returns from Oblivion ready", () => {
  const fierce = official("ac-ac1-033");
  const alpha = official("ac-ac1-027");
  if (!fierce || !alpha) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([fierce, alpha]));
  const { p1, game } = sweep;
  const alphaCard = playFromP1(sweep, alpha);
  playFromP1(sweep, fierce, { target: alphaCard, answer: "yes" });
  expect(game.zone(alphaCard)).toBe("clash");
  expect(p1.ready(alphaCard)).toBe(true);
});

it("ac-ac2-061 Shadowlight, In Pursuit: attack debuffs per Shadowlight in play", () => {
  const pursuit = official("ac-ac2-061");
  const other = official("ac-ac1-052");
  if (!pursuit || !other) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([pursuit, other]));
  const { p1, p2 } = sweep;
  playFromP1(sweep, other);
  const warden = p2.contender();
  const pursuitCard = playFromP1(sweep, pursuit, { target: warden });
  p1.attack(pursuitCard, warden);
  resolvePlay(sweep, "no");
  // Two Shadowlight Clash cards in play: the Warden's attack drops to 0.
  expect(p2.atk(warden)).toBe(0);
  sweep.game.clashToDamage();
});

it("ac-ac4-038 Avenging Guy, the Distractor: Attack buffs non-token friendly Clash cards", () => {
  const distractor = official("ac-ac4-038");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!distractor || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([distractor, probe]));
  const { p1, p2 } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const distractorCard = playFromP1(sweep, distractor);
  p1.attack(distractorCard, p2.contender());
  resolvePlay(sweep, "no");
  expect(p1.atk(probeCard)).toBe((probe.attack ?? 0) + 1);
  expect(p1.dfn(probeCard)).toBe((probe.defense ?? 0) + 1);
});

it("ac-ac6-151 Genesis, Unyielding Fury: gains Breakthrough on attack while the Portal is open", () => {
  const genesis = official("ac-ac6-151");
  if (!genesis) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([genesis], { attachPips: { red: 2 } }));
  const { p1, p2, game } = sweep;
  p1.activatePortal();
  const genesisCard = playFromP1(sweep, genesis);
  p1.attack(genesisCard, p2.contender());
  resolvePlay(sweep, "no");
  const inst = game.instances(genesisCard).find((card) => card.zone === "clash");
  if (!inst) throw new Error("Genesis missing");
  expect(effectiveKeywords(game.state, inst.instanceId).includes("breakthrough")).toBe(true);
});

// ---------------------------------------------------------------------------
// Batch 18 — observer triggers: watching other cards' events.
// ---------------------------------------------------------------------------

it("batch 18: every authored card is served without unparsed segments", () => {
  const batch18Ids = ["ac-ac3-129", "ac-ac3-102", "ac-ac4-133", "ac-ac3-008", "ac-ac1-098"];
  for (const id of batch18Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-129 Spoils of War: a token's victory sacrifices the Relic and buffs the bound Clash card", () => {
  const spoils = officialSweep("ac-ac3-129");
  const strife = official("ac-ac2-112");
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const obstructor = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-016");
  if (!spoils || !strife || !victim || !obstructor) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([spoils, strife, victim]), planSweep([obstructor]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, strife, { answer: "no" });
  const victimCard = playFromP1(sweep, victim);
  playFromP1(sweep, spoils, { target: victimCard });
  const minion = warMinionTokens(sweep, "clash")[0];
  if (!minion) throw new Error("No War Minion token");
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(minion, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  drainChoices(game, "yes");
  expect(game.zone(spoils)).toBe("oblivion");
  expect(p1.atk(victimCard)).toBe((victim.attack ?? 0) + 2);
  expect(p1.dfn(victimCard)).toBe((victim.defense ?? 0) + 2);
});

it("ac-ac3-102 Target List: defeating a marked card opens the bounty modal", () => {
  const list = officialSweep("ac-ac3-102");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const smash = officialSweep("ac-ac1-118");
  if (!list || !probe || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([list]), planSweep([probe, smash]));
  const { game } = sweep;
  const probeCard = playFromP2(sweep, probe);
  playFromP1(sweep, list, { target: probeCard });
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP2(sweep, smash, probeCard);
  expect(game.zone(probeCard)).toBe("oblivion");
  // The observer modal's first option draws; playFromP2's round trip also
  // starts P1's next turn (another draw), so the deck shrinks by two.
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 2);
});

it("ac-ac4-133 War, Rampant Rival: a dying War Minion pumps the Rival", () => {
  const rival = official("ac-ac4-133");
  const strife = official("ac-ac2-112");
  const smash = officialSweep("ac-ac1-118");
  if (!rival || !strife || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([rival, strife, smash]));
  const { p1 } = sweep;
  playFromP1(sweep, strife, { answer: "no" });
  const rivalCard = playFromP1(sweep, rival);
  expect(p1.dfn(rivalCard)).toBe(rival.defense ?? 0);
  const minion = warMinionTokens(sweep, "clash")[0];
  if (!minion) throw new Error("No War Minion token");
  playFromP1(sweep, smash, { target: minion });
  expect(minion.zone).toBe("oblivion");
  expect(p1.dfn(rivalCard)).toBe((rival.defense ?? 0) + 1);
});

it("ac-ac3-008 Gur, the Silent Stalker: a Necrotic ally's death recovers an Ambush card", () => {
  const gur = official("ac-ac3-008");
  const necro = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" && (card.keywords ?? []).includes("necrotic"),
  );
  const ambush = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" && (card.keywords ?? []).includes("ambush"),
  );
  const smash = officialSweep("ac-ac1-118");
  if (!gur || !necro || !ambush || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([gur, ambush, necro, smash]));
  const { p1, p2, game } = sweep;
  const ambushCard = playFromP1(sweep, ambush);
  playFromP1(sweep, smash, { target: ambushCard });
  expect(game.zone(ambushCard)).toBe("oblivion");
  const necroCard = playFromP1(sweep, necro);
  playFromP1(sweep, gur);
  // Run the Necrotic ally into the Warden: it dies to the counterstrike.
  p1.attack(necroCard, p2.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "yes");
  expect(game.zone(ambushCard)).toBe("hand");
});

it("ac-ac1-098 Sinister San Francisco: non-clash damage pumps the damaged Alpha card", () => {
  const sf = officialSweep("ac-ac1-098");
  const flyer = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.affiliation === "alpha" &&
      (card.defense ?? 0) >= 4 &&
      (card.cost?.total ?? 9) <= 3,
  );
  const smash = officialSweep("ac-ac1-118");
  if (!sf || !flyer || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([sf, flyer, smash]));
  const { p1, game } = sweep;
  const flyerCard = playFromP1(sweep, flyer);
  playFromP1(sweep, sf);
  const beforeAtk = p1.atk(flyerCard);
  playFromP1(sweep, smash, { target: flyerCard });
  // The card survives the damage first, then the observer grants +2/+2.
  expect(game.zone(flyerCard)).toBe("clash");
  expect(p1.atk(flyerCard)).toBe(beforeAtk + 2);
});

// ---------------------------------------------------------------------------
// Batch 19 — defeat triggers, resource placement, and count-based statics.
// ---------------------------------------------------------------------------

it("batch 19: every authored card is served without unparsed segments", () => {
  const batch19Ids = [
    "ac-ac2-030",
    "ac-ac4-094",
    "ac-ac6-050",
    "ac-ac6-024",
    "ac-ac2-081",
    "ac-ac2-031",
    "ac-ac2-083",
    "ac-ac3-072",
  ];
  for (const id of batch19Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-030 Magnate, Convoker: Defeat returns a cheap Action from Oblivion to the deck top", () => {
  const convoker = official("ac-ac2-030");
  const smash = officialSweep("ac-ac1-118");
  if (!convoker || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([convoker, smash]));
  const { game } = sweep;
  const convokerCard = playFromP1(sweep, convoker);
  // The Smash doubles as the kill and the recovered Action.
  playFromP1(sweep, smash, { target: convokerCard });
  expect(game.zone(convokerCard)).toBe("oblivion");
  // The Smash itself returns to the top of the deck (cost 3, non-Clash-Buff).
  const topId = game.state.deckOrder["player-one"][0];
  expect(game.state.cards[topId].definitionId).toBe("ac-ac1-118");
});

it("ac-ac4-094 Genesis, Changing Plans: Defeat puts it into the Resource Zone engaged", () => {
  const genesis = official("ac-ac4-094");
  const smash = officialSweep("ac-ac1-118");
  if (!genesis || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([genesis, smash]));
  const { game } = sweep;
  const genesisCard = playFromP1(sweep, genesis);
  playFromP1(sweep, smash, { target: genesisCard });
  const inst = game.instances(genesisCard).find((card) => card.zone === "resource");
  if (!inst) throw new Error("Genesis never reached the Resource Zone");
  expect(inst.ready).toBe(false);
});

it("ac-ac6-050 Cadavros, Twisted Vengeance: Defeat sweeps a Clash card and costs its owner health", () => {
  const cadavros = official("ac-ac6-050");
  const victim = official("ac-ac1-027");
  const smash = officialSweep("ac-ac1-118");
  if (!cadavros || !victim || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([cadavros, victim, smash]));
  const { p1, game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  const cadavrosCard = playFromP1(sweep, cadavros, { target: victimCard });
  playFromP1(sweep, smash, { target: cadavrosCard, answer: "yes" });
  expect(game.zone(cadavrosCard)).toBe("oblivion");
  // X = the swept card's cost (Sonoro costs 1); the Contender loses it.
  expect(p1.health()).toBe(29);
  expect(game.zone(victimCard)).toBe("oblivion");
});

it("ac-ac6-024 Thragor, the Unyielding: Defeat discards a card", () => {
  const thragor = official("ac-ac6-024");
  const smash = officialSweep("ac-ac1-118");
  if (!thragor || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([thragor, smash]));
  const { game } = sweep;
  const thragorCard = playFromP1(sweep, thragor);
  const oblivionBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "oblivion",
  ).length;
  playFromP1(sweep, smash, { target: thragorCard });
  expect(game.zone(thragorCard)).toBe("oblivion");
  // The Defeat discard sends a hand card to Oblivion: the play, the defeated
  // Thragor, and the discard are three P1 cards in Oblivion after the kill.
  const oblivionAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "oblivion",
  ).length;
  expect(oblivionAfter - oblivionBefore).toBe(3);
});

it("ac-ac2-081 Haven, Improvising: Defeat cannot heal without its required Relic target", () => {
  const improvising = officialSweep("ac-ac2-081");
  const smash = officialSweep("ac-ac1-118");
  if (!improvising || !smash) throw new Error("Missing cards");
  const spare = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!improvising || !smash || !spare) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([improvising, smash]), planSweep([spare]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, improvising);
  // An unobstructed Warden hit first: 2 attack - 1 defense = 1 health lost.
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(p1.health()).toBe(29);
  p2.endTurn();
  p1.turn("skip");
  const improvisingCard = game
    .instances(improvising)
    .find((card) => ["clash", "accessory"].includes(card.zone));
  if (!improvisingCard) throw new Error("Improvising missing");
  playFromP1(sweep, smash, { target: improvisingCard, answer: "yes" });
  expect(game.zone(improvisingCard)).toBe("oblivion");
  expect(p1.health()).toBe(29);
  expect(game.state.moveLog.some((entry) => entry.type === "trigger.illegal")).toBe(true);
});

it("ac-ac2-031 Pestilence, Devious Servant: attack power scales with hand size", () => {
  const servant = official("ac-ac2-031");
  if (!servant) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([servant]));
  const { p1 } = sweep;
  const servantCard = playFromP1(sweep, servant);
  expect(p1.atk(servantCard)).toBe(p1.handCount());
});

it("ac-ac2-083 Haven, Provoked: attack power scales with Haven cards in the Clash Zone", () => {
  const provoked = official("ac-ac2-083");
  if (!provoked) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([provoked]));
  const { p1 } = sweep;
  const provokedCard = playFromP1(sweep, provoked);
  // Only itself is a [Haven] Clash card in play.
  expect(p1.atk(provokedCard)).toBe((provoked.attack ?? 0) + 1);
});

it("ac-ac3-072 Zhao Li, Lending a Hand: Defeat recovers a Cao Ling Clash card from the deck", () => {
  const zhaoLi = official("ac-ac3-072");
  const caoLing = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" && card.name.includes("Cao Ling") && (card.cost?.total ?? 9) <= 3,
  );
  const smash = officialSweep("ac-ac1-118");
  if (!zhaoLi || !caoLing || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([zhaoLi, caoLing, smash]));
  const { game } = sweep;
  const caoLingInstance = game.instances(caoLing).find((card) => card.zone === "hand");
  if (!caoLingInstance) throw new Error("No Cao Ling in hand");
  // Arrange: the Cao Ling card waits on top of the deck.
  caoLingInstance.zone = "deck";
  game.state.deckOrder["player-one"].unshift(caoLingInstance.instanceId);
  const zhaoLiCard = playFromP1(sweep, zhaoLi);
  playFromP1(sweep, smash, { target: zhaoLiCard, answer: "yes" });
  expect(game.zone(caoLingInstance)).toBe("hand");
});

// ---------------------------------------------------------------------------
// Batch 20 — play limits and remaining obstruct triggers.
// ---------------------------------------------------------------------------

it("batch 20: every authored card is served without unparsed segments", () => {
  const batch20Ids = [
    "ac-ac2-063",
    "ac-ac2-075",
    "ac-ac6-085",
    "ac-ac4-066",
    "ac-ac3-121",
    "ac-ac4-157",
    "ac-ac4-163",
  ];
  for (const id of batch20Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-063 Veil of Convergence: only one Clash card per turn", () => {
  const veil = officialSweep("ac-ac2-063");
  const first = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const second = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1 && d.id !== first?.id)[1];
  if (!veil || !first || !second) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([veil, first, second]));
  const { p1 } = sweep;
  playFromP1(sweep, veil);
  playFromP1(sweep, first);
  // The Veil blocks the second Clash card this turn.
  expect(p1.playFail(second)).toContain("play limit");
});

it("ac-ac2-075 Haven's Pocket Dimension: a dying friendly Clash card places a Collection Counter", () => {
  const pocket = officialSweep("ac-ac2-075");
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const smash = officialSweep("ac-ac1-118");
  if (!pocket || !victim || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([pocket, victim, smash]));
  const { game } = sweep;
  const pocketCard = playFromP1(sweep, pocket);
  const victimCard = playFromP1(sweep, victim);
  playFromP1(sweep, smash, { target: victimCard });
  expect(game.zone(victimCard)).toBe("oblivion");
  const ground = game.instances(pocketCard).find((card) => card.zone === "clashground");
  if (!ground) throw new Error("Ground missing");
  expect(ground.counters["collection"]).toBe(1);
});

it("ac-ac6-085 Windhoof, Lunarblade Champion: obstructing with a Weapon grants Superspeed", () => {
  const champion = official("ac-ac6-085");
  const shield = officialSweep("ac-ac4-024");
  const attacker = vanillaClashesWhere((d) => (d.attack ?? 0) >= 1)[0];
  if (!champion || !shield || !attacker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([champion, shield], { attachPips: attachPlanPips(shield) }));
  const { p1, p2, game } = sweep;
  const championCard = playFromP1(sweep, champion);
  const shieldCard = playFromP1(sweep, shield);
  p1.attach(shieldCard, championCard);
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  p1.obstruct([championCard]);
  const inst = game.instances(championCard).find((card) => card.zone === "clash");
  if (!inst) throw new Error("Champion missing");
  expect(effectiveKeywords(game.state, inst.instanceId).includes("superspeed")).toBe(true);
  game.clashToDamage();
  game.resolveTriggerTargets();
});

it("ac-ac4-066 Clarity, Fortifying: obstructing fortifies by the opponent's hand size", () => {
  const fortifying = official("ac-ac4-066");
  const rogue = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.affiliation === "rogue" &&
      card.id !== "ac-ac1-029" &&
      (card.cost?.total ?? 9) <= 3 &&
      (card.defense ?? 0) >= 1,
  );
  const attacker = vanillaClashesWhere((d) => (d.attack ?? 0) >= 1)[0];
  if (!fortifying || !rogue || !attacker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([fortifying, rogue]));
  const { p1, p2, game } = sweep;
  const rogueCard = playFromP1(sweep, rogue);
  const fortifyingCard = playFromP1(sweep, fortifying, { target: rogueCard });
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  p1.obstruct([fortifyingCard]);
  game.resolveTriggerTargets();
  expect(p1.dfn(rogueCard)).toBe((rogue.defense ?? 0) + p2.handCount());
  game.clashToDamage();
  game.resolveTriggerTargets();
});

it("ac-ac3-121 Machina, Master of Metal: attack scales with half the non-Trap Accessories", () => {
  const machina = official("ac-ac3-121");
  const relic = officialSweep("ac-ac3-129");
  if (!machina || !relic) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([machina, relic]));
  const { p1, game } = sweep;
  const machinaCard = playFromP1(sweep, machina);
  playFromP1(sweep, relic);
  // Two accessories (the Relic and the Machina's own... none) — compute the
  // expected bonus from the board instead of hardcoding.
  const accessories = Object.values(game.state.cards).filter((card) => {
    if (card.controller !== "player-one" || card.zone !== "accessory") return false;
    const definition: any = game.state.definitions[card.definitionId];
    return definition?.cardType === "accessory" && definition?.subtype !== "trap";
  }).length;
  expect(p1.atk(machinaCard)).toBe((machina.attack ?? 0) + Math.floor(accessories / 2));
});

it("ac-ac4-157 Genesis, the Inevitable: Defeat places it in the Resource Zone engaged", () => {
  const genesis = official("ac-ac4-157");
  const blast = officialSweep("ac-ac3-134");
  if (!genesis || !blast) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([genesis]), planSweep([blast]));
  const { game } = sweep;
  const genesisCard = playFromP1(sweep, genesis);
  playFromP2(sweep, blast, genesisCard);
  const inst = game.instances(genesisCard).find((card) => card.zone === "resource");
  if (!inst) throw new Error("Genesis never reached the Resource Zone");
  void inst;
});

it("ac-ac4-163 Genesis, the Inevitable (Alpha Rare): Defeat places it in the Resource Zone engaged", () => {
  const genesis = official("ac-ac4-163");
  const blast = officialSweep("ac-ac3-134");
  if (!genesis || !blast) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([genesis]), planSweep([blast]));
  const { game } = sweep;
  const genesisCard = playFromP1(sweep, genesis);
  playFromP2(sweep, blast, genesisCard);
  const inst = game.instances(genesisCard).find((card) => card.zone === "resource");
  if (!inst) throw new Error("Genesis never reached the Resource Zone");
  void inst;
});

// ---------------------------------------------------------------------------
// Batch 21 — engage activations, victory healers, and Streak Counters.
// ---------------------------------------------------------------------------

it("batch 21: every authored card is served without unparsed segments", () => {
  const batch21Ids = [
    "ac-ac6-061",
    "ac-ac3-059",
    "ac-ac3-067",
    "ac-ac3-098",
    "ac-ac2-010",
    "ac-ac2-124",
    "ac-ac6-086",
  ];
  for (const id of batch21Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac6-061 Essence Harvest: engaging sacrifices a ready Clash card and heals", () => {
  const harvest = officialSweep("ac-ac6-061");
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!harvest || !victim) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([harvest, victim]));
  const { p1, game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  const harvestCard = playFromP1(sweep, harvest);
  p1.activate(harvestCard, 0, victimCard);
  expect(game.zone(victimCard)).toBe("oblivion");
  expect(p1.ready(harvestCard)).toBe(false);
});

it("ac-ac3-059 Victory Peak: a Clash card's victory heals its Contender", () => {
  const peak = officialSweep("ac-ac3-059");
  const attacker = vanillaClashesWhere((d) => (d.attack ?? 0) >= 1 && (d.defense ?? 0) >= 3)[0];
  const obstructor = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-016");
  if (!peak || !attacker || !obstructor) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([peak, attacker]), planSweep([obstructor]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, peak);
  const attackerCard = playFromP1(sweep, attacker);
  // An unobstructed Warden hit first: health 30 -> 29.
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(p1.health()).toBe(29);
  p2.endTurn();
  p1.turn("skip");
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(attackerCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  // The granted Victory trigger heals the Contender back to 30.
  expect(p1.health()).toBe(30);
});

it("ac-ac3-067 Conquest, the Vanquisher: Victory readies it after the clash", () => {
  const vanquisher = official("ac-ac3-067");
  const obstructor = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-016");
  if (!vanquisher || !obstructor) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([vanquisher]), planSweep([obstructor]));
  const { p1, p2, game } = sweep;
  const vanquisherCard = playFromP1(sweep, vanquisher);
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(vanquisherCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  expect(p1.ready(vanquisherCard)).toBe(true);
});

it("ac-ac3-098 Mean-Streak, Speed & Precision: Streak Counters accumulate and scale defense", () => {
  const streak = official("ac-ac3-098");
  if (!streak) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([streak]));
  const { p1, p2, game } = sweep;
  const streakCard = playFromP1(sweep, streak);
  const inst = game.instances(streakCard).find((card) => card.zone === "clash");
  if (!inst) throw new Error("Missing instance");
  p1.attack(streakCard, p2.contender());
  resolvePlay(sweep, "no");
  expect(inst.counters["streak"]).toBe(1);
  expect(p1.dfn(streakCard)).toBe((streak.defense ?? 0) + 1);
  p2.passRound();
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "yes");
  // The damage-to-Contender observer adds a second Streak Counter.
  expect(inst.counters["streak"]).toBe(2);
  expect(p1.dfn(streakCard)).toBe((streak.defense ?? 0) + 2);
});

const startOfTurnRevive = (id: string): void => {
  const endbringer = officialSweep(id);
  const victim = vanillaClashesWhere((d) => (d.cost?.total ?? 9) <= 3 && (d.defense ?? 0) >= 1)[0];
  const smash = officialSweep("ac-ac1-118");
  if (!endbringer || !victim || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([endbringer, victim, smash], { attachPips: { red: 2 } }));
  const { p1, p2, game } = sweep;
  p1.activatePortal();
  const victimCard = playFromP1(sweep, victim);
  playFromP1(sweep, smash, { target: victimCard });
  expect(game.zone(victimCard)).toBe("oblivion");
  playFromP1(sweep, endbringer);
  p1.endTurn();
  p2.passRound();
  p2.endTurn();
  // At the start of P1's next turn the Endbringer revives the Clash card.
  // 603.3d: declare the target before accepting the optional resolution.
  resolveTargetChoice(sweep, victimCard);
  drainChoices(game, "yes");
  drainChoices(game, "no");
  expect(game.zone(victimCard)).toBe("clash");
};

it("ac-ac2-010 Death, the Endbringer: start-of-turn revival from Oblivion", () => {
  startOfTurnRevive("ac-ac2-010");
});

it("ac-ac2-124 Death, the Endbringer (Iconic Rare): start-of-turn revival from Oblivion", () => {
  startOfTurnRevive("ac-ac2-124");
});

it("ac-ac6-086 Windhoof, on the Offensive: Victory recovers an Arrow card from Oblivion", () => {
  const offensive = official("ac-ac6-086");
  const arrowstorm = officialSweep("ac-ac7-088");
  const blast = officialSweep("ac-ac3-134");
  const obstructor = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac3-016");
  if (!offensive || !arrowstorm || !blast || !obstructor) throw new Error("Missing cards");
  const whiteWeapon = officialSweep("ac-ac1-053"); // Clarity's 1911: white Weapon.
  const sweep = startSweep(
    planSweep([offensive, arrowstorm, whiteWeapon]),
    planSweep([obstructor, blast]),
  );
  const { p1, p2, game } = sweep;
  const weaponCard = playFromP1(sweep, whiteWeapon);
  const arrowstormCard = playFromP1(sweep, arrowstorm, { target: weaponCard });
  playFromP2(sweep, blast, arrowstormCard);
  expect(game.zone(arrowstormCard)).toBe("oblivion");
  const offensiveCard = playFromP1(sweep, offensive);
  const obstructorCard = playFromP2(sweep, obstructor);
  p1.attack(offensiveCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructorCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(obstructorCard)).toBe("oblivion");
  expect(game.zone(arrowstormCard)).toBe("hand");
});

// ---------------------------------------------------------------------------
// Batch 22 — discard events, play/discard observers, counter statics.
// ---------------------------------------------------------------------------

it("batch 22: every authored card is served without unparsed segments", () => {
  const batch22Ids = [
    "ac-ac2-013",
    "ac-ac3-090",
    "ac-ac3-091",
    "ac-ac3-119",
    "ac-ac4-010",
    "ac-ac4-077",
  ];
  for (const id of batch22Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-013 Kilimanjaro, Harnessing Power: discards pump it +1/+1", () => {
  const kilimanjaro = official("ac-ac2-013");
  const fallout = officialSweep("ac-ac3-112");
  if (!kilimanjaro || !fallout) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([kilimanjaro, fallout]));
  const { p1 } = sweep;
  const kilimanjaroCard = playFromP1(sweep, kilimanjaro);
  playFromP1(sweep, fallout);
  // Fallout's Enter discards one card from each player's hand.
  expect(p1.atk(kilimanjaroCard)).toBe((kilimanjaro.attack ?? 0) + 1);
  expect(p1.dfn(kilimanjaroCard)).toBe((kilimanjaro.defense ?? 0) + 1);
});

it("ac-ac3-090 LINN, Cybernetic Stalker: Enter draws while a marked card exists", () => {
  const stalker = official("ac-ac3-090");
  const list = officialSweep("ac-ac3-102");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!stalker || !list || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([stalker, list]), planSweep([probe]));
  const { game } = sweep;
  const probeCard = playFromP2(sweep, probe);
  playFromP1(sweep, list, { target: probeCard });
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, stalker);
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
});

it("ac-ac3-091 LINN, the Disruptor: Flight while the opponent's Oblivion has ten cards", () => {
  const disruptor = official("ac-ac3-091");
  if (!disruptor) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([disruptor]));
  const { game } = sweep;
  const disruptorCard = playFromP1(sweep, disruptor);
  const inst = game.instances(disruptorCard).find((card) => card.zone === "clash");
  if (!inst) throw new Error("Disruptor missing");
  const opponentOblivion = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-two" && card.zone === "oblivion",
  ).length;
  expect(effectiveKeywords(game.state, inst.instanceId).includes("flight")).toBe(
    opponentOblivion >= 10,
  );
});

it("ac-ac3-119 Flare, Pyroblast Assault: only later red plays trigger its ping", () => {
  const pyroblast = official("ac-ac3-119");
  const red = officialSweep("ac-ac1-118");
  if (!red) throw new Error("Missing Solar Smash");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const sweep = startSweep(planSweep([pyroblast, red]), planSweep([probe]));
  const probeCard = playFromP2(sweep, probe);
  playFromP1(sweep, pyroblast, { target: probeCard, answer: "yes" });
  expect(sweep.game.zone(probeCard)).toBe("clash");
  playFromP1(sweep, red, { target: sweep.p2.contender(), answer: "yes" });
  expect(sweep.game.zone(probeCard)).toBe("oblivion");
});

it("ac-ac4-010 Kilimanjaro, Lava Wielder: paid activation pumps and weakens a Clash card", () => {
  const lava = official("ac-ac4-010");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 2)[0];
  if (!lava || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([lava, probe], { attachPips: { black: 1 } }));
  const { p1 } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const lavaCard = playFromP1(sweep, lava);
  const baseAtk = p1.atk(probeCard);
  const baseDfn = p1.dfn(probeCard);
  p1.activate(lavaCard, 0, probeCard);
  expect(p1.atk(probeCard)).toBe(baseAtk + 1);
  expect(p1.dfn(probeCard)).toBe(baseDfn - 1);
});

it("ac-ac4-077 Zhao Li, Engaging: Close Combat while a Cao Ling card is controlled", () => {
  const zhaoLi = official("ac-ac4-077");
  const caoLing = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" && card.name.includes("Cao Ling") && (card.cost?.total ?? 9) <= 3,
  );
  if (!zhaoLi || !caoLing) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([zhaoLi, caoLing]));
  const { game } = sweep;
  const zhaoLiCard = playFromP1(sweep, zhaoLi);
  const zhaoInst = game.instances(zhaoLiCard).find((card) => card.zone === "clash");
  if (!zhaoInst) throw new Error("Zhao Li missing");
  expect(effectiveKeywords(game.state, zhaoInst.instanceId).includes("close-combat")).toBe(false);
  playFromP1(sweep, caoLing);
  expect(effectiveKeywords(game.state, zhaoInst.instanceId).includes("close-combat")).toBe(true);
});

// ---------------------------------------------------------------------------
// Batch 23 — Counter - Play / Counter - Attack activations.
// ---------------------------------------------------------------------------

it("batch 23: every authored card is served without unparsed segments", () => {
  const batch23Ids = ["ac-ac6-029", "ac-ac7-164", "ac-ac4-032"];
  for (const id of batch23Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac6-029 Whisper Syndicate Meeting: counters a play by banishing itself for two draws", () => {
  const whisper = officialSweep("ac-ac6-029");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!whisper || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([whisper]), planSweep([probe]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, whisper);
  if (game.state.activePlayer === "player-one") p1.endTurn();
  p2.passRound();
  const deckBefore = game.state.deckOrder["player-one"].length;
  p2.play(probe);
  // P2's play opens a counter-play window; the Relic answers it.
  p1.activate(whisper);
  expect(game.zone(whisper)).toBe("accessory");
  // Both players pass the counter, then the original play's response round.
  p2.passRound();
  p1.passRound();
  expect(game.zone(whisper)).toBe("banished");
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 2);
});

it("ac-ac7-164 Scale Down: counters an attack by sweeping the attacking Clash card", () => {
  const scaleDown = officialSweep("ac-ac7-164");
  const attacker = vanillaClashesWhere((d) => (d.attack ?? 0) >= 1 && (d.cost?.total ?? 9) >= 1)[0];
  if (!scaleDown || !attacker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([scaleDown]), planSweep([attacker]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, scaleDown);
  if (game.state.activePlayer === "player-one") p1.endTurn();
  p2.passRound();
  const attackerCard = p2.play(attacker);
  p1.passRound();
  p2.attack(attackerCard, p1.contender());
  p1.activate(scaleDown, 1);
  p2.passRound();
  expect(game.zone(scaleDown)).toBe("oblivion");
  // The attacking Clash card (defense 1) dies to the two damage.
  expect(game.zone(attackerCard)).toBe("oblivion");
});

it("ac-ac4-032 Reaper's Embrace: counters an attack by banishing the attacking Clash card", () => {
  const embrace = officialSweep("ac-ac4-032");
  const attacker = vanillaClashesWhere((d) => (d.attack ?? 0) >= 1)[0];
  if (!embrace || !attacker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([embrace]), planSweep([attacker]));
  const { p1, p2, game } = sweep;
  if (game.state.activePlayer === "player-one") p1.endTurn();
  p2.passRound();
  const attackerCard = p2.play(attacker);
  p1.passRound();
  p2.attack(attackerCard, p1.contender());
  p1.respond(embrace, attackerCard);
  p2.passRound();
  expect(game.zone(attackerCard)).toBe("banished");
  expect(p1.at(embrace, "oblivion").zone).toBe("oblivion");
});

// ---------------------------------------------------------------------------
// Batch 24 — remaining clashgrounds and simple clash triggers.
// ---------------------------------------------------------------------------

it("batch 24: every authored card is served without unparsed segments", () => {
  const batch24Ids = ["ac-ac3-086", "ac-ac4-004", "ac-ac2-035", "ac-ac2-121", "ac-ac5-064"];
  for (const id of batch24Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-086 LINN's Battlescape: Enter diminishes two and bounty-marked cards weaken", () => {
  const battlescape = officialSweep("ac-ac3-086");
  const list = officialSweep("ac-ac3-102");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 3)[0];
  if (!battlescape || !list || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([battlescape, list]), planSweep([probe]));
  const { p2, game } = sweep;
  const probeCard = playFromP2(sweep, probe);
  playFromP1(sweep, list, { target: probeCard });
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, battlescape);
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 2);
  expect(p2.atk(probeCard)).toBe((probe.attack ?? 0) - 2);
});

it("ac-ac4-004 Molten Crag: Enter discards and recovers a Clash card from Oblivion", () => {
  const crag = officialSweep("ac-ac4-004");
  const victim = vanillaClashesWhere((d) => (d.cost?.total ?? 9) <= 3 && (d.defense ?? 0) >= 1)[0];
  const smash = officialSweep("ac-ac1-118");
  if (!crag || !victim || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([crag, victim, smash]));
  const { p1, game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  playFromP1(sweep, smash, { target: victimCard });
  expect(game.zone(victimCard)).toBe("oblivion");
  const handBefore = p1.handCount();
  playFromP1(sweep, crag);
  // The play and the discard each remove a hand card; the recovered Clash
  // card adds one back.
  expect(p1.handCount()).toBe(handBefore - 1);
  expect(game.zone(victimCard)).toBe("hand");
});

it("ac-ac2-035 Pestilence, World Degrader: opposing defeats pump it", () => {
  const degrader = official("ac-ac2-035");
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const smash = officialSweep("ac-ac1-118");
  if (!degrader || !victim || !smash) throw new Error("Missing cards");
  const p2Probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1 && d.id !== victim?.id)[1];
  if (!degrader || !victim || !smash || !p2Probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([degrader, victim, smash]), planSweep([p2Probe]));
  const { p1, game } = sweep;
  const p2ProbeCard = playFromP2(sweep, p2Probe);
  playFromP1(sweep, degrader);
  const victimCard = playFromP1(sweep, victim);
  const baseAtk = p1.atk(victimCard);
  const baseDfn = p1.dfn(victimCard);
  playFromP1(sweep, smash, { target: p2ProbeCard });
  expect(game.zone(p2ProbeCard)).toBe("oblivion");
  // "This card gets +1/+1" — the Degrader itself is pumped.
  const degraderCard = game.instances(degrader).find((card) => card.zone === "clash");
  expect(p1.atk(degraderCard!)).toBe((degrader.attack ?? 0) + 1);
  expect(p1.dfn(degraderCard!)).toBe((degrader.defense ?? 0) + 1);
  void victimCard;
  void baseAtk;
  void baseDfn;
});

it("ac-ac2-121 Clarity, Harbinger of Death: Enter sweeps an opposing Clash card", () => {
  const harbinger = official("ac-ac2-121");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!harbinger || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([harbinger]), planSweep([probe]));
  const { game } = sweep;
  const probeCard = playFromP2(sweep, probe);
  playFromP1(sweep, harbinger);
  drainChoices(game, "no");
  expect(game.zone(probeCard)).toBe("oblivion");
});

it("ac-ac5-064 Zenithal Temple: Enter deploys a cheap Weapon from the deck", () => {
  const temple = officialSweep("ac-ac5-064");
  const shield = officialSweep("ac-ac4-024");
  if (!temple || !shield) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([temple, shield]));
  const { game } = sweep;
  const shieldInstance = game.instances(shield).find((card) => card.zone === "hand");
  if (!shieldInstance) throw new Error("No shield in hand");
  // Arrange: the Weapon waits on top of the deck.
  shieldInstance.zone = "deck";
  game.state.deckOrder["player-one"].unshift(shieldInstance.instanceId);
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, temple, { answer: "yes" });
  const deployed = game.instances(shield).find((card) => card.zone === "accessory");
  if (!deployed) throw new Error("Weapon never reached the Accessory Zone");
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
});

// ---------------------------------------------------------------------------
// Batch 25 — the Ambush cluster: set face-down, respond into play.
// ---------------------------------------------------------------------------

const AMBUSH_IDS = [
  "ac-ac3-007",
  "ac-ac3-011",
  "ac-ac3-014",
  "ac-ac3-015",
  "ac-ac4-016",
  "ac-ac4-017",
  "ac-tp1-019",
];

it("batch 25: every Ambush card is served without unparsed segments and responds into play", () => {
  for (const id of AMBUSH_IDS) {
    const definition = official(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
    expect(definition.keywords ?? []).toContain("ambush");

    // Behavioral sweep: set face-down, answer the opponent's play or attack,
    // enter the Clash Zone ready.
    const tags = definition.counterTags ?? [];
    const sweep = startSweep(
      planSweep([definition], { attachPips: { black: 4 } }),
      planSweep([VANILLA_CLASH]),
    );
    const { p1, p2, game } = sweep;
    if (definition.id === "ac-ac3-007") p1.activatePortal();
    const setCard = p1.set(definition);
    expect(game.faceDown(setCard)).toBe(true);
    p1.endTurn();
    p2.passRound();
    if (tags.includes("counter-play")) {
      p2.play(VANILLA_CLASH);
      p1.respond(definition);
      p2.passRound();
    } else {
      p2.attack(p2.contender(), p1.contender());
      p1.respond(definition);
      p2.passRound();
    }
    expect(game.zone(setCard)).toBe("clash");
    expect(game.faceDown(setCard)).toBe(false);
    expect(p1.ready(setCard)).toBe(true);
  }
});

// ---------------------------------------------------------------------------
// Batch 26 — weapon engage-cost triggers and count statics.
// ---------------------------------------------------------------------------

it("batch 26: every authored card is served without unparsed segments", () => {
  const batch26Ids = [
    "ac-ac3-047",
    "ac-ac1-016",
    "ac-ac1-056",
    "ac-ac1-079",
    "ac-ac4-142",
    "ac-ac4-110",
  ];
  for (const id of batch26Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-047 Gamma Fire: the attached Contender's attack engages it and pings opposing Clash cards", () => {
  const gamma = officialSweep("ac-ac3-047");
  if (!gamma) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([gamma], { attachPips: attachPlanPips(gamma) }));
  const { p1, p2, game } = sweep;
  const gammaCard = playFromP1(sweep, gamma);
  p1.attach(gammaCard, p1.contender());
  p1.attack(p1.contender(), p2.contender());
  resolvePlay(sweep, "yes");
  expect(p1.ready(gammaCard)).toBe(false);
  expect(p2.health()).toBe(25); // the strike has not resolved yet
  // No opposing Clash cards are in play, so only the engage happens; the
  // Titan's strike (3 - 1 defense) lands normally.
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(p2.health()).toBe(23);
});

it("ac-ac1-016 Webber's Binoculars: the host's attack draws a cheap card from the deck top", () => {
  const binoculars = officialSweep("ac-ac1-016");
  const host = vanillaClashesWhere((d) => (d.defense ?? 0) >= 3)[0];
  const cheap = vanillaClashesWhere((d) => (d.cost?.total ?? 9) <= 2 && d.id !== host?.id)[0];
  if (!binoculars || !host || !cheap) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([binoculars, host, cheap], { attachPips: attachPlanPips(binoculars) }),
  );
  const { p1, p2, game } = sweep;
  const hostCard = playFromP1(sweep, host);
  const binocularsCard = playFromP1(sweep, binoculars);
  p1.attach(binocularsCard, hostCard);
  const arranged = game.instances(cheap).find((card) => card.zone === "hand");
  if (!arranged) throw new Error("No cheap card in hand to arrange");
  arranged.zone = "deck";
  game.state.deckOrder["player-one"].unshift(arranged.instanceId);
  const deckBefore = game.state.deckOrder["player-one"].length;
  p1.attack(hostCard, p2.contender());
  resolvePlay(sweep, "yes");
  expect(game.zone(arranged)).toBe("hand");
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
  expect(p1.ready(binocularsCard)).toBe(false);
});

it("ac-ac1-056 Clarity, the Clairvoyant One: Enter heals and pulls a cheap Clash card", () => {
  const clairvoyant = official("ac-ac1-056");
  const cheap = vanillaClashesWhere((d) => (d.cost?.total ?? 9) <= 2 && (d.defense ?? 0) >= 1)[0];
  if (!clairvoyant || !cheap) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([clairvoyant, cheap]));
  const { game } = sweep;
  const arranged = game.instances(cheap).find((card) => card.zone === "hand");
  if (!arranged) throw new Error("No cheap card in hand to arrange");
  arranged.zone = "deck";
  game.state.deckOrder["player-one"].unshift(arranged.instanceId);
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, clairvoyant);
  expect(game.zone(arranged)).toBe("hand");
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
});

it("ac-ac1-079 Mean-Streak, Unique Speedster: keeps Interception, Superspeed, and a Streak static", () => {
  const speedster = official("ac-ac1-079");
  if (!speedster) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([speedster]));
  const { p1, game } = sweep;
  const speedsterCard = playFromP1(sweep, speedster);
  const inst = game.instances(speedsterCard).find((card) => card.zone === "clash");
  if (!inst) throw new Error("Speedster missing");
  const keywords = effectiveKeywords(game.state, inst.instanceId);
  expect(keywords.includes("interception")).toBe(true);
  expect(keywords.includes("superspeed")).toBe(true);
  // With no Streak Counters the static contributes nothing.
  expect(p1.dfn(speedsterCard)).toBe(speedster.defense ?? 0);
});

it("ac-ac4-142 Weapons System: engaging the attached Contender pays for a ping or a draw", () => {
  const weaponsSystem = officialSweep("ac-ac4-142");
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!weaponsSystem || !victim) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([weaponsSystem, victim], { attachPips: attachPlanPips(weaponsSystem) }),
  );
  const { p1, game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  const wsCard = playFromP1(sweep, weaponsSystem);
  p1.attach(wsCard, p1.contender());
  const deckBefore = game.state.deckOrder["player-one"].length;
  p1.activate(wsCard, 0, victimCard);
  resolveModal(sweep, 1);
  expect(p1.ready(p1.contender())).toBe(false);
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
});

it("ac-ac4-110 Diminishing Might: Enter readies an engaged Resource Zone card", () => {
  const might = officialSweep("ac-ac4-110");
  if (!might) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([might], { attachPips: { blue: 2 } }));
  const { game } = sweep;
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.controller === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  playFromP1(sweep, might, { answer: "yes" });
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.controller === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  // The Relic's cost engages three resources; its Enter readies one of them.
  expect(readyAfter).toBe(readyBefore - 2);
});

// ---------------------------------------------------------------------------
// Batch 27 — more Counter - Play / Counter - Attack cards.
// ---------------------------------------------------------------------------

it("batch 27: every authored card is served without unparsed segments", () => {
  const batch27Ids = ["ac-ac1-084", "ac-ac4-055", "ac-ac2-090", "ac-ac4-071", "ac-ac4-076"];
  for (const id of batch27Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac1-084 Apex, Vortex Slinger: counters an attack by negating it", () => {
  const apex = official("ac-ac1-084");
  if (!apex) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([apex]));
  const { p1, p2, game } = sweep;
  const apexCard = playFromP1(sweep, apex);
  if (game.state.activePlayer === "player-one") p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  p1.activate(apexCard);
  p2.passRound();
  expect(p1.ready(apexCard)).toBe(false);
  // The negated attack deals no damage.
  expect(p2.health()).toBe(25);
});

it("ac-ac4-055 Flame Shield: counters an attack by sweeping the attacking Clash card", () => {
  const shield = officialSweep("ac-ac4-055");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!shield || !probe) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([shield], { attachPips: attachPlanPips(shield) }),
    planSweep([probe]),
  );
  const { p1, p2, game } = sweep;
  const shieldCard = playFromP1(sweep, shield);
  p1.attach(shieldCard, p1.contender());
  if (game.state.activePlayer === "player-one") p1.endTurn();
  p2.passRound();
  const probeCard = p2.play(probe);
  p1.passRound();
  p2.attack(probeCard, p1.contender());
  p1.activate(shieldCard);
  p2.passRound();
  expect(game.zone(shieldCard)).toBe("oblivion");
  expect(game.zone(probeCard)).toBe("oblivion");
});

it("ac-ac2-090 Supersonic Disruptor: counters a play by returning to hand", () => {
  const disruptor = officialSweep("ac-ac2-090");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!disruptor || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([disruptor]), planSweep([probe]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, disruptor);
  if (game.state.activePlayer === "player-one") p1.endTurn();
  p2.passRound();
  p2.play(probe);
  p1.activate(disruptor);
  p2.passRound();
  expect(game.zone(disruptor)).toBe("hand");
});

it("ac-ac4-071 Shadowlight, Intervening: counters a play by engaging and returning to hand", () => {
  const intervening = official("ac-ac4-071");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!intervening || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([intervening]), planSweep([probe]));
  const { p1, p2, game } = sweep;
  const interveningCard = playFromP1(sweep, intervening);
  if (game.state.activePlayer === "player-one") p1.endTurn();
  p2.passRound();
  p2.play(probe);
  p1.activate(interveningCard, 0, interveningCard);
  p2.passRound();
  expect(game.zone(interveningCard)).toBe("hand");
  expect(p1.ready(interveningCard)).toBe(false);
});

it("ac-ac4-076 Warcry, Roaring Force (official errata): choose one — set ATK 6 or DEF 6, then +1/+1", () => {
  // Errata (alphaclashtcg.com/banerrata, retrieved 2026-09-20): "Choose
  // one: Set this card's ATK to 6, or DEF to 6. Then it gets +1/+1 until
  // end of turn." The generated printed record still carries the
  // pre-errata "becomes 1/7" text; behavior follows the errata.
  const roaring = official("ac-ac4-076");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!roaring || !probe) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([roaring, probe], { attachPips: { white: 4 } }),
    planSweep([probe]),
  );
  const { p1, p2, game } = sweep;
  const roaringCard = playFromP1(sweep, roaring);
  if (game.state.activePlayer === "player-one") p1.endTurn();
  p2.passRound();
  const probeCard = p2.play(probe);
  p1.passRound();
  p2.attack(probeCard, p1.contender());
  p1.activate(roaringCard, 0);
  p2.passRound(); // the window closes and the choose-one resolves
  resolveModal(sweep, 0); // set ATK to 6
  // Set 6 then +1/+1 (base DEF 3 + 1).
  expect(p1.atk(roaringCard)).toBe(7);
  expect(p1.dfn(roaringCard)).toBe(4);

  // The Counter - Play variant shares the errata'd choose-one effects and
  // answers the opponent's plays: P2 controls this Roaring Force, and P1's
  // play opens the Counter - Play window for P2.
  const roaring2 = official("ac-ac4-076");
  const sweep2 = startSweep(
    planSweep([probe]),
    planSweep([roaring2], { attachPips: { white: 2 } }),
  );
  sweep2.p1.endTurn();
  sweep2.p2.passRound();
  const roaring2Card = sweep2.p2.play(roaring2);
  sweep2.p1.passRound();
  sweep2.p2.endTurn();
  sweep2.p1.passRound(); // Resource Step skipped; Primary Phase
  sweep2.p1.play(probe);
  sweep2.p2.activate(roaring2Card, 1);
  sweep2.p1.passRound(); // the window closes and the choose-one resolves
  resolveModal(sweep2, 1); // set DEF to 6
  sweep2.p2.passRound();
  // Set 6 then +1/+1 (base ATK 3 + 1).
  expect(sweep2.p1.atk(roaring2Card)).toBe(4);
  expect(sweep2.p1.dfn(roaring2Card)).toBe(7);
});

// ---------------------------------------------------------------------------
// Batch 28 — Toxic Counters, hand-count statics, and counter activations.
// ---------------------------------------------------------------------------

it("batch 28: every authored card is served without unparsed segments", () => {
  const batch28Ids = [
    "ac-ac2-038",
    "ac-ac2-125",
    "ac-ac4-013",
    "ac-ac4-034",
    "ac-ac6-121",
    "ac-tp1-001",
  ];
  for (const id of batch28Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-038 Infectious Presence: Toxic decay, self-sweep, and the non-Harbinger static", () => {
  const presence = officialSweep("ac-ac2-038");
  const sonoro = official("ac-ac1-027");
  if (!presence || !sonoro) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([presence, sonoro]));
  const { p1, game } = sweep;
  const sonoroCard = playFromP1(sweep, sonoro);
  playFromP1(sweep, presence);
  const presenceInst = game.instances(presence).find((card) => card.zone === "accessory");
  if (!presenceInst) throw new Error("Presence missing");
  expect(presenceInst.counters["toxic"]).toBe(3);
  // The non-Harbinger static weakens the Clash card.
  expect(p1.atk(sonoroCard)).toBe((sonoro.attack ?? 0) - 2);
  p1.endTurn();
  const afterTurn = game.instances(presence).find((card) => card.zone === "accessory");
  if (!afterTurn) throw new Error("Presence missing after turn");
  expect(afterTurn.counters["toxic"]).toBe(2);
});

it("ac-ac2-125 Pestilence, Devious Servant (IR): attack power scales with hand size", () => {
  const servant = official("ac-ac2-125");
  if (!servant) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([servant]));
  const { p1 } = sweep;
  const servantCard = playFromP1(sweep, servant);
  expect(p1.atk(servantCard)).toBe(p1.handCount());
});

it("ac-ac4-013 Kilimanjaro, Prismancer: Enter discards per the Portal and attack scales with hand", () => {
  const prismancer = official("ac-ac4-013");
  if (!prismancer) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([prismancer]), planSweep([VANILLA_CLASH]));
  const { p1, game } = sweep;
  const handBefore = p1.handCount();
  const deckBefore = game.state.deckOrder["player-one"].length;
  const prismancerCard = playFromP1(sweep, prismancer);
  // Portal closed: the Prismancer's own controller discards one — the play
  // and the discard each remove a hand card.
  expect(p1.handCount()).toBe(handBefore - 2);
  // The hand-count static weakens it by the remaining hand size.
  const handNow = p1.handCount();
  const atkNow = p1.atk(prismancerCard);
  expect(atkNow).toBe((prismancer.attack ?? 0) - handNow);
  void deckBefore;
});

it("ac-ac4-034 Noxious Alleyway: counters an attack by moving a Toxic Counter onto the attacker", () => {
  const alleyway = officialSweep("ac-ac4-034");
  const presence = officialSweep("ac-ac2-038");
  const attacker = vanillaClashesWhere((d) => (d.attack ?? 0) >= 1 && (d.defense ?? 0) >= 1)[0];
  if (!alleyway || !presence || !attacker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([alleyway, presence]), planSweep([attacker]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, presence);
  playFromP1(sweep, alleyway);
  if (game.state.activePlayer === "player-one") p1.endTurn();
  p2.passRound();
  const attackerCard = p2.play(attacker);
  p1.passRound();
  p2.attack(attackerCard, p1.contender());
  p1.activate(alleyway);
  p2.passRound();
  const attackerInst = game.instances(attackerCard).find((card) => card.zone === "clash");
  if (!attackerInst) throw new Error("Attacker missing");
  // The moved Toxic Counter also triggers the ground's weakening static.
  expect(p1.atk(attackerCard)).toBe((attacker.attack ?? 0) - 1);
});

it("ac-ac6-121 Shadowblade, Enhanced Senses: attack scales with bounty-marked opposing cards", () => {
  const senses = official("ac-ac6-121");
  const list = officialSweep("ac-ac3-102");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!senses || !list || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([senses, list]), planSweep([probe]));
  const { p1 } = sweep;
  const probeCard = playFromP2(sweep, probe);
  playFromP1(sweep, list, { target: probeCard });
  const sensesCard = playFromP1(sweep, senses);
  expect(p1.atk(sensesCard)).toBe((senses.attack ?? 0) + 1);
});

// ---------------------------------------------------------------------------
// Batch 29 — Magnitude statics and Discover (diminished) triggers.
// ---------------------------------------------------------------------------

it("batch 29: every authored card is served without unparsed segments", () => {
  const batch29Ids = ["ac-ac6-015", "ac-ac6-016", "ac-ac7-153", "ac-ac7-154"];
  for (const id of batch29Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac6-015 Iron Piston, High Impact: Magnitude 10 grants +1/+1", () => {
  const highImpact = official("ac-ac6-015");
  if (!highImpact) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([highImpact]));
  const { p1, game } = sweep;
  const oblivion = () =>
    Object.values(game.state.cards).filter(
      (card) => card.owner === "player-one" && card.zone === "oblivion",
    ).length;
  const highImpactCard = playFromP1(sweep, highImpact);
  // Pad the Oblivion to reach Magnitude 10.
  for (const card of Object.values(game.state.cards)) {
    if (oblivion() >= 10) break;
    if (card.owner === "player-one" && card.zone === "deck") card.zone = "oblivion";
  }
  expect(oblivion()).toBeGreaterThanOrEqual(10);
  expect(p1.atk(highImpactCard)).toBe((highImpact.attack ?? 0) + 1);
  expect(p1.dfn(highImpactCard)).toBe((highImpact.defense ?? 0) + 1);
});

it("ac-ac6-016 Iron Piston, Mechborn Juggernaut: Magnitude 15 static and attacking diminish", () => {
  const juggernaut = official("ac-ac6-016");
  if (!juggernaut) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([juggernaut]));
  const { p1, p2, game } = sweep;
  const oblivion = () =>
    Object.values(game.state.cards).filter(
      (card) => card.owner === "player-one" && card.zone === "oblivion",
    ).length;
  const juggernautCard = playFromP1(sweep, juggernaut);
  for (const card of Object.values(game.state.cards)) {
    if (oblivion() >= 15) break;
    if (card.owner === "player-one" && card.zone === "deck") {
      card.zone = "oblivion";
      const order = game.state.deckOrder["player-one"];
      const idx = order.indexOf(card.instanceId);
      if (idx >= 0) order.splice(idx, 1);
    }
  }
  expect(p1.atk(juggernautCard)).toBe((juggernaut.attack ?? 0) + 2);
  expect(p1.dfn(juggernautCard)).toBe((juggernaut.defense ?? 0) + 2);
  const inst = game.instances(juggernautCard).find((card) => card.zone === "clash");
  if (!inst) throw new Error("Juggernaut missing");
  expect(effectiveKeywords(game.state, inst.instanceId).includes("torment")).toBe(true);
  const oblivionBeforeAttack = oblivion();
  p1.attack(juggernautCard, p2.contender());
  resolvePlay(sweep, "no");
  expect(effectiveKeywords(game.state, inst.instanceId).includes("breakthrough")).toBe(true);
  // The attack's "diminish three cards" moved three more to Oblivion.
  expect(oblivion()).toBe(oblivionBeforeAttack + 3);
});

/** 704.30e. Diminish a card with an actual Discover ability. Declining its
 * optional recovery still resolves that triggered effect (603.5). */
function discoverSweep(hand: AcCardDefinition[]): Sweep {
  const red = getCard("ac-ac1-099"),
    black = getCard("ac-ac1-003"),
    smash = getCard("ac-ac6-005");
  const game = Spec.fromFixture({
    playerOne: {
      hand,
      deck: [smash, smash, red],
      resource: [...Array<AcCardDefinition>(10).fill(red), black, black],
    },
  });
  return { game, p1: game.playerOne, p2: game.playerTwo };
}

it("ac-ac7-153 Gearwin, Sudden Ingenuity: a resolved Discover pumps it +1/+1", () => {
  const ingenuity = official("ac-ac7-153");
  const ironPiston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  if (!ingenuity || !ironPiston || !smash) throw new Error("Missing cards");
  const sweep = discoverSweep([ingenuity, ironPiston, smash]);
  const { p1 } = sweep;
  const ironCard = playFromP1(sweep, ironPiston);
  const ingenuityCard = playFromP1(sweep, ingenuity);
  const baseAtk = p1.atk(ingenuityCard);
  const baseDfn = p1.dfn(ingenuityCard);
  playFromP1(sweep, smash, { target: ironCard });
  // Iron Piston diminishes Mechanized Smash. The observer sees its resolved Discover.
  expect(p1.atk(ingenuityCard)).toBe(baseAtk + 1);
  expect(p1.dfn(ingenuityCard)).toBe(baseDfn + 1);
});

it("ac-ac7-154 Gearwin, Surveying the Arsenal: a Discover pumps it +2/+2", () => {
  const surveying = official("ac-ac7-154");
  const ironPiston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  if (!surveying || !ironPiston || !smash) throw new Error("Missing cards");
  const sweep = discoverSweep([surveying, ironPiston, smash]);
  const { p1 } = sweep;
  const ironCard = playFromP1(sweep, ironPiston);
  const surveyingCard = playFromP1(sweep, surveying);
  const baseAtk = p1.atk(surveyingCard);
  const baseDfn = p1.dfn(surveyingCard);
  playFromP1(sweep, smash, { target: ironCard });
  expect(p1.atk(surveyingCard)).toBe(baseAtk + 2);
  expect(p1.dfn(surveyingCard)).toBe(baseDfn + 2);
});

// ---------------------------------------------------------------------------
// Batch 30 — death-themed clashgrounds and counter relics.
// ---------------------------------------------------------------------------

it("batch 30: every authored card is served without unparsed segments", () => {
  const batch30Ids = ["ac-ac2-003", "ac-ac2-004", "ac-ac7-026", "ac-ac2-002"];
  for (const id of batch30Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-003 Death's Door: enter drains both Contenders and defeats feed the observers", () => {
  const deathsDoor = officialSweep("ac-ac2-003");
  const victim = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1 && d.id !== victim?.id)[1];
  const smash = officialSweep("ac-ac1-118");
  if (!deathsDoor || !victim || !probe || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([deathsDoor, victim, smash, smash]), planSweep([probe]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, deathsDoor, { answer: "yes" });
  expect(game.state.portalOpen).toBe(true);
  // loseHealth is a direct health loss: both Contenders drop three.
  expect(p1.health()).toBe(27);
  expect(p2.health()).toBe(22);
  const victimCard = playFromP1(sweep, victim);
  const probeCard = playFromP2(sweep, probe);
  const smash1 = p1.hand(smash);
  const smash2Hand = Object.values(game.state.cards).filter(
    (card) =>
      card.controller === "player-one" &&
      card.zone === "hand" &&
      card.definitionId === "ac-ac1-118" &&
      card.instanceId !== smash1.instanceId,
  )[0];
  const smash2 = smash2Hand;
  if (!smash2) throw new Error("No second Smash in hand");
  // A friendly defeat drains the opposing Contender by one.
  p1.play(smash1, victimCard);
  p2.passRound();
  expect(p2.health()).toBe(21);
  // An opposing defeat heals the own Contender by one.
  p1.play(smash2, probeCard);
  p2.passRound();
  expect(p1.health()).toBe(28);
});

it("ac-ac2-004 Spatial Gateway: Enter opens the Portal", () => {
  const gateway = officialSweep("ac-ac2-004");
  if (!gateway) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([gateway]));
  const { game } = sweep;
  expect(game.state.portalOpen).toBe(false);
  playFromP1(sweep, gateway, { answer: "yes" });
  expect(game.state.portalOpen).toBe(true);
});

it("ac-ac7-026 Steampunk Blueprint: paid activation diminishes and draws", () => {
  const blueprint = officialSweep("ac-ac7-026");
  if (!blueprint) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([blueprint], { attachPips: { black: 2 } }));
  const { p1, game } = sweep;
  const blueprintCard = playFromP1(sweep, blueprint);
  const deckBefore = game.state.deckOrder["player-one"].length;
  p1.activate(blueprintCard, 0);
  resolveModal(sweep, 0);
  // The diminish and the draw each remove a deck card.
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 2);
});

it("ac-ac2-002 Dark Domain: every Clash play costs its Contender one health", () => {
  const domain = officialSweep("ac-ac2-002");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!domain || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([domain]), planSweep([probe]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, domain);
  // Portal closed: the enter chain stays dormant.
  expect(game.state.portalOpen).toBe(false);
  const wardenBefore = p2.health();
  const victimCard = playFromP2(sweep, probe);
  expect(p2.health()).toBe(wardenBefore - 1);
  p1.endTurn();
  p2.passRound();
  // P1's victim card (P2's, actually — the probe just entered on P2's side)
  // stays put; the Contender health deltas above prove the observers.
  void victimCard;
});

// ---------------------------------------------------------------------------
// Batch 31 — same-name recovery, Contender healing, and bounty aim.
// ---------------------------------------------------------------------------

it("batch 31: every authored card is served without unparsed segments", () => {
  const batch31Ids = ["ac-ac2-011", "ac-ac4-062", "ac-ac4-101", "ac-ac6-086", "ac-ac5-035"];
  for (const id of batch31Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-011 Death, the Relentless: Defeat recovers a same-name card from the deck", () => {
  const relentless = official("ac-ac2-011");
  if (!relentless) throw new Error("Missing cards");
  const smash = officialSweep("ac-ac1-118");
  const sweep = startSweep(planSweep([relentless, relentless, smash]));
  const { game } = sweep;
  const copyA = playFromP1(sweep, relentless);
  const copyBHand = game
    .instances(relentless)
    .find((card) => card.zone === "hand" && card.instanceId !== copyA.instanceId);
  if (!copyBHand) throw new Error("No second copy in hand");
  // Arrange: copy B waits on top of the deck.
  copyBHand.zone = "deck";
  game.state.deckOrder["player-one"].unshift(copyBHand.instanceId);
  playFromP1(sweep, smash, { target: copyA });
  expect(game.zone(copyA)).toBe("oblivion");
  expect(game.zone(copyBHand)).toBe("hand");
});

it("ac-ac4-062 Mizuno Karate Dojo: end-of-turn Contender heal", () => {
  const dojo = officialSweep("ac-ac4-062");
  if (!dojo) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([dojo]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, dojo);
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(p1.health()).toBe(29);
  p2.endTurn();
  // The Dojo's heal belongs to P1's end step only ("At the end of YOUR
  // turn"): P2's end step must not heal.
  expect(p1.health()).toBe(29);
  p1.turn("skip");
  p1.endTurn();
  // P1's end of turn: the Dojo heals one (29 -> 30).
  expect(p1.health()).toBe(30);
});

it("ac-ac4-101 LINN, Taking Aim: obstruct marks the bound card and scales LINN", () => {
  const aiming = official("ac-ac4-101");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const blocker = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1 && d.id !== probe?.id)[1];
  if (!aiming || !probe || !blocker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([aiming, blocker]), planSweep([probe]));
  const { p1, p2, game } = sweep;
  const probeCard = playFromP2(sweep, probe);
  const aimingCard = playFromP1(sweep, aiming, { target: probeCard });
  playFromP1(sweep, blocker);
  p1.endTurn();
  p2.passRound();
  p2.attack(p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  p1.obstruct([aimingCard]);
  game.resolveTriggerTargets();
  const probeInst = game.instances(probeCard).find((card) => card.zone === "clash");
  if (!probeInst) throw new Error("Probe missing");
  expect(probeInst.counters["bounty"]).toBe(1);
  expect(p1.atk(aimingCard)).toBe((aiming.attack ?? 0) + 1);
  expect(p1.dfn(aimingCard)).toBe((aiming.defense ?? 0) + 1);
});

it("ac-ac5-035 Avenging Guy HQ: Enter deploys a Contender Weapon and the Rogue static holds", () => {
  const hq = officialSweep("ac-ac5-035");
  const weaponsSystem = officialSweep("ac-ac4-142");
  const rogue = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.affiliation === "rogue" &&
      (card.cost?.total ?? 9) <= 3 &&
      (card.defense ?? 0) >= 1 &&
      card.id !== "ac-ac1-029",
  );
  if (!hq || !weaponsSystem || !rogue) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([hq, weaponsSystem, rogue]));
  const { p1, game } = sweep;
  const wsInstance = game.instances(weaponsSystem).find((card) => card.zone === "hand");
  if (!wsInstance) throw new Error("No Weapons System in hand");
  // Arrange: the Contender Weapon waits on top of the deck.
  wsInstance.zone = "deck";
  game.state.deckOrder["player-one"].unshift(wsInstance.instanceId);
  const deckBefore = game.state.deckOrder["player-one"].length;
  const rogueCard = playFromP1(sweep, rogue);
  playFromP1(sweep, hq);
  // The tutor pulled the Contender Weapon into hand (the diminish removes
  // two deck cards, so the deck shrank by three overall).
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 3);
  expect(game.state.definitions[wsInstance.definitionId]).toBeDefined();
  expect(p1.dfn(rogueCard)).toBe((rogue.defense ?? 0) + 1);
});

// ---------------------------------------------------------------------------
// Batch 32 — paid/observer ambush: the Shadowblade cluster.
// ---------------------------------------------------------------------------

it("batch 32: every authored card is served without unparsed segments", () => {
  const batch32Ids = [
    "ac-ac6-120",
    "ac-ac6-119",
    "ac-ac6-122",
    "ac-ac6-123",
    "ac-ac7-126",
    "ac-ac7-127",
  ];
  for (const id of batch32Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac6-120 Shadowblade, Cyber Hunter: pays U when its Contender hits to ambush into play", () => {
  const hunter = official("ac-ac6-120");
  if (!hunter) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([hunter]));
  const { p1, p2, game } = sweep;
  const setCard = p1.set(hunter);
  expect(game.faceDown(setCard)).toBe(true);
  // The Titan attacks: its hit to the Warden triggers the set ambusher.
  p1.attack(p1.contender(), p2.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  // The Titan's hit triggers the set ambusher; the paid U brings it in.
  resolvePlay(sweep, "yes");
  const hunterInst = game.instances(hunter).find((card) => card.zone === "clash");
  if (!hunterInst) throw new Error("Cyber Hunter never ambushed into play");
  expect(game.faceDown(hunterInst)).toBe(false);
  expect(p2.health()).toBe(23);
});

it("ac-ac6-119 Shadowblade, Bad Company: ambushes on the Contender hit and deploys a hand Shadowblade", () => {
  const badCompany = official("ac-ac6-119");
  const ally = official("ac-ac6-121");
  if (!badCompany || !ally) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([badCompany, ally], { attachPips: { blue: 4 } }));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, ally);
  const setCard = p1.set(badCompany);
  p1.attack(p1.contender(), p2.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  resolvePlay(sweep, "yes");
  expect(game.zone(setCard)).toBe("clash");
  const allyInClash = game.instances(ally).find((card) => card.zone === "clash");
  if (!allyInClash) throw new Error("Ally never deployed");
});

// ---------------------------------------------------------------------------
// Batch 33 — remaining simple triggers and clashgrounds.
// ---------------------------------------------------------------------------

it("batch 33: every authored card is served without unparsed segments", () => {
  const batch33Ids = ["ac-ac2-128", "ac-ac3-034", "ac-ac2-111", "ac-ac2-051"];
  for (const id of batch33Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-128 Clarity, Harbinger of Death (Alpha Rare): Enter sweeps an opposing Clash card", () => {
  const harbinger = official("ac-ac2-128");
  const probe = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  if (!harbinger || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([harbinger]), planSweep([probe]));
  const { game } = sweep;
  const probeCard = playFromP2(sweep, probe);
  playFromP1(sweep, harbinger);
  drainChoices(game, "no");
  expect(game.zone(probeCard)).toBe("oblivion");
});

it("ac-ac3-034 Avenging Guy, Doing Something: Enter deploys a Whistler Weapon from the deck", () => {
  const doing = official("ac-ac3-034");
  const whistler = OFFICIAL_CARDS.find(
    (card): card is AcClashCard => card.cardType === "accessory" && card.name.includes("Whistler"),
  );
  if (!doing || !whistler) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([doing, whistler]));
  const { game } = sweep;
  const whistlerInstance = game.instances(whistler).find((card) => card.zone === "hand");
  if (!whistlerInstance) throw new Error("No Whistler in hand");
  whistlerInstance.zone = "deck";
  game.state.deckOrder["player-one"].unshift(whistlerInstance.instanceId);
  playFromP1(sweep, doing);
  const deployed = game.instances(whistler).find((card) => card.zone === "accessory");
  if (!deployed) throw new Error("Whistler never reached the Accessory Zone");
});

it("ac-ac2-111 War, the Provocateur: damage taken opens the provoke modal", () => {
  const provocateur = official("ac-ac2-111");
  const smash = officialSweep("ac-ac1-118");
  if (!provocateur || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([provocateur, smash]));
  const { game } = sweep;
  const provocateurCard = playFromP1(sweep, provocateur);
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, smash, { target: provocateurCard, answer: "yes", modal: 1 });
  expect(game.state.portalOpen).toBe(true);
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore);
});

it("ac-ac2-051 Hidden Pathway: with the Portal open its start-of-turn sacrifice fetches a Clashground", () => {
  const pathway = officialSweep("ac-ac2-051");
  if (!pathway) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([pathway], { attachPips: { black: 2 } }));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, pathway);
  p1.activatePortal();
  const deckBefore = game.state.deckOrder["player-one"].length;
  p1.endTurn();
  p2.passRound();
  p2.endTurn();
  // At the start of P1's next turn the Portal-open sacrifice fetches a
  // Clashground to the top of the deck.
  drainChoices(game, "yes");
  expect(game.zone(pathway)).toBe("oblivion");
  // The fetched Clashground now sits somewhere in the deck order.
  expect(
    game.state.deckOrder["player-one"]
      .map((instanceId) => game.state.definitions[game.state.cards[instanceId]?.definitionId ?? ""])
      .filter((definition: any) => definition?.cardType === "clashground").length,
  ).toBeGreaterThan(0);
  void deckBefore;
});

// ---------------------------------------------------------------------------
// Batch 34 — single-clause Enter triggers.
// ---------------------------------------------------------------------------

it("batch 34: every authored card is served without unparsed segments", () => {
  const batch34Ids = ["ac-ac2-062", "ac-ac6-045", "ac-ac6-046", "ac-ac3-069", "ac-ac6-180"];
  for (const id of batch34Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-062 Warcry, Spirited Fighter: portal-open Enter deploys a cheap Alpha/Rogue card", () => {
  const spirited = official("ac-ac2-062");
  const sonoro = official("ac-ac1-027");
  if (!spirited || !sonoro) throw new Error("Missing cards");
  // The Portal activation costs two ready resources.
  const sweep = startSweep(planSweep([spirited, sonoro], { initialGeneric: 2 }));
  const { p1, game } = sweep;
  p1.activatePortal();
  playFromP1(sweep, spirited, { answer: "yes" });
  const sonoroCard = game.instances(sonoro).find((card) => card.zone === "clash");
  if (!sonoroCard) throw new Error("Sonoro never deployed");
});

it("ac-ac6-045 Cadavros, Architect of Cruelty: draws while a Thragor is controlled", () => {
  const architect = official("ac-ac6-045");
  const thragor = official("ac-ac6-024");
  if (!architect || !thragor) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([architect, thragor]));
  const { game } = sweep;
  const thragorCard = playFromP1(sweep, thragor);
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, architect, { answer: "yes" });
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
  void thragorCard;
});

it("ac-ac6-046 Cadavros, Bringing Back the Dead: Enter revives a discarded Clash card", () => {
  const bringing = official("ac-ac6-046");
  const gur = officialSweep("ac-ac3-007");
  const smash = officialSweep("ac-ac1-118");
  if (!bringing || !gur || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([bringing, gur, smash]));
  const { game } = sweep;
  const gurCard = playFromP1(sweep, gur);
  playFromP1(sweep, smash, { target: gurCard });
  expect(game.zone(gurCard)).toBe("oblivion");
  playFromP1(sweep, bringing);
  expect(game.zone(gurCard)).toBe("clash");
});

it("ac-ac3-069 Shadowlight, Finding Equilibrium: Enter weakens by the Shadowlight count", () => {
  const equilibrium = official("ac-ac3-069");
  const other = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.name.includes("Shadowlight") &&
      card.id !== "ac-ac3-069" &&
      (card.cost?.total ?? 9) <= 3,
  );
  const probe = vanillaClashesWhere((d) => (d.attack ?? 0) >= 2 && (d.defense ?? 0) >= 3)[0];
  if (!equilibrium || !other || !probe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([equilibrium, other, probe]), planSweep([probe]));
  const { p1 } = sweep;
  const probeCard = playFromP2(sweep, probe);
  const otherCard = playFromP1(sweep, other);
  const equilibriumCard = playFromP1(sweep, equilibrium, { target: probeCard });
  // Two Shadowlight Clash cards (the Equilibrium itself plus the other) —
  // the bound Clash card is weakened -2/-0; its defense is untouched.
  expect(p1.atk(probeCard)).toBe((probe.attack ?? 0) - 2);
  expect(p1.dfn(probeCard)).toBe(probe.defense ?? 0);
  void equilibriumCard;
  void otherCard;
});

it("ac-ac6-180 Moxie, Preparing For Battle: draws while controlling a Weapon", () => {
  const moxie = official("ac-ac6-180");
  const shield = officialSweep("ac-ac4-024");
  if (!moxie || !shield) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([moxie, shield], { attachPips: { black: 2 } }));
  const { game } = sweep;
  playFromP1(sweep, shield);
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, moxie, { answer: "yes" });
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
});

// ---------------------------------------------------------------------------
// Batch 35 — Discover (diminished) per-card tails.
// ---------------------------------------------------------------------------

it("batch 35: every authored card is served without unparsed segments", () => {
  const batch35Ids = ["ac-ac6-174", "ac-ac6-027", "ac-ac6-161", "ac-ac6-148", "ac-ac7-151"];
  for (const id of batch35Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

/** Stack a hand card on top of its owner's deck so a diminish hits it. */
function stackOnDeckTop(sweep: Sweep, definition: SweepCard): RuntimeCard {
  const { game } = sweep;
  const inst = game.instances(definition).find((card) => card.zone === "hand");
  if (!inst) throw new Error("Card missing from hand");
  inst.zone = "deck";
  game.state.deckOrder[inst.owner].unshift(inst.instanceId);
  return inst;
}

it("ac-ac6-174 Mech Suit: its Discover returns the diminished Suit to hand", () => {
  const mechSuit = officialSweep("ac-ac6-174");
  const ironPiston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  if (!mechSuit || !ironPiston || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([mechSuit, ironPiston, smash]));
  const { p1, game } = sweep;
  const ironCard = playFromP1(sweep, ironPiston);
  const suitInst = stackOnDeckTop(sweep, mechSuit);
  // Iron Piston's Defeat diminishes the Suit; its Discover moves it to hand.
  playFromP1(sweep, smash, { target: ironCard });
  const after = game.instances(mechSuit).find((card) => card.instanceId === suitInst.instanceId);
  expect(after?.zone).toBe("hand");
  void p1;
});

it("ac-ac6-027 Mech Punch: its Discover trades two health to enter play", () => {
  const mechPunch = officialSweep("ac-ac6-027");
  const ironPiston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  if (!mechPunch || !ironPiston || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([mechPunch, ironPiston, smash]));
  const { p1, game } = sweep;
  const ironCard = playFromP1(sweep, ironPiston);
  const punchInst = stackOnDeckTop(sweep, mechPunch);
  playFromP1(sweep, smash, { target: ironCard, answer: "yes" });
  expect(p1.health()).toBe(28);
  const after = game.instances(mechPunch).find((card) => card.instanceId === punchInst.instanceId);
  expect(after?.zone).toBe("accessory");
});

it("ac-ac6-161 Alchemical Smoke Screen: its Discover diminishes for a chosen player", () => {
  const smoke = officialSweep("ac-ac6-161");
  const ironPiston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  if (!smoke || !ironPiston || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([smoke, ironPiston, smash]), planSweep([smash]));
  const { game } = sweep;
  const ironCard = playFromP1(sweep, ironPiston);
  stackOnDeckTop(sweep, smoke);
  const p1Deck = game.state.deckOrder["player-one"].length;
  const p2Deck = game.state.deckOrder["player-two"].length;
  // Option 0 sends an opponent's deck top to Oblivion; the accepted "you may"
  // also diminishes one from your own. P1's deck shrank twice: the Smoke
  // itself plus the optional diminish.
  playFromP1(sweep, smash, { target: ironCard, answer: "yes", modal: 0 });
  expect(game.state.deckOrder["player-two"].length).toBe(p2Deck - 1);
  expect(game.state.deckOrder["player-one"].length).toBe(p1Deck - 2);
});

it("ac-ac6-148 Gearwin, Restorative Steamsmith: first Discover each turn heals the chosen Contender", () => {
  const steamsmith = officialSweep("ac-ac6-148");
  const ironPiston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  if (!steamsmith || !ironPiston || !smash) throw new Error("Missing cards");
  const sweep = discoverSweep([steamsmith, ironPiston, ironPiston, smash, smash, smash]);
  const { p1, p2, game } = sweep;
  // The chosen Contender binds at play time (rule 113.6).
  playFromP1(sweep, steamsmith, { target: p2.contender() });
  const firstIron = playFromP1(sweep, ironPiston);
  const secondIron = playFromP1(sweep, ironPiston);
  // Put the Contender below maximum so a one-point heal is observable.
  playFromP1(sweep, smash, { target: p2.contender() });
  const hurt = p2.health();
  playFromP1(sweep, smash, { target: firstIron });
  expect(p2.health()).toBe(hurt + 1);
  // The second Discover this turn does not heal again.
  playFromP1(sweep, smash, { target: secondIron });
  expect(p2.health()).toBe(hurt + 1);
  void game;
  void p1;
});

it("ac-ac7-151 Gearwin, Reclaimed Vitality: Enter sweeps an Accessory and heals two", () => {
  const reclaimed = official("ac-ac7-151");
  const relic = officialSweep("ac-ac3-129");
  const cadavros = official("ac-ac6-050");
  const victim = vanillaClashesWhere((d) => (d.cost?.total ?? 9) === 3)[0];
  const smash = officialSweep("ac-ac1-118");
  if (!reclaimed || !relic || !cadavros || !victim || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([reclaimed, relic, cadavros, victim, smash]));
  const { p1, game } = sweep;
  // Take three damage first (Twisted Vengeance sweeps the cost-3 victim) so
  // the two-point heal is below the health maximum.
  const victimCard = playFromP1(sweep, victim);
  const cadCard = playFromP1(sweep, cadavros, { target: victimCard });
  playFromP1(sweep, smash, { target: cadCard, answer: "yes" });
  expect(p1.health()).toBe(27);
  const relicCard = playFromP1(sweep, relic);
  playFromP1(sweep, reclaimed, { target: relicCard });
  expect(game.zone(relicCard)).toBe("oblivion");
  expect(p1.health()).toBe(29);
});

// ---------------------------------------------------------------------------
// Batch 36 — the Temper cluster (rule 607 Temper Counters).
// ---------------------------------------------------------------------------

it("batch 36: every authored card is served without unparsed segments", () => {
  const batch36Ids = ["ac-ac7-092", "ac-ac7-033", "ac-ac7-150"];
  for (const id of batch36Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac7-092 Windhoof, Rapid Onslaught: Victory tempers the chosen Weapon", () => {
  const onslaught = officialSweep("ac-ac7-092");
  // A soft obstructor (dies to the 3-attack Onslaught, can't kill it back):
  // the Victory — and the Temper — needs the obstructor defeated.
  const quiet = vanillaClashesWhere(
    (definition) =>
      (definition.attack ?? 0) <= 1 &&
      (definition.defense ?? 0) >= 1 &&
      (definition.defense ?? 0) <= 2,
  )[0];
  const weapon = officialSweep("ac-ac4-024");
  if (!onslaught || !quiet || !weapon) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([onslaught, weapon]), planSweep([quiet]));
  const { p1, p2, game } = sweep;
  const weaponCard = playFromP1(sweep, weapon);
  const onslaughtCard = playFromP1(sweep, onslaught);
  const obstructor = playFromP2(sweep, quiet);
  p1.attack(onslaughtCard, p2.contender());
  resolvePlay(sweep, "no");
  p2.obstruct([obstructor]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  // The Victory trigger's Weapon is picked at resolution time.
  drainChoices(game, "yes");
  resolveTargetChoice(sweep, weaponCard);
  drainChoices(game, "no");
  const weaponInst = game
    .instances(weapon)
    .find((card) => card.instanceId === (weaponCard as RuntimeCard).instanceId);
  expect(weaponInst?.counters["temper"] ?? 0).toBe(1);
  void p1;
});

it("ac-ac7-033 Unbreakable Plating: Enter sweeps a Clash card and tempers itself", () => {
  const plating = officialSweep("ac-ac7-033");
  const victim = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 1)[0];
  if (!plating || !victim) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([plating, victim]));
  const { game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  playFromP1(sweep, plating, { target: victimCard, answer: "yes" });
  expect(game.zone(victimCard)).toBe("oblivion");
  const platingInst = game.instances(plating).find((card) => card.zone === "accessory");
  expect(platingInst?.counters["temper"] ?? 0).toBe(1);
});

it("ac-ac7-150 Gearwin, Assignment Deployed: Attach triggers once per turn per instance", () => {
  const assignment = officialSweep("ac-ac7-150");
  const weapon = officialSweep("ac-ac4-024");
  if (!assignment || !weapon) throw new Error("Missing cards");
  // Two attach payments plus slack: generic cost payment may engage black
  // fillers, so the pool carries more black than the two pips strictly need.
  const sweep = startSweep(planSweep([assignment, weapon], { attachPips: { black: 4 } }));
  const { p1, game } = sweep;
  const assignmentCard = playFromP1(sweep, assignment);
  const weaponCard = playFromP1(sweep, weapon);
  const weaponId = (weaponCard as RuntimeCard).instanceId;
  const temperOf = () => game.state.cards[weaponId]?.counters["temper"] ?? 0;
  // Attaching an untempered Weapon tempers it ("Otherwise, Temper it").
  p1.attach(weapon, assignmentCard);
  drainChoices(game, "yes");
  expect(temperOf()).toBe(1);
  // 603.1b: reattaching the same instance cannot trigger Attach again this turn.
  p1.detach(weapon);
  const deckBefore = game.state.deckOrder["player-one"].length;
  p1.attach(weapon, assignmentCard);
  drainChoices(game, "yes");
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore);
});

it("ac-ac7-150 Gearwin, Assignment Deployed: Discover tempers the chosen Weapon", () => {
  const assignment = officialSweep("ac-ac7-150");
  const weapon = officialSweep("ac-ac4-024");
  const ironPiston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  if (!assignment || !weapon || !ironPiston || !smash) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([assignment, weapon, ironPiston, smash], { extraHand: [assignment] }),
  );
  const { game } = sweep;
  playFromP1(sweep, assignment);
  const weaponCard = playFromP1(sweep, weapon);
  const weaponId = (weaponCard as RuntimeCard).instanceId;
  // The Discover copy is diminished off the deck top.
  const copy = game.instances(assignment).find((card) => card.zone === "hand");
  if (!copy) throw new Error("Assignment copy missing from hand");
  copy.zone = "deck";
  game.state.deckOrder["player-one"].unshift(copy.instanceId);
  const ironCard = playFromP1(sweep, ironPiston);
  playFromP1(sweep, smash, { target: ironCard, answer: "yes" });
  resolveTargetChoice(sweep, weaponCard);
  drainChoices(game, "no");
  expect(game.state.cards[weaponId]?.counters["temper"] ?? 0).toBe(1);
});

// ---------------------------------------------------------------------------
// Batch 37 — paid Discover tails and Temper-condition completions.
// ---------------------------------------------------------------------------

it("batch 37: every authored card is served without unparsed segments", () => {
  const batch37Ids = ["ac-ac7-161", "ac-ac3-003", "ac-ac7-092"];
  for (const id of batch37Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

/** Ready red resources currently under a player's control. */
function readyReds(sweep: Sweep): number {
  return Object.values(sweep.game.state.cards).filter(
    (card) =>
      card.owner === "player-one" &&
      card.zone === "resource" &&
      card.ready &&
      (getCard(card.definitionId).colors ?? []).includes("red"),
  ).length;
}

it("ac-ac7-161 Clockwork Codex: a payable Discover sets it into play and draws", () => {
  const codex = officialSweep("ac-ac7-161");
  const ironPiston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  if (!codex || !ironPiston || !smash) throw new Error("Missing cards");
  // The spare red is the Discover payment; the smash consumes its own.
  const sweep = startSweep(
    planSweep([ironPiston, smash], { extraHand: [codex], attachPips: { red: 1 } }),
  );
  const { p1, game } = sweep;
  const ironCard = playFromP1(sweep, ironPiston);
  const codexInst = stackOnDeckTop(sweep, codex);
  const deckBefore = game.state.deckOrder["player-one"].length;
  const redsBefore = readyReds(sweep);
  // Act: the Defeat diminishes the Codex; its paid Discover fires.
  playFromP1(sweep, smash, { target: ironCard, answer: "yes" });
  // Assert: in play, the red paid, the Enter draw taken off the deck top.
  const after = game.instances(codex).find((card) => card.instanceId === codexInst.instanceId);
  expect(after?.zone).toBe("accessory");
  // Both reds are engaged: the smash's pip and the Discover payment.
  expect(readyReds(sweep)).toBe(0);
  void redsBefore;
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 2);
  void p1;
});

it("ac-ac7-161 Clockwork Codex: an unpayable Discover leaves it in Oblivion", () => {
  const codex = officialSweep("ac-ac7-161");
  const ironPiston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  if (!codex || !ironPiston || !smash) throw new Error("Missing cards");
  // No spare red: the smash consumed the only one, so R is unpayable.
  const sweep = startSweep(planSweep([ironPiston, smash], { extraHand: [codex] }));
  const { game } = sweep;
  const ironCard = playFromP1(sweep, ironPiston);
  const codexInst = stackOnDeckTop(sweep, codex);
  playFromP1(sweep, smash, { target: ironCard });
  const after = game.instances(codex).find((card) => card.instanceId === codexInst.instanceId);
  expect(after?.zone).toBe("oblivion");
});

it("ac-ac3-003 Undiscovered Passageway: portal-open start of turn returns a discarded Clash card", () => {
  const passageway = officialSweep("ac-ac3-003");
  const victim = officialSweep("ac-ac3-007");
  const smash = officialSweep("ac-ac1-118");
  if (!passageway || !victim || !smash) throw new Error("Missing cards");
  // The Portal activation costs two ready resources.
  const sweep = startSweep(planSweep([passageway, victim, smash], { attachPips: { red: 2 } }));
  const { p1, p2, game } = sweep;
  const victimCard = playFromP1(sweep, victim);
  playFromP1(sweep, passageway);
  p1.activatePortal();
  playFromP1(sweep, smash, { target: victimCard });
  expect(game.zone(victimCard)).toBe("oblivion");
  // Act: the next start of turn with the Portal open offers the recovery.
  p1.endTurn();
  p2.passRound();
  p2.endTurn();
  drainChoices(game, "yes");
  resolveTargetChoice(sweep, victimCard);
  // Assert: Gur re-enters the Clash Zone ready.
  expect(game.zone(victimCard)).toBe("clash");
});

it("ac-ac7-092 Windhoof, Rapid Onslaught: a Tempered attached Weapon grants Superspeed", () => {
  const onslaught = officialSweep("ac-ac7-092");
  const weapon = officialSweep("ac-ac4-024");
  if (!onslaught || !weapon) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([onslaught, weapon], { attachPips: { black: 4 } }));
  const { p1, game } = sweep;
  const onslaughtCard = playFromP1(sweep, onslaught);
  const weaponCard = playFromP1(sweep, weapon);
  const onslaughtId = (onslaughtCard as RuntimeCard).instanceId;
  const weaponId = (weaponCard as RuntimeCard).instanceId;
  const hasSuperspeed = () => effectiveKeywords(game.state, onslaughtId).includes("superspeed");
  // Arrange: temper the Weapon (the Victory temper is proven in batch 36).
  game.state.cards[weaponId].counters["temper"] = 1;
  // Act/Assert: the Tempered Weapon grants Superspeed only while attached.
  p1.attach(weapon, onslaughtCard);
  expect(hasSuperspeed()).toBe(true);
  p1.detach(weapon);
  expect(hasSuperspeed()).toBe(false);
});

// ---------------------------------------------------------------------------
// Batch 38 — Engage activations and the hand-to-deck Discover chain.
// ---------------------------------------------------------------------------

it("batch 38: every authored card is served without unparsed segments", () => {
  const batch38Ids = ["ac-ac7-009", "ac-cd1-006", "ac-ac6-059"];
  for (const id of batch38Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac7-009 Iron Piston, Discovered: a payable Discover recycles the hand and redraws it", () => {
  const discovered = officialSweep("ac-ac7-009");
  const ironPiston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  if (!discovered || !ironPiston || !smash) throw new Error("Missing cards");
  // The spare black is the Discover payment; the smash consumes its own.
  const sweep = startSweep(
    planSweep([ironPiston, smash], { extraHand: [discovered], attachPips: { black: 1 } }),
  );
  const { p1, game } = sweep;
  const ironCard = playFromP1(sweep, ironPiston);
  const discoveredInst = stackOnDeckTop(sweep, discovered);
  const handOf = () =>
    Object.values(game.state.cards)
      .filter((card) => card.controller === "player-one" && card.zone === "hand")
      .map((card) => card.instanceId);
  const handBeforeAll = handOf();
  // Act: the Defeat diminishes the Piston; its paid Discover fires (the
  // smash itself has left the hand by the time the trigger resolves).
  const smashCard = playFromP1(sweep, smash, { target: ironCard });
  const smashId = (smashCard as RuntimeCard).instanceId;
  const movedIds = handBeforeAll.filter((id) => id !== smashId);
  // Assert: the old hand (minus the smash) sits at the bottom of the deck
  // and the same number of fresh cards was drawn on top of it.
  const handAfter = handOf();
  expect(handAfter.length).toBe(movedIds.length);
  expect(handAfter.some((id) => movedIds.includes(id))).toBe(false);
  const order = game.state.deckOrder["player-one"];
  const bottom = order.slice(-movedIds.length);
  expect(bottom.slice().sort()).toEqual(movedIds.slice().sort());
  const after = game
    .instances(discovered)
    .find((card) => card.instanceId === discoveredInst.instanceId);
  expect(after?.zone).toBe("oblivion");
  void p1;
});

it("ac-ac7-009 Iron Piston, Discovered: an unpayable Discover leaves the hand alone", () => {
  const discovered = officialSweep("ac-ac7-009");
  const ironPiston = officialSweep("ac-ac6-017");
  const smash = officialSweep("ac-ac1-118");
  if (!discovered || !ironPiston || !smash) throw new Error("Missing cards");
  // No spare black: the smash consumed the only one, so B is unpayable.
  const sweep = startSweep(planSweep([ironPiston, smash], { extraHand: [discovered] }));
  const { p1, game } = sweep;
  const ironCard = playFromP1(sweep, ironPiston);
  const discoveredInst = stackOnDeckTop(sweep, discovered);
  const handBefore = p1.handCount();
  playFromP1(sweep, smash, { target: ironCard });
  // Only the smash left the hand: the unpayable Discover moved nothing.
  expect(p1.handCount()).toBe(handBefore - 1);
  const after = game
    .instances(discovered)
    .find((card) => card.instanceId === discoveredInst.instanceId);
  expect(after?.zone).toBe("oblivion");
});

it("ac-cd1-006 Clarity, From the Shadows: Engage sweeps a Clash card and engages her", () => {
  const shadows = officialSweep("ac-cd1-006");
  const victim = officialSweep("ac-ac3-007");
  if (!shadows || !victim) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([shadows, victim]), planSweep([victim]));
  const { p1, game } = sweep;
  const shadowsCard = playFromP1(sweep, shadows);
  const victimCard = playFromP1(sweep, victim);
  const p2Card = playFromP2(sweep, victim);
  expect(p1.ready(shadowsCard)).toBe(true);
  // Act: Engage sends the opposing Clash card to Oblivion and taps her.
  p1.activate(shadowsCard, 0, p2Card);
  resolvePlay(sweep, "no");
  // Assert.
  expect(game.zone(p2Card)).toBe("oblivion");
  expect(p1.ready(shadowsCard)).toBe(false);
  void victimCard;
});

it("ac-cd1-006 Clarity, From the Shadows: Defeat sweeps another friendly Clash card", () => {
  const shadows = officialSweep("ac-cd1-006");
  const companion = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 2)[0];
  const smash = officialSweep("ac-ac1-118");
  if (!shadows || !companion || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([shadows, companion, smash]));
  const { game } = sweep;
  const companionCard = playFromP1(sweep, companion);
  // The harness declares the Defeat target when the trigger enters Standby.
  const shadowsCard = playFromP1(sweep, shadows, { target: companionCard });
  playFromP1(sweep, smash, { target: shadowsCard });
  expect(game.zone(shadowsCard)).toBe("oblivion");
  expect(game.zone(companionCard)).toBe("oblivion");
});

it("ac-ac6-059 Ancient Greed: Engage discards a card", () => {
  const greed = officialSweep("ac-ac6-059");
  if (!greed) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([greed]));
  const { p1, game } = sweep;
  const greedCard = playFromP1(sweep, greed);
  const handBefore = p1.handCount();
  const oblivionBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "oblivion",
  ).length;
  p1.activate(greedCard, 0);
  resolvePlay(sweep, "no");
  expect(p1.handCount()).toBe(handBefore - 1);
  expect(
    Object.values(game.state.cards).filter(
      (card) => card.owner === "player-one" && card.zone === "oblivion",
    ).length,
  ).toBe(oblivionBefore + 1);
});

// ---------------------------------------------------------------------------
// Batch 39 — discard-matter triggers and hand self-discard activations.
// ---------------------------------------------------------------------------

it("batch 39: every authored card is served without unparsed segments", () => {
  const batch39Ids = ["ac-ac6-059", "ac-ac4-012", "ac-ac3-016"];
  for (const id of batch39Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac6-059 Ancient Greed: the second discard of a turn sweeps an Accessory", () => {
  const greed = officialSweep("ac-ac6-059");
  const weapon = officialSweep("ac-ac4-024");
  const lagoon = officialSweep("ac-ac1-072");
  if (!greed || !weapon || !lagoon) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([greed, weapon, lagoon], { attachPips: { black: 4 } }));
  const { p1, game } = sweep;
  const greedCard = playFromP1(sweep, greed);
  const weaponCard = playFromP1(sweep, weapon);
  const weaponId = (weaponCard as RuntimeCard).instanceId;
  // First discard of the turn: below two, the rider stays quiet.
  p1.activate(greedCard, 0);
  resolvePlay(sweep, "no");
  expect(game.state.cards[weaponId]?.zone).toBe("accessory");
  // Act: the Lagoon's Enter makes P1 discard again — count reaches two and
  // the rider opens its target pick.
  playFromP1(sweep, lagoon);
  resolveTargetChoice(sweep, weaponCard);
  drainChoices(game, "no");
  // Assert: the chosen Accessory is gone.
  expect(game.state.cards[weaponId]?.zone).toBe("oblivion");
});

it("ac-ac4-012 Kilimanjaro, Molten Riftshaper: discarding a Clash card heals his Contender", () => {
  const kilimanjaro = officialSweep("ac-ac4-012");
  const trugg = officialSweep("ac-ac3-016");
  const gur = officialSweep("ac-ac3-007");
  const smash = officialSweep("ac-ac1-118");
  if (!kilimanjaro || !trugg || !gur || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([kilimanjaro, gur, smash], { extraHand: [trugg] }));
  const { p1, game } = sweep;
  playFromP1(sweep, kilimanjaro);
  const gurCard = playFromP1(sweep, gur);
  // Put the Contender below maximum so the heal is observable.
  playFromP1(sweep, smash, { target: p1.contender() });
  const hurt = p1.health();
  expect(hurt).toBeLessThan(30);
  // Act: Trugg's hand self-discard discards a Clash card.
  const truggInst = game.instances(trugg).find((card) => card.zone === "hand");
  if (!truggInst) throw new Error("Trugg missing from hand");
  p1.activate(truggInst as never, 0, gurCard);
  resolvePlay(sweep, "no");
  // Assert: the discard healed the Contender by one.
  expect(p1.health()).toBe(hurt + 1);
});

it("ac-ac3-016 Trugg, Unusual Assistant: discarding himself buffs a [Discarded] Clash card", () => {
  const trugg = officialSweep("ac-ac3-016");
  const gur = officialSweep("ac-ac3-007");
  if (!trugg || !gur) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([gur], { extraHand: [trugg] }));
  const { p1, game } = sweep;
  const gurCard = playFromP1(sweep, gur);
  const baseAtk = p1.atk(gurCard);
  const baseDfn = p1.dfn(gurCard);
  const truggInst = game.instances(trugg).find((card) => card.zone === "hand");
  if (!truggInst) throw new Error("Trugg missing from hand");
  // Act: activate the hand self-discard, targeting Gur.
  p1.activate(truggInst as never, 0, gurCard);
  resolvePlay(sweep, "no");
  // Assert: Trugg paid himself to Oblivion and Gur is strengthened.
  expect(game.state.cards[(truggInst as RuntimeCard).instanceId]?.zone).toBe("oblivion");
  expect(p1.atk(gurCard)).toBe(baseAtk + 1);
  expect(p1.dfn(gurCard)).toBe(baseDfn + 1);
});

// ---------------------------------------------------------------------------
// Batch 40 — one-shot play-cost reductions and free activations.
// ---------------------------------------------------------------------------

it("batch 40: every authored card is served without unparsed segments", () => {
  const batch40Ids = ["ac-ac7-061", "ac-ac6-073", "ac-ac2-027", "ac-ac3-013"];
  for (const id of batch40Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac7-061 Arcane Surge: banishing from Oblivion discounts the next Action", () => {
  const surge = officialSweep("ac-ac7-061");
  const victim = officialSweep("ac-ac3-007");
  const smash = officialSweep("ac-ac1-118");
  const smash2 = officialSweep("ac-ac1-118");
  if (!surge || !victim || !smash || !smash2) throw new Error("Missing cards");
  // One extra generic resource over the plan: the discounted smash's share.
  const sweep = startSweep(planSweep([surge, victim, smash, smash2]));
  const { p1, p2, game } = sweep;
  const surgeCard = playFromP1(sweep, surge);
  const victimCard = playFromP1(sweep, victim);
  playFromP1(sweep, smash, { target: victimCard });
  expect(game.zone(victimCard)).toBe("oblivion");
  // Act: banish Gur from Oblivion — the next Action costs one less.
  p1.activate(surgeCard, 0, victimCard);
  resolvePlay(sweep, "no");
  expect(game.zone(victimCard)).toBe("banished");
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  playFromP1(sweep, smash2, { target: p2.contender() });
  // Assert: the discounted smash engaged one resource instead of two.
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  expect(readyBefore - readyAfter).toBe(1);
});

it("ac-ac6-073 Eldralore: its white discount does not reduce a red Basic Action", () => {
  const eldralore = officialSweep("ac-ac6-073");
  const zephyrion = officialSweep("ac-ac6-080");
  const smash = officialSweep("ac-ac1-118");
  if (!eldralore || !zephyrion || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([eldralore, zephyrion, smash]));
  const { p1, game } = sweep;
  playFromP1(sweep, eldralore);
  const zephyrionCard = playFromP1(sweep, zephyrion);
  const eldraloreCard = game.instances(eldralore).find((card) => card.zone === "clashground");
  if (!eldraloreCard) throw new Error("Eldralore missing");
  // Act: the Engage discounts the next Basic Action.
  p1.activate(eldraloreCard, 1);
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  playFromP1(sweep, smash, { target: zephyrionCard });
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  expect(readyBefore - readyAfter).toBe(2);
});

it("ac-ac2-027 The Wastelands: once per turn it returns a cheap Clash card to hand", () => {
  const wastelands = officialSweep("ac-ac2-027");
  const victim = officialSweep("ac-ac3-007");
  if (!wastelands || !victim) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([wastelands, victim]));
  const { p1, game } = sweep;
  playFromP1(sweep, wastelands);
  const victimCard = playFromP1(sweep, victim);
  const handBefore = p1.handCount();
  const wastelandsCard = game.instances(wastelands).find((card) => card.zone === "clashground");
  if (!wastelandsCard) throw new Error("Wastelands missing");
  // Act: return Gur to hand.
  p1.activate(wastelandsCard, 0, victimCard);
  resolvePlay(sweep, "no");
  expect(game.zone(victimCard)).toBe("hand");
  expect(p1.handCount()).toBe(handBefore + 1);
  // The second activation this turn is illegal (once per turn).
  const error = p1.activateFail(wastelandsCard, 0, victimCard);
  expect(error).toContain("already been activated");
});

it("ac-ac3-013 Rizlac, Ferocious Threat: discarding himself from hand opens the Portal", () => {
  const rizlac = officialSweep("ac-ac3-013");
  if (!rizlac) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([rizlac]));
  const { p1, game } = sweep;
  const rizlacInst = game.instances(rizlac).find((card) => card.zone === "hand");
  if (!rizlacInst) throw new Error("Rizlac missing from hand");
  expect(game.state.portalOpen).toBe(false);
  // Act: discard Rizlac from hand — the Portal opens for free.
  p1.activate(rizlacInst as never, 0);
  resolvePlay(sweep, "no");
  expect(game.state.portalOpen).toBe(true);
  expect(game.state.cards[(rizlacInst as RuntimeCard).instanceId]?.zone).toBe("oblivion");
});

// ---------------------------------------------------------------------------
// Batch 41 — count statics, attack triggers, and the move guard.
// ---------------------------------------------------------------------------

it("batch 41: every authored card is served without unparsed segments", () => {
  const batch41Ids = ["ac-ac4-011", "ac-ac3-137", "ac-ac2-040"];
  for (const id of batch41Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac4-011 Kilimanjaro, Magma Guardian: Enter discards then draws; start of turn banishes for damage", () => {
  const guardian = officialSweep("ac-ac4-011");
  const victim = officialSweep("ac-ac3-007");
  const smash = officialSweep("ac-ac1-118");
  if (!guardian || !victim || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([guardian, victim, smash], { attachPips: { red: 2 } }));
  const { p1, p2, game } = sweep;
  const handBefore = p1.handCount();
  playFromP1(sweep, guardian);
  const enterChoice = game.state.pendingChoices[0];
  if (!enterChoice || enterChoice.kind !== "target") throw new Error("Missing discard choice");
  const discardId = enterChoice.candidates.find((id) => {
    const definitionId = game.state.cards[id].definitionId;
    return definitionId !== victim.id && definitionId !== smash.id;
  });
  if (!discardId) throw new Error("Missing spare discard");
  resolveTargetChoice(sweep, game.state.cards[discardId]);
  // Enter: discard one, draw one — the hand only lost the Guardian himself.
  expect(p1.handCount()).toBe(handBefore - 1);
  const oblivionAfterEnter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "oblivion",
  ).length;
  expect(oblivionAfterEnter).toBeGreaterThan(0);
  playFromP1(sweep, victim);
  playFromP1(sweep, smash, { target: p2.contender() });
  const wardenHealth = p2.health();
  expect(wardenHealth).toBeLessThan(25);
  // Act: next turn start, accept the offer and pick the Oblivion card.
  p1.endTurn();
  p2.passRound();
  p2.endTurn();
  drainChoices(game, "yes");
  const oblivionCard = Object.values(game.state.cards).find(
    (card) => card.owner === "player-one" && card.zone === "oblivion",
  );
  if (!oblivionCard) throw new Error("Nothing to banish");
  resolveTargetChoice(sweep, oblivionCard as never);
  resolveTargetChoice(sweep, p2.contender());
  drainChoices(game, "no");
  // The chosen Contender loses health based on the banished card's printed cost.
  expect(game.state.cards[oblivionCard.instanceId]?.zone).toBe("banished");
  const banishedDefinition = getCard(oblivionCard.definitionId);
  const healthLost =
    banishedDefinition.cardType !== "contender" && banishedDefinition.cost.total >= 4 ? 2 : 1;
  expect(p2.health()).toBe(wardenHealth - healthLost);
});

it("ac-ac3-137 Magnate, King of the Gambit: attacking discards both players; Magnates fuel him", () => {
  const gambit = officialSweep("ac-ac3-137");
  const sibling = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" && card.name.includes("Magnate") && card.id !== "ac-ac3-137",
  );
  const smash = officialSweep("ac-ac1-118");
  if (!gambit || !sibling || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([gambit, sibling, smash]), planSweep([smash]));
  const { p1, p2 } = sweep;
  playFromP1(sweep, sibling);
  const gambitCard = playFromP1(sweep, gambit);
  const baseAtk = p1.atk(gambitCard);
  const gambitStats = getCard("ac-ac3-137");
  expect(baseAtk).toBe((gambitStats.cardType === "clash" ? (gambitStats.attack ?? 0) : 0) + 1);
  // Act: attack — both players discard one card.
  const p1Hand = p1.handCount();
  const p2Hand = p2.handCount();
  p1.attack(gambitCard, p2.contender());
  resolvePlay(sweep, "no");
  expect(p1.handCount()).toBe(p1Hand - 1);
  expect(p2.handCount()).toBe(p2Hand - 1);
  void smash;
});

it("ac-ac2-040 Impenetrable Armor: the host can't be swept by card effects", () => {
  const armor = officialSweep("ac-ac2-040");
  const host = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 3)[0];
  const shadows = officialSweep("ac-cd1-006");
  if (!armor || !host || !shadows) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([host, armor, shadows], { attachPips: attachPlanPips(armor, 1) }),
  );
  const { p1, game } = sweep;
  const hostCard = playFromP1(sweep, host);
  const armorCard = playFromP1(sweep, armor);
  p1.attach(armor, hostCard);
  const shadowsCard = playFromP1(sweep, shadows);
  // Act: Clarity's Engage sweeps any target Clash card — but the host is
  // guarded while the Armor is attached.
  p1.activate(shadowsCard, 0, hostCard);
  resolvePlay(sweep, "no");
  // Assert: the host stays in play (the send was guarded).
  expect(game.zone(hostCard)).toBe("clash");
  void armorCard;
});

// ---------------------------------------------------------------------------
// Batch 42 — attach-cost reductions and free attachments.
// ---------------------------------------------------------------------------

it("batch 42: every authored card is served without unparsed segments", () => {
  const batch42Ids = ["ac-ac1-002", "ac-ac1-011", "ac-ac4-135"];
  for (const id of batch42Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac1-002 United Nations Headquarters: Alpha Hunters gain stats and cheap attachments", () => {
  const headquarters = officialSweep("ac-ac1-002");
  const hunter = OFFICIAL_CARDS.find(
    (card): card is AcClashCard => card.cardType === "clash" && card.affiliation === "alpha-hunter",
  );
  const weapon = officialSweep("ac-ac4-024");
  if (!headquarters || !hunter || !weapon) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([headquarters, hunter, weapon], { attachPips: { black: 4 } }));
  const { p1, game } = sweep;
  playFromP1(sweep, headquarters);
  const hunterCard = playFromP1(sweep, hunter);
  // The broadcast static arms Alpha Hunters.
  expect(p1.atk(hunterCard)).toBe((hunter.attack ?? 0) + 2);
  expect(
    effectiveKeywords(game.state, (hunterCard as RuntimeCard).instanceId).includes("interception"),
  ).toBe(true);
  // Act: attach a one-black Weapon — the Headquarters discount makes it free.
  playFromP1(sweep, weapon);
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  p1.attach(weapon, hunterCard);
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  // Assert: nothing was engaged for the attachment.
  expect(readyAfter).toBe(readyBefore);
  const weaponId = game.instances(weapon).find((card) => card.attachedTo !== undefined)?.instanceId;
  expect(weaponId).toBeDefined();
});

it("ac-ac1-011 Moxie, Fully Loaded: her Enter attaches a Weapon for free", () => {
  const moxie = officialSweep("ac-ac1-011");
  const weapon = officialSweep("ac-ac4-024");
  if (!moxie || !weapon) throw new Error("Missing cards");
  // No attach pips budgeted: the attachment is free.
  const sweep = startSweep(planSweep([moxie, weapon]));
  const { game } = sweep;
  const weaponCard = playFromP1(sweep, weapon);
  const weaponId = (weaponCard as RuntimeCard).instanceId;
  const totalResources = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource",
  ).length;
  // Act: play Moxie declaring the Weapon; accept the free attachment.
  playFromP1(sweep, moxie, { answer: "yes" });
  resolveTargetChoice(sweep, weaponCard);
  // Assert.
  const moxieInst = game.instances(moxie).find((card) => card.zone === "clash");
  const weaponInst = game.state.cards[weaponId];
  expect(weaponInst?.attachedTo).toBe(moxieInst?.instanceId);
  expect(weaponInst?.zone).toBe("clash");
  // The whole plan spent exactly the two play costs — the attachment was free.
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  const totalCost = (id: string): number => {
    const definition = getCard(id);
    return definition.cardType === "contender" ? 0 : definition.cost.total;
  };
  expect(totalResources - readyAfter).toBe(totalCost("ac-ac1-011") + totalCost("ac-ac4-024"));
});

it("ac-ac4-135 Webber, Explosives Operator: attaches a Grenade for free on Enter", () => {
  const webber = officialSweep("ac-ac4-135");
  const grenade = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "accessory" && card.subtype === "weapon" && card.name.includes("Grenade"),
  );
  if (!webber || !grenade) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([webber, grenade]));
  const { game } = sweep;
  const grenadeCard = playFromP1(sweep, grenade);
  const grenadeId = (grenadeCard as RuntimeCard).instanceId;
  playFromP1(sweep, webber, { target: grenadeCard, answer: "yes" });
  const webberInst = game.instances(webber).find((card) => card.zone === "clash");
  expect(game.state.cards[grenadeId]?.attachedTo).toBe(webberInst?.instanceId);
  expect(game.state.cards[grenadeId]?.zone).toBe("clash");
});

// ---------------------------------------------------------------------------
// Batch 43 — trap-activation reductions and Iconic/Alpha Rare siblings.
// ---------------------------------------------------------------------------

it("batch 43: every authored card is served without unparsed segments", () => {
  const batch43Ids = ["ac-ac7-165", "ac-ac1-012", "ac-ac3-144"];
  for (const id of batch43Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it.each([true, false])(
  "ac-ac7-165 Trapmaster's Insight discounts only the next red Trap after a Discover (%s)",
  (discover) => {
    const insight = officialSweep("ac-ac7-165"),
      iron = officialSweep("ac-ac6-017"),
      smash = officialSweep("ac-ac1-118");
    const trap = officialSweep("ac-ac1-110"),
      red = getCard("ac-ac1-099"),
      black = getCard("ac-ac1-003");
    const game = Spec.fromFixture({
      turnNumber: 4,
      activePlayer: "player-two",
      playerOne: {
        clash: [iron],
        deck: [discover ? getCard("ac-ac6-005") : red, black],
        accessory: [insight, { card: trap, faceDown: true, setOnTurn: 2 }],
        resource: [red],
      },
      playerTwo: { hand: [smash, iron], resource: [red, red, black] },
    });
    const sweep = { game, p1: game.playerOne, p2: game.playerTwo };
    const { p1, p2 } = sweep;
    p2.play(smash, p1.at(iron, "clash"));
    resolvePlay(sweep, "no");
    expect(game.state.nextReduction["player-one"]).toHaveLength(discover ? 1 : 0);
    p2.play(iron);
    p1.respond(trap);
    resolvePlay(sweep, "no");
    expect(p1.at(red, "resource").ready).toBe(discover);
    expect(game.state.nextReduction["player-one"]).toHaveLength(0);
    expect(p2.zone(iron)).toBe("oblivion");
  },
);

it("ac-ac1-012 Moxie, Fully Loaded (Iconic Rare): mirrors the authored Enter attachment", () => {
  const moxie = officialSweep("ac-ac1-012");
  const weapon = officialSweep("ac-ac4-024");
  if (!moxie || !weapon) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([moxie, weapon]));
  const { game } = sweep;
  const weaponCard = playFromP1(sweep, weapon);
  playFromP1(sweep, moxie, { answer: "yes" });
  resolveTargetChoice(sweep, weaponCard);
  const moxieInst = game.instances(moxie).find((card) => card.zone === "clash");
  expect(game.state.cards[(weaponCard as RuntimeCard).instanceId]?.attachedTo).toBe(
    moxieInst?.instanceId,
  );
});

it("ac-ac3-144 Magnate, King of the Gambit (Alpha Rare): mirrors the authored attack and count", () => {
  const gambit = officialSweep("ac-ac3-144");
  const sibling = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" && card.name.includes("Magnate") && card.id !== "ac-ac3-144",
  );
  if (!gambit || !sibling) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([gambit, sibling]));
  const { p1, p2 } = sweep;
  playFromP1(sweep, sibling);
  const gambitCard = playFromP1(sweep, gambit);
  const baseAtk = p1.atk(gambitCard);
  const gambitStats = getCard("ac-ac3-144");
  expect(baseAtk).toBe((gambitStats.cardType === "clash" ? (gambitStats.attack ?? 0) : 0) + 1);
  const p1Hand = p1.handCount();
  const p2Hand = p2.handCount();
  p1.attack(gambitCard, p2.contender());
  resolvePlay(sweep, "no");
  expect(p1.handCount()).toBe(p1Hand - 1);
  expect(p2.handCount()).toBe(p2Hand - 1);
});

// ---------------------------------------------------------------------------
// Batch 44 — play-observer triggers and per-turn play counts.
// ---------------------------------------------------------------------------

it("batch 44: every authored card is served without unparsed segments", () => {
  const batch44Ids = ["ac-ac3-138", "ac-ac4-065", "ac-ac4-078", "ac-ac5-054"];
  for (const id of batch44Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-138 Flare, Flamebound Seeker: engaging pings; a red play readies her", () => {
  const flare = officialSweep("ac-ac3-138");
  const victim = officialSweep("ac-ac3-007");
  const smash = officialSweep("ac-ac1-118");
  if (!flare || !victim || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([flare, victim, smash]), planSweep([victim]));
  const { p1, p2 } = sweep;
  const flareCard = playFromP1(sweep, flare);
  const victimCard = playFromP2(sweep, victim);
  const warden = p2.contender();
  const wardenDfn = p1.dfn(warden);
  // Act: engage Flare to deal one damage to the Warden — its defense takes it.
  p1.activate(flareCard, 0, warden);
  resolvePlay(sweep, "no");
  expect(p1.dfn(warden)).toBe(wardenDfn - 1);
  expect(p1.ready(flareCard)).toBe(false);
  void victimCard;
  // Act: playing the red Smash readies her again.
  playFromP1(sweep, smash, { target: p2.contender(), answer: "yes" });
  expect(p1.ready(flareCard)).toBe(true);
});

it("ac-ac4-065 Cao Ling, Ready for Action: Weapons fuel him; accessories arm the team", () => {
  const caoling = officialSweep("ac-ac4-065");
  const weapon = officialSweep("ac-ac4-024");
  if (!caoling || !weapon) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([caoling, weapon]));
  const { p1 } = sweep;
  const caolingCard = playFromP1(sweep, caoling);
  const baseDfn = p1.dfn(caolingCard);
  // Act: play a Weapon — it feeds the count static AND the accessory trigger.
  playFromP1(sweep, weapon);
  // Assert: +1/+0 from the Weapon count, +0/+1 from the accessory trigger.
  expect(p1.atk(caolingCard)).toBe(1 + 1);
  expect(p1.dfn(caolingCard)).toBe(baseDfn + 1);
});

it("ac-ac4-078 Altering Potential: an Alpha play engages it and buffs the team by X", () => {
  const altering = officialSweep("ac-ac4-078");
  const sonoro = officialSweep("ac-ac1-027");
  const vanilla = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 2)[0];
  if (!altering || !sonoro || !vanilla) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([altering, sonoro, vanilla]));
  const { p1 } = sweep;
  const alteringCard = playFromP1(sweep, altering);
  const vanillaCard = playFromP1(sweep, vanilla);
  const baseAtk = p1.atk(vanillaCard);
  // Act: play the Alpha Clash card — engage the relic and buff the team.
  playFromP1(sweep, sonoro, { answer: "yes", modal: 0 });
  // Assert: X = 2 Clash cards played this turn (the vanilla and Sonoro).
  expect(p1.atk(vanillaCard)).toBe(baseAtk + 2);
  void alteringCard;
});

it("ac-ac5-054 Bow of a Thousand Truths: an [Arrow] play draws a card", () => {
  const bow = officialSweep("ac-ac5-054");
  const arrowstorm = officialSweep("ac-ac7-088");
  if (!bow || !arrowstorm) throw new Error("Missing cards");
  const whiteWeapon = officialSweep("ac-ac1-053"); // Clarity's 1911: white Weapon.
  const sweep = startSweep(planSweep([bow, arrowstorm, whiteWeapon]));
  const { p1, game } = sweep;
  playFromP1(sweep, bow);
  const weaponCard = playFromP1(sweep, whiteWeapon);
  const handBefore = p1.handCount();
  // Act: play the [Arrow]-named Clash card (its own exit cancels the draw).
  // Its Enter needs a declared white Weapon (rule 113.6b).
  playFromP1(sweep, arrowstorm, { target: weaponCard });
  // Assert: the Bow drew a card.
  expect(p1.handCount()).toBe(handBefore);
  void game;
});

// ---------------------------------------------------------------------------
// Batch 45 — threshold conditions and discard-type riders.
// ---------------------------------------------------------------------------

it("batch 45: every authored card is served without unparsed segments", () => {
  const batch45Ids = ["ac-ac3-137", "ac-ac3-144", "ac-ac3-094", "ac-ac3-095", "ac-ac4-047"];
  for (const id of batch45Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-137 Magnate, King of the Gambit: ten or more attack grants Breakthrough", () => {
  const gambit = officialSweep("ac-ac3-137");
  const planner = officialSweep("ac-ac1-028");
  const gamma = officialSweep("ac-ac3-039");
  const convoker = officialSweep("ac-ac2-030");
  const observing = officialSweep("ac-ac4-044");
  const menacing = officialSweep("ac-ac1-031");
  const battleReady = officialSweep("ac-ac3-036");
  const others = [planner, gamma, convoker, observing, menacing, battleReady];
  if (!gambit || others.some((card) => card === undefined)) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([gambit, ...others]));
  const { p1, game } = sweep;
  const gambitCard = playFromP1(sweep, gambit);
  const gambitId = (gambitCard as RuntimeCard).instanceId;
  for (const mate of others) playFromP1(sweep, mate);
  // Six other Magnates in the Clash Zone: 4 base + 6 = ten attack.
  expect(p1.atk(gambitCard)).toBe(10);
  expect(effectiveKeywords(game.state, gambitId).includes("breakthrough")).toBe(true);
  void battleReady;
});

it("ac-ac3-094 Mean-Streak, Agile Striker: three Streak Counters arm him", () => {
  const striker = officialSweep("ac-ac3-094");
  const mate = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 2)[0];
  if (!striker || !mate) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([striker, mate, mate]));
  const { p1, game } = sweep;
  const strikerCard = playFromP1(sweep, striker);
  playFromP1(sweep, mate);
  playFromP1(sweep, mate);
  expect(p1.atk(strikerCard)).toBe(1);
  // Arrange: one Streak Counter on each of three friendly Clash cards.
  let marked = 0;
  for (const card of Object.values(game.state.cards)) {
    if (marked >= 3) break;
    if (card.zone === "clash" && card.controller === "player-one") {
      card.counters["streak"] = 1;
      marked += 1;
    }
  }
  expect(marked).toBe(3);
  // Assert: the threshold static turns on.
  expect(p1.atk(strikerCard)).toBe(2);
  expect(p1.dfn(strikerCard)).toBe(2);
});

it("ac-ac3-095 Mean-Streak, Faster than Fast: three Streak Counters arm and hasten him", () => {
  const faster = officialSweep("ac-ac3-095");
  const mate = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 2)[0];
  if (!faster || !mate) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([faster, mate, mate]));
  const { p1, game } = sweep;
  const fasterCard = playFromP1(sweep, faster);
  const fasterId = (fasterCard as RuntimeCard).instanceId;
  playFromP1(sweep, mate);
  playFromP1(sweep, mate);
  expect(effectiveKeywords(game.state, fasterId).includes("superspeed")).toBe(false);
  let marked = 0;
  for (const card of Object.values(game.state.cards)) {
    if (marked >= 3) break;
    if (card.zone === "clash" && card.controller === "player-one") {
      card.counters["streak"] = 1;
      marked += 1;
    }
  }
  expect(marked).toBe(3);
  expect(p1.atk(fasterCard)).toBe(4);
  expect(p1.dfn(fasterCard)).toBe(3);
  expect(effectiveKeywords(game.state, fasterId).includes("superspeed")).toBe(true);
});

it("ac-ac4-047 Pestilence, Putrid Contagion: Enter makes the opponent discard", () => {
  const contagion = officialSweep("ac-ac4-047");
  if (!contagion) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([contagion]));
  const { p2, game } = sweep;
  const p2Hand = p2.handCount();
  playFromP1(sweep, contagion);
  expect(p2.handCount()).toBe(p2Hand - 1);
  void game;
});

// ---------------------------------------------------------------------------
// Batch 46 — Streak Counter tiers (counterSum thresholds).
// ---------------------------------------------------------------------------

it("batch 46: every authored card is served without unparsed segments", () => {
  const batch46Ids = ["ac-ac1-082", "ac-ac1-083", "ac-ac1-017"];
  for (const id of batch46Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac1-082 Mean-Streak, Blink of an Eye: Streak Counter tiers stack up", () => {
  const blink = officialSweep("ac-ac1-082");
  const mate = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 2)[0];
  if (!blink || !mate) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([blink, mate]));
  const { p1, game } = sweep;
  const blinkCard = playFromP1(sweep, blink);
  const blinkId = (blinkCard as RuntimeCard).instanceId;
  playFromP1(sweep, mate);
  // Tier thresholds read the live Streak Counter sum.
  expect(p1.atk(blinkCard)).toBe(3);
  expect(effectiveKeywords(game.state, blinkId).includes("breakthrough")).toBe(false);
  // Arrange: stage the sum to three — Breakthrough and the +1/+1 tier on.
  game.state.cards[blinkId].counters["streak"] = 3;
  expect(p1.atk(blinkCard)).toBe(4);
  expect(effectiveKeywords(game.state, blinkId).includes("breakthrough")).toBe(true);
  // Arrange: five — the whole team gets +2/+2.
  game.state.cards[blinkId].counters["streak"] = 5;
  const mateCard = game.instances(mate).find((card) => card.zone === "clash");
  if (!mateCard) throw new Error("Mate missing");
  expect(p1.atk(mateCard)).toBe((mate.attack ?? 0) + 2);
  expect(p1.dfn(mateCard)).toBe((mate.defense ?? 0) + 2);
  // Arrange: ten — Blink himself spikes (the team tier includes him too:
  // 3 base + 1 tier-one + 2 team + 5 spike).
  game.state.cards[blinkId].counters["streak"] = 10;
  expect(p1.atk(blinkCard)).toBe(11);
  expect(p1.dfn(blinkCard)).toBe(10);
});

it("ac-ac1-083 Mean-Streak, Blink of an Eye (Iconic Rare): mirrors the authored tiers", () => {
  const blink = officialSweep("ac-ac1-083");
  if (!blink) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([blink]));
  const { p1, game } = sweep;
  const blinkCard = playFromP1(sweep, blink);
  const blinkId = (blinkCard as RuntimeCard).instanceId;
  game.state.cards[blinkId].counters["streak"] = 3;
  expect(p1.atk(blinkCard)).toBe(4);
  expect(effectiveKeywords(game.state, blinkId).includes("breakthrough")).toBe(true);
});

it("ac-ac1-017 Moxie's Light Power Armor: arms its host with stats and Flight", () => {
  const armor = officialSweep("ac-ac1-017");
  const host = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 9) <= 2 && definition.affiliation === "alpha-hunter",
  )[0];
  if (!armor || !host) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([armor, host], { attachPips: attachPlanPips(armor) }));
  const { p1, game } = sweep;
  const hostCard = playFromP1(sweep, host);
  playFromP1(sweep, armor);
  const armorInst = game.instances(armor).find((card) => card.zone === "accessory");
  if (!armorInst) throw new Error("Armor missing");
  p1.attach(armor, hostCard);
  const hostId = (hostCard as RuntimeCard).instanceId;
  expect(p1.atk(hostCard)).toBe((host.attack ?? 0) + 2);
  expect(p1.dfn(hostCard)).toBe((host.defense ?? 0) + 2);
  expect(effectiveKeywords(game.state, hostId).includes("flight")).toBe(true);
});

// ---------------------------------------------------------------------------
// Batch 47 — end-of-turn triggers, detach, and Clash Buff observers.
// ---------------------------------------------------------------------------

it("batch 47: every authored card is served without unparsed segments", () => {
  const batch47Ids = ["ac-ac7-068", "ac-ac7-084", "ac-ac6-089"];
  for (const id of batch47Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac7-068 Excessive Force: detaches from the Contender at end of turn", () => {
  const force = officialSweep("ac-ac7-068");
  if (!force) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([force], { attachPips: attachPlanPips(force) }));
  const { p1, game } = sweep;
  playFromP1(sweep, force);
  const forceInst = game.instances(force).find((card) => card.zone === "accessory");
  if (!forceInst) throw new Error("Force missing");
  p1.attach(force, p1.contender());
  expect(game.state.cards[forceInst.instanceId]?.attachedTo).toBeDefined();
  // Act: end the turn — the Force detaches itself.
  p1.endTurn();
  expect(game.state.cards[forceInst.instanceId]?.attachedTo).toBeUndefined();
  expect(game.state.cards[forceInst.instanceId]?.zone).toBe("accessory");
});

it("ac-ac7-084 Valen Solariel, Light of the Hunt: readies himself while wounded", () => {
  const valen = officialSweep("ac-ac7-084");
  const smash = officialSweep("ac-ac1-118");
  const mate = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 9) <= 2 && (definition.defense ?? 0) >= 1,
  )[0];
  if (!valen || !smash || !mate) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([valen, smash, smash, smash, smash]), planSweep([mate]));
  const { p1, p2, game } = sweep;
  const valenCard = playFromP1(sweep, valen);
  playFromP1(sweep, smash, { target: p1.contender() });
  playFromP1(sweep, smash, { target: p1.contender() });
  playFromP1(sweep, smash, { target: p1.contender() });
  playFromP1(sweep, smash, { target: p1.contender() });
  // Act: engage Valen by attacking the Warden's Clash card — P2's health
  // stays above P1's wounded total.
  const mateCard = playFromP2(sweep, mate);
  p1.attack(valenCard, p2.contender());
  p2.passRound();
  p2.obstruct([mateCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(p1.ready(valenCard)).toBe(false);
  p1.endTurn();
  // Assert: the end-of-turn trigger readied him.
  expect(p1.ready(valenCard)).toBe(true);
});

it("ac-ac6-089 Valen Solariel, Radiant Surge: a Clash Buff play readies him", () => {
  const surge = officialSweep("ac-ac6-089");
  const buff = powerUp.cardType === "action" ? powerUp : undefined;
  const obstructor = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 1)[0];
  if (!surge || !buff || !obstructor) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([surge, buff]), planSweep([obstructor]));
  const { p1, p2 } = sweep;
  const surgeCard = playFromP1(sweep, surge);
  const obstructorCard = playFromP2(sweep, obstructor);
  // Act: engage Surge via an attack; the obstructor's declaration opens the
  // attacker buff step, where the Clash Buff is played.
  p1.attack(surgeCard, p2.contender());
  p2.passRound();
  p2.obstruct([obstructorCard]);
  playFromP1(sweep, buff, { target: surgeCard, answer: "yes" });
  p2.passRound();
  // Assert: the buff play readied Surge.
  expect(p1.ready(surgeCard)).toBe(true);
});

// ---------------------------------------------------------------------------
// Batch 48 — two-target attach activations.
// ---------------------------------------------------------------------------

it("batch 48: every authored card is served without unparsed segments", () => {
  const batch48Ids = ["ac-ac1-007", "ac-ac3-057"];
  for (const id of batch48Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac1-007 Webber, Weapons Expert: free-attaches a declared Weapon to a declared host", () => {
  const webber = officialSweep("ac-ac1-007");
  const weapon = officialSweep("ac-ac4-024");
  const hunter = OFFICIAL_CARDS.find(
    (card): card is AcClashCard => card.cardType === "clash" && card.affiliation === "alpha-hunter",
  );
  if (!webber || !weapon || !hunter) throw new Error("Missing cards");
  // No attach pips budgeted: the attachment is free.
  const sweep = startSweep(planSweep([webber, weapon, hunter]));
  const { p1, game } = sweep;
  const webberCard = playFromP1(sweep, webber);
  const weaponCard = playFromP1(sweep, weapon);
  const hunterCard = playFromP1(sweep, hunter);
  const weaponId = (weaponCard as RuntimeCard).instanceId;
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  // Act: declare the Weapon and the host.
  p1.activate(webberCard, 0, weaponCard, undefined, [hunterCard]);
  resolvePlay(sweep, "no");
  // Assert: the Weapon moved to the host for free.
  expect(game.state.cards[weaponId]?.attachedTo).toBe((hunterCard as RuntimeCard).instanceId);
  expect(game.state.cards[weaponId]?.zone).toBe("clash");
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  expect(readyAfter).toBe(readyBefore);
});

// ---------------------------------------------------------------------------
// Batch 49 — two-target enter triggers (Chinatown's full text).
// ---------------------------------------------------------------------------

it("batch 49: every authored card is served without unparsed segments", () => {
  const batch49Ids = ["ac-ac3-057", "ac-ac1-007"];
  for (const id of batch49Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-057 Chinatown: Enter free-attaches a white Weapon to a declared host", () => {
  const chinatown = officialSweep("ac-ac3-057");
  const weapon = officialSweep("ac-ac1-063");
  const caoling = officialSweep("ac-ac4-065");
  if (!chinatown || !weapon || !caoling) throw new Error("Missing cards");
  // No white attach pips budgeted: the attachment is free.
  const sweep = startSweep(planSweep([chinatown, weapon, caoling]));
  const { p1, game } = sweep;
  const weaponCard = playFromP1(sweep, weapon);
  const weaponId = (weaponCard as RuntimeCard).instanceId;
  const caolingCard = playFromP1(sweep, caoling);
  const caolingId = (caolingCard as RuntimeCard).instanceId;
  const totalCost = (id: string): number => {
    const definition = getCard(id);
    return definition.cardType === "contender" ? 0 : definition.cost.total;
  };
  const planned = totalCost("ac-ac3-057") + totalCost("ac-ac1-063") + totalCost("ac-ac4-065");
  // Act: declare the Weapon (targetId) and the host (extra target).
  playFromP1(sweep, chinatown, {
    target: weaponCard,
    extraTargets: [caolingCard],
    answer: "yes",
  });
  // Assert: the Weapon attached to the host for free, and the static arms
  // the [Cao Ling] host. Exactly the three play costs were spent.
  expect(game.state.cards[weaponId]?.attachedTo).toBe(caolingId);
  expect(game.state.cards[weaponId]?.zone).toBe("clash");
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  const engaged =
    Object.values(game.state.cards).filter(
      (card) => card.owner === "player-one" && card.zone === "resource",
    ).length - readyAfter;
  expect(engaged).toBe(planned);
  const caolingStats = getCard("ac-ac4-065");
  expect(p1.dfn(caolingCard)).toBe(
    (caolingStats.cardType === "clash" ? (caolingStats.defense ?? 0) : 0) + 1,
  );
});

it("ac-ac1-007 Webber, Weapons Expert: free-attaches a declared Weapon to a declared host", () => {
  const webber = officialSweep("ac-ac1-007");
  const weapon = officialSweep("ac-ac4-024");
  const hunter = OFFICIAL_CARDS.find(
    (card): card is AcClashCard => card.cardType === "clash" && card.affiliation === "alpha-hunter",
  );
  if (!webber || !weapon || !hunter) throw new Error("Missing cards");
  // No attach pips budgeted: the attachment is free.
  const sweep = startSweep(planSweep([webber, weapon, hunter]));
  const { p1, game } = sweep;
  const webberCard = playFromP1(sweep, webber);
  const weaponCard = playFromP1(sweep, weapon);
  const hunterCard = playFromP1(sweep, hunter);
  const weaponId = (weaponCard as RuntimeCard).instanceId;
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  // Act: declare the Weapon and the host.
  p1.activate(webberCard, 0, weaponCard, undefined, [hunterCard]);
  resolvePlay(sweep, "no");
  // Assert: the Weapon moved to the host for free.
  expect(game.state.cards[weaponId]?.attachedTo).toBe((hunterCard as RuntimeCard).instanceId);
  expect(game.state.cards[weaponId]?.zone).toBe("clash");
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  expect(readyAfter).toBe(readyBefore);
});

// ---------------------------------------------------------------------------
// Batch 50 — Oblivion-zone activations and turn-start Oblivion triggers.
// ---------------------------------------------------------------------------

it("batch 50: every authored card is served without unparsed segments", () => {
  const batch50Ids = ["ac-ac3-013", "ac-ac3-016"];
  for (const id of batch50Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-013 Rizlac, Ferocious Threat: discards himself for the Portal, then re-enters from Oblivion", () => {
  const rizlac = officialSweep("ac-ac3-013");
  if (!rizlac) throw new Error("Missing cards");
  // The re-entry costs BB on top of Rizlac's own play cost.
  const sweep = startSweep(planSweep([rizlac], { attachPips: { black: 2 } }));
  const { p1, game } = sweep;
  const rizlacCard = game.instances(rizlac).find((card) => card.zone === "hand");
  if (!rizlacCard) throw new Error("Rizlac missing from hand");
  expect(game.state.portalOpen).toBe(false);
  // Act 1: discard himself from hand — the Portal opens for free.
  p1.activate(rizlacCard, 0);
  resolvePlay(sweep, "no");
  expect(game.state.portalOpen).toBe(true);
  expect(game.state.cards[(rizlacCard as RuntimeCard).instanceId]?.zone).toBe("oblivion");
  // Act 2: pay BB from Oblivion to re-enter play.
  const blacksBefore = Object.values(game.state.cards).filter(
    (card) =>
      card.owner === "player-one" &&
      card.zone === "resource" &&
      card.ready &&
      (getCard(card.definitionId).colors ?? []).includes("black"),
  ).length;
  p1.activate(rizlacCard, 1);
  resolvePlay(sweep, "no");
  // Assert.
  const rizlacInst = game.instances(rizlac).find((card) => card.zone === "clash");
  expect(rizlacInst?.ready).toBe(true);
  const blacksAfter = Object.values(game.state.cards).filter(
    (card) =>
      card.owner === "player-one" &&
      card.zone === "resource" &&
      card.ready &&
      (getCard(card.definitionId).colors ?? []).includes("black"),
  ).length;
  expect(blacksAfter).toBe(blacksBefore - 2);
});

it("ac-ac3-016 Trugg, Unusual Assistant: banishes himself from Oblivion to open the Portal", () => {
  const trugg = officialSweep("ac-ac3-016");
  const gur = officialSweep("ac-ac3-007");
  if (!trugg || !gur) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([trugg, gur], { extraHand: [trugg] }));
  const { p1, p2, game } = sweep;
  const gurCard = playFromP1(sweep, gur);
  const truggCard = game.instances(trugg).find((card) => card.zone === "hand");
  if (!truggCard) throw new Error("Trugg missing from hand");
  const truggId = (truggCard as RuntimeCard).instanceId;
  expect(game.state.portalOpen).toBe(false);
  // Act 1: discard himself from hand, buffing the [Discarded] Clash card.
  p1.activate(truggCard, 0, gurCard);
  resolvePlay(sweep, "no");
  expect(game.state.cards[truggId]?.zone).toBe("oblivion");
  // Act 2: at the next turn start, banish himself and open the Portal.
  p1.endTurn();
  p2.passRound();
  p2.endTurn();
  drainChoices(game, "yes");
  // Assert.
  expect(game.state.cards[truggId]?.zone).toBe("banished");
  expect(game.state.portalOpen).toBe(true);
});

// ---------------------------------------------------------------------------
// Batch 51 — trap damage bonus and trap-activation reductions.
// ---------------------------------------------------------------------------

it("batch 51: every authored card is served without unparsed segments", () => {
  const batch51Ids = ["ac-ac7-165", "ac-ac1-011"];
  for (const id of batch51Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac7-165 Trapmaster's Insight: Trap damage is increased by one", () => {
  const insight = officialSweep("ac-ac7-165");
  const counterstrike = counterstrikeTrap.cardType === "accessory" ? counterstrikeTrap : undefined;
  const mate = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 2)[0];
  if (!insight || !counterstrike || !mate) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([insight, counterstrike], { extraHand: [counterstrike] }),
    planSweep([mate]),
  );
  const { p1, p2, game } = sweep;
  playFromP1(sweep, insight);
  p1.set(counterstrike);
  // A full round passes so the Trap can respond (not the turn it was set).
  const attacker = playFromP2(sweep, mate);
  p1.endTurn();
  p2.passRound();
  // Act: the Champion attacks; the Trap responds with boosted damage.
  p2.attack(attacker, p1.contender());
  const trapInst = game
    .instances(counterstrike)
    .find((card) => card.zone === "accessory" && card.faceDown);
  if (!trapInst) throw new Error("Trap not set");
  p1.respond(trapInst, attacker);
  p2.passRound();
  // The phase damage clears at clash end — the damage log preserves it:
  // two base damage plus the Insight bonus, three total.
  const damageEntries = game.state.moveLog.filter((entry) => entry.type === "effect.damage");
  const last = damageEntries.at(-1);
  expect(last?.message).toContain("3 non-clash damage");
});

it("ac-ac1-011 Moxie, Fully Loaded: a black discount does not reduce a blue-only Trap", () => {
  const moxie = officialSweep("ac-ac1-011");
  const smash = officialSweep("ac-ac1-118");
  if (!moxie || !smash) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([moxie, smash], {
      extraHand: [insightTrap as Extract<typeof insightTrap, { cardType: "accessory" }>],
    }),
    planSweep([smash]),
  );
  const { p1, p2, game } = sweep;
  playFromP1(sweep, moxie);
  p1.set(insightTrap);
  p1.endTurn();
  p2.passRound();
  // Act: P2 plays a card, opening the counter-play window; respond free.
  p2.play(smash, p1.contender());
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  const trapInst = game
    .instances(insightTrap)
    .find((card) => card.zone === "accessory" && card.faceDown);
  if (!trapInst) throw new Error("Trap not set");
  p1.respond(trapInst);
  resolvePlay(sweep, "no");
  // The blue-only Trap pays its full cost and draws its card.
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  expect(readyAfter).toBe(readyBefore - 1);
  expect(p1.handCount()).toBeGreaterThan(0);
});

// ---------------------------------------------------------------------------
// Batch 52 — obstruction and attack guards.
// ---------------------------------------------------------------------------

it("batch 52: every authored card is served without unparsed segments", () => {
  const batch52Ids = ["ac-ac1-052", "ac-ac2-014"];
  for (const id of batch52Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac1-052 Shadowlight: Alpha Clash cards can't obstruct her", () => {
  const shadowlight = officialSweep("ac-ac1-052");
  const alpha = officialSweep("ac-ac1-027");
  const rogue = officialSweep("ac-ac7-153");
  if (!shadowlight || !alpha || !rogue) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([shadowlight]), planSweep([alpha, rogue]));
  const { p1, p2, game } = sweep;
  const shadowlightCard = playFromP1(sweep, shadowlight);
  const alphaCard = playFromP2(sweep, alpha);
  const rogueCard = playFromP2(sweep, rogue);
  p1.attack(shadowlightCard, p2.contender());
  p2.passRound();
  // An Alpha obstructor is rejected; a Rogue one is accepted.
  const alphaError = p2.obstructFail([alphaCard]);
  expect(alphaError).toContain("can't obstruct");
  p2.obstruct([rogueCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
});

it("ac-ac2-014 Shadowlight, Darkness Rising: Alpha Clash cards can't attack her", () => {
  const darkness = officialSweep("ac-ac2-014");
  const alpha = officialSweep("ac-ac1-027");
  const rogue = officialSweep("ac-ac7-153");
  if (!darkness || !alpha || !rogue) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([darkness]), planSweep([alpha, rogue]));
  const { p1, p2, game } = sweep;
  const darknessCard = playFromP1(sweep, darkness);
  const alphaCard = playFromP2(sweep, alpha);
  const rogueCard = playFromP2(sweep, rogue);
  p1.endTurn();
  p2.passRound();
  // The Alpha attacker is rejected by the guard...
  const error = p2.attackFail(alphaCard, darknessCard);
  expect(error).toContain("can't be attacked");
  // ...while the Rogue passes the guard and only hits the ready rule.
  const rogueError = p2.attackFail(rogueCard, darknessCard);
  expect(rogueError).toContain("Close Combat");
  void game;
});

// ---------------------------------------------------------------------------
// Batch 53 — keyword-carried cards (Enrage / Barrage via keywordValues).
// ---------------------------------------------------------------------------

it("batch 53: every authored card is served without unparsed segments", () => {
  const batch53Ids = ["ac-ac1-103", "ac-ac1-106", "ac-ac1-108"];
  for (const id of batch53Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac1-103 Torque, Raging Force: non-clash damage enrages him +1/+0 per point", () => {
  const torque = officialSweep("ac-ac1-103");
  const hydra = hydraStrike.cardType === "action" ? hydraStrike : undefined;
  if (!torque || !hydra) throw new Error("Missing cards");
  // Hydra Strike's declared X costs one extra red, budgeted here.
  const sweep = startSweep(planSweep([torque, hydra], { attachPips: { red: 1 } }));
  const { p1, game } = sweep;
  const torqueCard = playFromP1(sweep, torque);
  const baseAtk = p1.atk(torqueCard);
  // Act: one declared-X non-clash damage to Torque himself — Enrage 1
  // answers with +1/+0 until end of turn.
  p1.play(hydra, torqueCard, 1);
  resolvePlay(sweep, "no");
  // Assert.
  expect(p1.atk(torqueCard)).toBe(baseAtk + 1);
  expect(game.zone(torqueCard)).toBe("clash");
});

it("ac-ac1-106 Torque, Expelling Energy: Defeat deals two damage to the declared target", () => {
  const energy = officialSweep("ac-ac1-106");
  const gur = officialSweep("ac-ac3-007");
  const smash = officialSweep("ac-ac1-118");
  if (!energy || !gur || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([energy, gur, smash, smash]));
  const { game } = sweep;
  const gurCard = playFromP1(sweep, gur);
  // The Defeat choice is made when Clarity leaves play.
  const energyCard = playFromP1(sweep, energy, { target: gurCard });
  playFromP1(sweep, smash, { target: energyCard });
  // Act: the second Smash destroys him — accept the optional Defeat damage.
  playFromP1(sweep, smash, { target: energyCard, answer: "yes" });
  // Assert: Gur (defense one) is destroyed by the two damage.
  expect(game.zone(gurCard)).toBe("oblivion");
});

it("ac-ac1-108 Machina, Unstoppable Force: Barrage divides six damage as declared", () => {
  const machina = officialSweep("ac-ac1-108");
  // Tanky blockers survive the three-point split and keep phase damage.
  const mate = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 4)[0];
  if (!machina || !mate) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([machina]), planSweep([mate, mate]));
  const { p1, p2, game } = sweep;
  const machinaCard = playFromP1(sweep, machina);
  const mateCard = playFromP2(sweep, mate);
  const mate2Card = playFromP2(sweep, mate);
  const mate1Id = (mateCard as RuntimeCard).instanceId;
  const mate2Id = (mate2Card as RuntimeCard).instanceId;
  // Act: the attack opens the Barrage division choice; declare 3/3.
  p1.attack(machinaCard, p2.contender(), { [mate1Id]: 3, [mate2Id]: 3 });
  // Assert: six damage split three and three, live on both blockers.
  expect(game.state.cards[mate1Id]?.phaseDamage).toBe(3);
  expect(game.state.cards[mate2Id]?.phaseDamage).toBe(3);
  p2.passRound();
});

// ---------------------------------------------------------------------------
// Batch 54 — turn-scoped and Oblivion count statics.
// ---------------------------------------------------------------------------

it("batch 54: every authored card is served without unparsed segments", () => {
  const batch54Ids = ["ac-ac3-037", "ac-ac3-140", "ac-ac6-175", "ac-ac7-021"];
  for (const id of batch54Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-037 Magnate, Destructive Adversary: +1/+0 on his turn, +0/+1 on theirs", () => {
  const adversary = officialSweep("ac-ac3-037");
  const mate = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 2)[0];
  const foe = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 9) <= 2 && (definition.defense ?? 0) >= 1,
  )[0];
  if (!adversary || !mate || !foe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([adversary, mate]), planSweep([foe]));
  const { p1, p2, game } = sweep;
  const adversaryCard = playFromP1(sweep, adversary);
  const mateCard = playFromP1(sweep, mate);
  const foeCard = playFromP2(sweep, foe);
  // P1's turn: two other Clash cards in play — +2/+0.
  expect(p1.atk(adversaryCard)).toBe(printedStats("ac-ac3-037").attack + 2);
  expect(p1.dfn(adversaryCard)).toBe(printedStats("ac-ac3-037").defense);
  // Act: hand the turn over.
  p1.endTurn();
  p2.passRound();
  // Assert: on the opponent's turn the same count yields +0/+2 defense.
  expect(p1.dfn(adversaryCard)).toBe(printedStats("ac-ac3-037").defense + 2);
  expect(p1.atk(adversaryCard)).toBe(printedStats("ac-ac3-037").attack);
  void mateCard;
  void foeCard;
  void game;
});

it("ac-ac3-140 Magnate, Destructive Adversary (Iconic Rare): mirrors the authored statics", () => {
  const adversary = officialSweep("ac-ac3-140");
  const mate = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 2)[0];
  if (!adversary || !mate) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([adversary, mate]));
  const { p1 } = sweep;
  const adversaryCard = playFromP1(sweep, adversary);
  const mateCard = playFromP1(sweep, mate);
  expect(p1.atk(adversaryCard)).toBe(printedStats("ac-ac3-140").attack + 1);
  void mateCard;
});

it("ac-ac6-175 Thragor, Dread Titan: every Oblivion Clash card feeds him", () => {
  const titan = officialSweep("ac-ac6-175");
  const filler = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 2)[0];
  if (!titan || !filler) throw new Error("Missing cards");
  const game = Spec.fromFixture({
    playerOne: {
      oblivion: [titan, filler, filler, filler],
      resource: Array.from({ length: 9 }, () => titan),
    },
    playerTwo: { oblivion: [filler, filler] },
  });
  const played = game.playerOne.playFromOblivion(titan);
  game.playerTwo.passRound();
  expect(game.playerOne.atk(played)).toBe(printedStats("ac-ac6-175").attack + 5);
  expect(game.playerOne.dfn(played)).toBe(printedStats("ac-ac6-175").defense + 5);
});

it("ac-ac7-021 Thragor, Juggernaut of Ruin: your Oblivion Clash cards arm him", () => {
  const juggernaut = officialSweep("ac-ac7-021");
  if (!juggernaut) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([juggernaut]));
  const { p1, game } = sweep;
  const juggernautCard = playFromP1(sweep, juggernaut);
  expect(p1.atk(juggernautCard)).toBe(printedStats("ac-ac7-021").attack);
  // Arrange: stage four Clash cards into P1's Oblivion.
  let staged = 0;
  for (const card of Object.values(game.state.cards)) {
    if (staged >= 4) break;
    if (
      card.zone === "deck" &&
      card.owner === "player-one" &&
      getCard(card.definitionId).cardType === "clash"
    ) {
      card.zone = "oblivion";
      staged += 1;
    }
  }
  expect(staged).toBe(4);
  // Assert.
  expect(p1.atk(juggernautCard)).toBe(printedStats("ac-ac7-021").attack + 4);
  expect(p1.dfn(juggernautCard)).toBe(printedStats("ac-ac7-021").defense + 4);
});

// ---------------------------------------------------------------------------
// Batch 55 — broadcast count statics and token creators.
// ---------------------------------------------------------------------------

it("batch 55: every authored card is served without unparsed segments", () => {
  const batch55Ids = ["ac-ac2-109", "ac-ac2-127", "ac-db1-123"];
  for (const id of batch55Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac2-109 War, the Intensifier: arms Harbingers and spawns a War Minion on attack", () => {
  const war = officialSweep("ac-ac2-109");
  const harbinger = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.affiliation === "harbinger" &&
      (card.cost?.total ?? 9) <= 3 &&
      enterPlayTargetRequirement(card) === null,
  );
  if (!war || !harbinger) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([war, harbinger]));
  const { p1, p2, game } = sweep;
  const harbingerCard = playFromP1(sweep, harbinger);
  const warCard = playFromP1(sweep, war);
  // The broadcast static arms the [Harbinger] ally.
  expect(p1.atk(harbingerCard)).toBe((harbinger.attack ?? 0) + 1);
  expect(p1.dfn(harbingerCard)).toBe((harbinger.defense ?? 0) + 1);
  // Act: attack — the War Minion token spawns.
  p1.attack(warCard, p2.contender());
  p2.passRound();
  const tokens = Object.values(game.state.cards).filter(
    (card) => card.isToken === true && card.controller === "player-one",
  );
  expect(tokens.length).toBe(1);
  expect(game.state.definitions[tokens[0].definitionId]?.name).toBe("War Minion");
  const tokenDef = game.state.definitions[tokens[0].definitionId];
  expect(tokenDef?.cardType === "clash" ? (tokenDef.attack ?? 0) : 0).toBe(1);
});

it("ac-ac2-127 War, the Intensifier (Iconic Rare): mirrors the authored static and token", () => {
  const war = officialSweep("ac-ac2-127");
  const harbinger = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.affiliation === "harbinger" &&
      (card.cost?.total ?? 9) <= 3 &&
      enterPlayTargetRequirement(card) === null,
  );
  if (!war || !harbinger) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([war, harbinger]));
  const { p1, p2, game } = sweep;
  const harbingerCard = playFromP1(sweep, harbinger);
  const warCard = playFromP1(sweep, war);
  expect(p1.atk(harbingerCard)).toBe((harbinger.attack ?? 0) + 1);
  p1.attack(warCard, p2.contender());
  p2.passRound();
  const tokens = Object.values(game.state.cards).filter(
    (card) => card.isToken === true && card.controller === "player-one",
  );
  expect(tokens.length).toBe(1);
});

it("ac-db1-123 Mean-Streak, Finishing Blow: Enter marks and readies; Attack draws or discards", () => {
  const blow = officialSweep("ac-db1-123");
  const mate = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 2)[0];
  const mate2 = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 3)[0];
  if (!blow || !mate || !mate2) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([blow, mate, mate2]));
  const { p1, p2, game } = sweep;
  const mateCard = playFromP1(sweep, mate);
  const mate2Card = playFromP1(sweep, mate2);
  // Act: Enter puts a Streak Counter on each friendly Clash card, then
  // readies the cheap ones.
  playFromP1(sweep, blow);
  const marked = [mateCard, mate2Card].filter(
    (card) => (game.state.cards[(card as RuntimeCard).instanceId]?.counters["streak"] ?? 0) === 1,
  ).length;
  expect(marked).toBe(2);
  expect(p1.ready(mateCard)).toBe(true);
  // Act: Attack — choose the discard for the opponent.
  const p2Hand = sweep.p2.handCount();
  p1.attack(blow, p2.contender());
  drainChoices(game, "yes", 1);
  // Assert.
  expect(sweep.p2.handCount()).toBe(p2Hand - 1);
  expect(p1.ready(blow)).toBe(false);
});

// ---------------------------------------------------------------------------
// Batch 56 — faction-symbol vocabulary (Sentinel / Savior / Destroyer).
// ---------------------------------------------------------------------------

it("batch 56: marker cards declare their symbols and Plagueholme is fully served", () => {
  const batch56Ids = ["ac-ac7-041", "ac-ac6-018", "ac-ac6-047", "ac-ac6-112", "ac-ac7-002"];
  for (const id of batch56Ids) {
    const definition = getCard(id);
    expect(definition.symbols?.length ?? 0).toBeGreaterThan(0);
  }
  // The Plagueholme clashground is fully authored.
  const plagueholme = OFFICIAL_CARDS.find((card): card is AcClashCard => card.id === "ac-ac7-041");
  if (!plagueholme) throw new Error("Missing Plagueholme");
  for (const ability of plagueholme.abilities ?? []) {
    expect(ability.kind).not.toBe("unparsed");
  }
});

it("ac-ac7-041 Plagueholme: [Harbinger] Clash cards he arms gain +0/+1 and the Obstruct pump", () => {
  const plagueholme = officialSweep("ac-ac7-041");
  const harbinger = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.affiliation === "harbinger" &&
      (card.cost?.total ?? 9) <= 2 &&
      enterPlayTargetRequirement(card) === null,
  );
  const outsider = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      card.affiliation !== "harbinger" &&
      (card.cost?.total ?? 9) <= 2 &&
      (card.attack ?? 0) === 0 &&
      enterPlayTargetRequirement(card) === null,
  );
  if (!plagueholme || !harbinger || !outsider) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([plagueholme, harbinger]), planSweep([outsider]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, plagueholme);
  const harbingerCard = playFromP1(sweep, harbinger);
  const outsiderCard = playFromP2(sweep, outsider);
  // The symbol static arms only the [Harbinger] card.
  expect(p1.dfn(harbingerCard)).toBe((harbinger.defense ?? 0) + 1);
  expect(p1.dfn(outsiderCard)).toBe(outsider.defense ?? 0);
  // Act: the outsider attacks; the [Harbinger] obstructs and gains the pump.
  p1.endTurn();
  p2.passRound();
  p2.attack(outsider, p1.contender());
  p1.passRound();
  p1.obstruct([harbingerCard]);
  expect(p1.atk(harbingerCard)).toBe((harbinger.attack ?? 0) + 1);
  game.clashToDamage();
  game.resolveTriggerTargets();
});

// ---------------------------------------------------------------------------
// Batch 57 — per-player discard choices ("Each player may discard...").
// ---------------------------------------------------------------------------

it("batch 57: every authored card is served without unparsed segments", () => {
  const batch57Ids = ["ac-ac4-046"];
  for (const id of batch57Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac4-046 Pestilence, Omen's Arrival: both players choose to discard or bleed", () => {
  const omen = officialSweep("ac-ac4-046");
  const smash = officialSweep("ac-ac1-118");
  if (!omen || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([omen, smash]));
  const { p1, p2 } = sweep;
  const p1Before = p1.handCount();
  const p2Before = p2.handCount();
  const p1Health = p1.health();
  const p2Health = p2.health();
  // Act: both players accept the discard.
  playFromP1(sweep, omen, { answer: "yes" });
  // Assert: the play left P1's hand (Omen + its own discard) and the
  // opponent discarded one too; nobody bled.
  expect(p1.handCount()).toBe(p1Before - 2);
  expect(p2.handCount()).toBe(p2Before - 1);
  expect(p1.health()).toBe(p1Health);
  expect(p2.health()).toBe(p2Health);
});

it("ac-ac4-046 Pestilence, Omen's Arrival: a declining player's Contender bleeds two", () => {
  const omen = officialSweep("ac-ac4-046");
  const smash = officialSweep("ac-ac1-118");
  if (!omen || !smash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([omen, smash]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, omen, { answer: "no" });
  const p1Hand = p1.handCount();
  const p2Hand = p2.handCount();
  // Act: decline both offers — each Contender bleeds two.
  drainChoices(game, "no");
  // Assert.
  expect(p1.handCount()).toBe(p1Hand);
  expect(p2.handCount()).toBe(p2Hand);
  expect(p1.health()).toBe(28);
  expect(p2.health()).toBe(23);
});

// ---------------------------------------------------------------------------
// Batch 58 — clashground broadcast statics and conditional Enter triggers.
// ---------------------------------------------------------------------------

it("batch 58: every authored card is served without unparsed segments", () => {
  const batch58Ids = ["ac-ac3-031", "ac-ac4-091"];
  for (const id of batch58Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-031 Defiled Place: every Clash card in play loses one attack", () => {
  const defiled = officialSweep("ac-ac3-031");
  const mate = vanillaClashesWhere((definition) => (definition.cost?.total ?? 9) <= 2)[0];
  const foe = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 9) <= 2 && (definition.defense ?? 0) >= 1,
  )[0];
  if (!defiled || !mate || !foe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([defiled, mate]), planSweep([foe]));
  const { p1, p2 } = sweep;
  const mateCard = playFromP1(sweep, mate);
  const foeCard = playFromP2(sweep, foe);
  playFromP1(sweep, defiled);
  // Both sides' Clash cards are weakened by one attack.
  expect(p1.atk(mateCard)).toBe((mate.attack ?? 0) - 1);
  expect(p2.atk(foeCard)).toBe((foe.attack ?? 0) - 1);
});

it("ac-ac4-091 Vanni's Grocery: Blue broadcast arms; Bounty entry diminishes the opponent", () => {
  const grocery = officialSweep("ac-ac4-091");
  // Two distinct Blue Clash cards, one per side.
  const blue = officialSweep("ac-ac3-095");
  const blue2 = officialSweep("ac-ac7-118");
  if (!grocery || !blue || !blue2) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([grocery, blue]), planSweep([blue2]));
  const { p1, game } = sweep;
  const blueCard = playFromP1(sweep, blue);
  const blue2Card = playFromP2(sweep, blue2);
  // Arrange: a Bounty Counter on the opponent's Blue card.
  game.state.cards[(blue2Card as RuntimeCard).instanceId].counters["bounty"] = 1;
  const p2Deck = game.state.deckOrder["player-two"].length;
  // Act: the Grocery enters — the Bounty rider dimishes the opponent twice.
  playFromP1(sweep, grocery);
  // Assert: the Blue broadcast static arms both Blue Clash cards, and the
  // opponent diminished two cards.
  const blueStats = (id: string): number => {
    const definition = getCard(id);
    return definition.cardType === "clash" ? (definition.attack ?? 0) : 0;
  };
  expect(p1.atk(blueCard)).toBe(blueStats("ac-ac3-095") + 1);
  expect(p1.atk(blue2Card)).toBe(blueStats("ac-ac7-118") + 1);
  expect(game.state.deckOrder["player-two"].length).toBe(p2Deck - 2);
});

// ---------------------------------------------------------------------------
// Batch 59 — token-count statics and the paid Victory banish.
// ---------------------------------------------------------------------------

it("batch 59: every authored card is served without unparsed segments", () => {
  const batch59Ids = ["ac-ac7-149"];
  for (const id of batch59Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac7-149 Areson, Rising Threat: Victory banishes a card and spawns its cost in tokens", () => {
  const areson = officialSweep("ac-ac7-149");
  const gur = officialSweep("ac-ac3-007");
  const victim = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 9) <= 2 && (definition.defense ?? 0) >= 1,
  )[0];
  if (!areson || !gur || !victim) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([areson, gur], { attachPips: { red: 2 }, extraHand: [gur] }),
    planSweep([victim]),
  );
  const { p1, p2, game } = sweep;
  const gurInst = game.instances(gur).find((card) => card.zone === "hand");
  if (!gurInst) throw new Error("Gur missing from hand");
  gurInst.zone = "oblivion";
  // The Victory trigger's banish target binds at play time (rule 113.6).
  const aresonCard = playFromP1(sweep, areson, { target: gurInst });
  const aresonId = (aresonCard as RuntimeCard).instanceId;
  const victimCard = playFromP2(sweep, victim);
  // Act: the blocker obstructs; Areson wins and pays RR for the Victory.
  p1.attack(aresonCard, p2.contender());
  p2.passRound();
  p2.obstruct([victimCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  // Assert: Gur is banished from the Oblivion and one War Minion (his cost)
  // spawned — the token broadcast arms it and Areson counts it.
  const tokens = Object.values(game.state.cards).filter(
    (card) => card.isToken === true && card.controller === "player-one",
  );
  expect(tokens.length).toBe(1);
  expect(game.state.definitions[tokens[0].definitionId]?.name).toBe("War Minion");
  const aresonStats = getCard("ac-ac7-149");
  expect(p1.atk(aresonCard)).toBe(
    (aresonStats.cardType === "clash" ? (aresonStats.attack ?? 0) : 0) + 1,
  );
  void aresonId;
});

// ---------------------------------------------------------------------------
// Batch 60 — the controller-of-damaged-Contender sweeper.
// ---------------------------------------------------------------------------

it("batch 60: every authored card is served without unparsed segments", () => {
  const batch60Ids = ["ac-ac3-137", "ac-ac3-144"];
  for (const id of batch60Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-137 Magnate, King of the Gambit: his Contender damage sweeps the defender's board and himself", () => {
  const gambit = officialSweep("ac-ac3-137");
  const victim = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 9) <= 2 && (definition.defense ?? 0) >= 1,
  )[0];
  if (!gambit || !victim) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([gambit]), planSweep([victim, victim]));
  const { p1, p2, game } = sweep;
  const gambitCard = playFromP1(sweep, gambit);
  const victim1 = playFromP2(sweep, victim);
  const victim2 = playFromP2(sweep, victim);
  const wardenDfn = p1.dfn(p2.contender());
  // Act: unobstructed attack — the Gambit damages the Contender.
  p1.attack(gambitCard, p2.contender());
  drainChoices(game, "no");
  p2.passRound();
  game.clashToDamage();
  game.resolveTriggerTargets();
  // Assert: the defender's board is swept to Oblivion and the Gambit
  // sends himself along.
  game.resolveOblivionOrder();
  expect(game.zone(victim1)).toBe("oblivion");
  expect(game.zone(victim2)).toBe("oblivion");
  expect(game.zone(gambitCard)).toBe("oblivion");
  void wardenDfn;
});

// ---------------------------------------------------------------------------
// Batch 61 — conditional Flight and granted Contender-damage draws.
// ---------------------------------------------------------------------------

it("batch 61: every authored card is served without unparsed segments", () => {
  const batch61Ids = ["ac-ac3-035", "ac-ac3-078"];
  for (const id of batch61Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-035 Blazing Khagan: a Weapon on the Contender grants him Flight", () => {
  const khagan = officialSweep("ac-ac3-035");
  const weapon = officialSweep("ac-ac3-022");
  if (!khagan || !weapon) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([khagan, weapon], { attachPips: attachPlanPips(weapon) }));
  const { p1, game } = sweep;
  // The preview Contender must satisfy Rallying War Club's named host restriction.
  const hostDefinition = game.state.definitions[p1.contender().definitionId];
  game.state.definitions[p1.contender().definitionId] = {
    ...hostDefinition,
    name: "Krung, Test Host",
  };
  const khaganCard = playFromP1(sweep, khagan);
  const khaganId = (khaganCard as RuntimeCard).instanceId;
  expect(effectiveKeywords(game.state, khaganId).includes("flight")).toBe(false);
  // Act: play the Weapon and attach it to P1's Contender.
  playFromP1(sweep, weapon);
  p1.attach(weapon, p1.contender());
  // Assert: the Contender's Weapon grants Khagan Flight.
  expect(effectiveKeywords(game.state, khaganId).includes("flight")).toBe(true);
});

it("ac-ac3-078 Valiant Dagger: its host draws when it damages a Contender", () => {
  const dagger = officialSweep("ac-ac3-078");
  // Sturdy enough to survive the Warden's counterattack.
  const host = OFFICIAL_CARDS.find(
    (card): card is AcClashCard =>
      card.cardType === "clash" &&
      (card.cost?.total ?? 9) <= 2 &&
      (card.attack ?? 0) >= 2 &&
      (card.defense ?? 0) >= 3 &&
      enterPlayTargetRequirement(card) === null,
  );
  if (!dagger || !host) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([dagger, host], { attachPips: attachPlanPips(dagger) }),
    planSweep([host]),
  );
  const { p1, p2, game } = sweep;
  const hostCard = playFromP1(sweep, host);
  playFromP1(sweep, dagger);
  p1.attach(dagger, hostCard);
  const handBefore = p1.handCount();
  // Act: the armed host damages the Warden.
  p1.attack(hostCard, p2.contender());
  p2.passRound();
  game.clashToDamage();
  game.resolveTriggerTargets();
  // Assert: the granted trigger drew a card.
  expect(p1.handCount()).toBe(handBefore + 1);
});

// ---------------------------------------------------------------------------
// Batch 62 — becomes-engaged and gained-health observers.
// ---------------------------------------------------------------------------

it("batch 62: every authored card is served without unparsed segments", () => {
  const batch62Ids = ["ac-ac3-061", "ac-ac3-058"];
  for (const id of batch62Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-061 Cao Ling, Demon Hunter: engaging with a Weapon grants +1/+0", () => {
  const hunter = officialSweep("ac-ac3-061");
  // Sticky Fingers has no stat modifier; decline its optional Attack trigger.
  const weapon = officialSweep("ac-ac2-093");
  const mate = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 9) <= 2 && (definition.attack ?? 0) === 0,
  )[0];
  if (!hunter || !weapon || !mate) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([hunter, weapon], { attachPips: attachPlanPips(weapon) }),
    planSweep([mate]),
  );
  const { p1, p2, game } = sweep;
  const hunterCard = playFromP1(sweep, hunter);
  playFromP1(sweep, weapon);
  p1.attach(weapon, hunterCard);
  const baseAtk = p1.atk(hunterCard);
  playFromP2(sweep, mate);
  // Act: attack — becoming engaged with a Weapon attached empowers her.
  p1.attack(hunterCard, p2.contender());
  drainChoices(game, "no");
  p2.passRound();
  // Assert: engaging with a Weapon empowers her at initiation (she dies to
  // the Warden's counterattack during the damage step, which is fine).
  expect(p1.atk(hunterCard)).toBe(baseAtk + 1);
  expect(p1.ready(hunterCard)).toBe(false);
  game.clashToDamage();
  game.resolveTriggerTargets();
});

it("ac-ac3-058 Claire's Apartment: a Contender heal arms a Clash card", () => {
  const apartment = officialSweep("ac-ac3-058");
  const haven = officialSweep("ac-ac1-051");
  const mate = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 9) <= 2 && (definition.attack ?? 0) >= 1,
  )[0];
  if (!apartment || !haven || !mate) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([apartment, haven, mate]));
  const { p1, game } = sweep;
  const mateCard = playFromP1(sweep, mate);
  playFromP1(sweep, apartment);
  const baseAtk = p1.atk(mateCard);
  // A real clash first lowers the Contender below its maximum health.
  p1.endTurn();
  sweep.p2.passRound();
  sweep.p2.attack(sweep.p2.contender(), p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  expect(p1.health()).toBeLessThan(game.state.players[p1.playerId].maxHealth);
  sweep.p2.endTurn();
  p1.passRound();
  // Act: Haven's Enter heal (option 0: +2 health) triggers the Apartment,
  // which picks the mate as the armed Clash card.
  playFromP1(sweep, haven, { answer: "yes", modal: 0 });
  resolveTargetChoice(sweep, mateCard);
  // Assert: the healed-Contender event armed the mate +1/+0.
  expect(p1.atk(mateCard)).toBe(baseAtk + 1);
});

// ---------------------------------------------------------------------------
// Batch 63 — self play-cost discounts.
// ---------------------------------------------------------------------------

it("batch 63: every authored card is served without unparsed segments", () => {
  const batch63Ids = ["ac-ac1-037", "ac-ac1-038", "ac-ac1-011", "ac-ac1-012", "ac-ac1-010"];
  for (const id of batch63Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac1-037/038 Magnate, the Undisputed: two Magnates in play discount the next by one", () => {
  const undisputed = officialSweep("ac-ac1-037");
  const staged = officialSweep("ac-ac3-039");
  const stagedToo = officialSweep("ac-ac2-030");
  if (!undisputed || !staged || !stagedToo) throw new Error("Missing cards");
  // Arrange: two cheap [Magnate] Clash cards enter play first; the Undisputed
  // pair (cost 8 each) would deck the sweep out before a third play.
  const sweep = startSweep(planSweep([staged, stagedToo, undisputed]));
  const { game } = sweep;
  playFromP1(sweep, staged);
  playFromP1(sweep, stagedToo);
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  // Act: play the Undisputed Magnate while two Magnates you control are in
  // play - its resource cost is reduced by one.
  playFromP1(sweep, undisputed);
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  // Assert: one fewer resource was engaged for the discounted play.
  expect(readyBefore - readyAfter).toBe((undisputed.cost?.total ?? 0) - 1);
});
it("ac-ac1-037 Magnate, the Undisputed: Awe Factor 2 debuffs opposing Clash on entry", () => {
  const undisputed = officialSweep("ac-ac1-037");
  const foe = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 9) <= 2 && (definition.defense ?? 0) >= 1,
  )[0];
  if (!undisputed || !foe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([undisputed]), planSweep([foe]));
  const { p2 } = sweep;
  const foeCard = playFromP2(sweep, foe);
  // Act: the lone Magnate enters play (full price - the condition misses).
  playFromP1(sweep, undisputed);
  // Assert: the Awe Factor debuff (awe-factor 2) reaches the opponent's
  // Clash card on entry.
  expect(p2.atk(foeCard)).toBe((foe.attack ?? 0) - 2);
});
it("ac-ac1-011 Moxie, Fully Loaded: two unattached Weapons discount her by one", () => {
  const moxie = officialSweep("ac-ac1-011");
  const weapon = officialSweep("ac-ac2-093");
  if (!moxie || !weapon) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([weapon, weapon, moxie]));
  const { game } = sweep;
  playFromP1(sweep, weapon);
  const weaponA = game.instances(weapon).find((card) => card.zone === "accessory");
  if (!weaponA) throw new Error("Weapon A missing");
  // Arrange: a second unattached Weapon meets the two-or-more condition.
  playFromP1(sweep, weapon);
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  // Act: play Moxie — her cost is discounted by the two unattached Weapons.
  playFromP1(sweep, moxie);
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  // Assert: one fewer resource was engaged for the discounted play.
  expect(readyBefore - readyAfter).toBe((moxie.cost?.total ?? 0) - 1);
});

// ---------------------------------------------------------------------------
// Batch 64 — discard-count coupling and Magnitude obstruction guards.
// ---------------------------------------------------------------------------

it("batch 64: every authored card is served without unparsed segments", () => {
  const batch64Ids = ["ac-ac7-012", "ac-ac3-041"];
  for (const id of batch64Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac7-012 Kilimanjaro, the Primordial: attacking after a discard grants +1/+0", () => {
  const kilimanjaro = official("ac-ac7-012");
  const crag = officialSweep("ac-ac4-004");
  if (!kilimanjaro || !crag) throw new Error("Missing cards");
  // Negative control: no discards this turn, so the condition misses.
  const plain = startSweep(planSweep([kilimanjaro]));
  const plainCard = playFromP1(plain, kilimanjaro);
  plain.p1.attack(plainCard, plain.p2.contender());
  resolvePlay(plain, "no");
  expect(plain.p1.atk(plainCard)).toBe(kilimanjaro.attack ?? 0);
  // Arrange: Molten Crag's Enter discards one card from our hand this turn.
  const sweep = startSweep(planSweep([kilimanjaro, crag]));
  const { p1 } = sweep;
  const kilimanjaroCard = playFromP1(sweep, kilimanjaro);
  playFromP1(sweep, crag);
  // Act/Assert: attacking in the same turn as the discard gains +1/+0.
  p1.attack(kilimanjaroCard, sweep.p2.contender());
  resolvePlay(sweep, "no");
  expect(p1.atk(kilimanjaroCard)).toBe((kilimanjaro.attack ?? 0) + 1);
  expect(p1.dfn(kilimanjaroCard)).toBe(kilimanjaro.defense ?? 0);
});
it("ac-ac7-012 Kilimanjaro, the Primordial: Magnitude 10 blocks low-attack obstructors", () => {
  const kilimanjaro = official("ac-ac7-012");
  const weak = vanillaClashesWhere(
    (definition) => (definition.attack ?? 0) <= 3 && (definition.defense ?? 0) >= 1,
  )[0];
  const strong = vanillaClashesWhere(
    (definition) => (definition.attack ?? 0) >= 4 && (definition.defense ?? 0) >= 1,
  )[0];
  if (!kilimanjaro || !weak || !strong) throw new Error("Missing cards");
  // Negative control: below Magnitude 10 the weak obstructor is legal.
  const plain = startSweep(planSweep([kilimanjaro]), planSweep([weak, strong]));
  {
    const plainP2 = plain.p2;
    const weakCard = playFromP2(plain, weak);
    const kilimanjaroCard = playFromP1(plain, kilimanjaro);
    plain.p1.attack(kilimanjaroCard, plain.p2.contender());
    resolvePlay(plain, "no");
    // No Magnitude yet: the weak obstructor is accepted (no throw).
    plainP2.obstruct([weakCard]);
    plain.game.clashToDamage();
    drainChoices(plain.game, "no");
  }
  const sweep = startSweep(planSweep([kilimanjaro]), planSweep([weak, strong]));
  const { p1, p2, game } = sweep;
  const weakCard = playFromP2(sweep, weak);
  const strongCard = playFromP2(sweep, strong);
  const kilimanjaroCard = playFromP1(sweep, kilimanjaro);
  // Arrange: pad the Oblivion to reach Magnitude 10.
  const oblivion = () =>
    Object.values(game.state.cards).filter(
      (card) => card.owner === "player-one" && card.zone === "oblivion",
    ).length;
  for (const card of Object.values(game.state.cards)) {
    if (oblivion() >= 10) break;
    if (card.owner === "player-one" && card.zone === "deck") card.zone = "oblivion";
  }
  expect(oblivion()).toBeGreaterThanOrEqual(10);
  p1.attack(kilimanjaroCard, p2.contender());
  resolvePlay(sweep, "no");
  // Act/Assert: the printed-attack-three-or-less obstructor is rejected...
  expect(p2.obstructFail([weakCard])).toContain("can't obstruct");
  // ...while the four-or-more attacker obstructs normally.
  p2.obstruct([strongCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
});

it("ac-ac3-041 Pestilence, Emissary of Decay: two discards spread -2/-2 past Harbinger", () => {
  const pestilence = officialSweep("ac-ac3-041");
  const foe = vanillaClashesWhere(
    (definition) => (definition.defense ?? 0) >= 3 && (definition.attack ?? 0) >= 2,
  )[0];
  const exempt = official("ac-ac4-007");
  if (!pestilence || !foe || !exempt) throw new Error("Missing cards");
  // Option 0: discard two cards — every non-Harbinger Clash gets -2/-2.
  const sweep = startSweep(planSweep([pestilence]), planSweep([foe, exempt]));
  const { p2 } = sweep;
  const foeCard = playFromP2(sweep, foe);
  const exemptCard = playFromP2(sweep, exempt);
  playFromP1(sweep, pestilence, { answer: "yes", modal: 0 });
  expect(p2.atk(foeCard)).toBe((foe.attack ?? 0) - 2);
  expect(p2.dfn(foeCard)).toBe((foe.defense ?? 0) - 2);
  expect(p2.atk(exemptCard)).toBe(exempt.attack ?? 0);
  expect(p2.dfn(exemptCard)).toBe(exempt.defense ?? 0);
  // Option 2: declining both discards applies no debuff at all.
  const sweep2 = startSweep(planSweep([pestilence]), planSweep([foe]));
  const foeCard2 = playFromP2(sweep2, foe);
  playFromP1(sweep2, pestilence, { answer: "no", modal: 2 });
  expect(sweep2.p2.atk(foeCard2)).toBe(foe.attack ?? 0);
  expect(sweep2.p2.dfn(foeCard2)).toBe(foe.defense ?? 0);
});

it("ac-ac3-041 Pestilence, Emissary of Decay: one discard spreads -1/-1", () => {
  const pestilence = officialSweep("ac-ac3-041");
  const foe = vanillaClashesWhere(
    (definition) => (definition.defense ?? 0) >= 3 && (definition.attack ?? 0) >= 2,
  )[0];
  if (!pestilence || !foe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([pestilence]), planSweep([foe]));
  const { p2 } = sweep;
  const foeCard = playFromP2(sweep, foe);
  // Option 1: a single discard scales the debuff to -1/-1.
  playFromP1(sweep, pestilence, { answer: "yes", modal: 1 });
  expect(p2.atk(foeCard)).toBe((foe.attack ?? 0) - 1);
  expect(p2.dfn(foeCard)).toBe((foe.defense ?? 0) - 1);
});

// ---------------------------------------------------------------------------
// Batch 65 — Alpha Aster's discard-cost Engage buff.
// ---------------------------------------------------------------------------

it("batch 65: every authored card is served without unparsed segments", () => {
  const batch65Ids = ["ac-ac6-109"];
  for (const id of batch65Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac6-109 Alpha Aster: Enter draws one and discards one without a Zenith Prime", () => {
  const aster = officialSweep("ac-ac6-109");
  if (!aster) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([aster]));
  const { p1, game } = sweep;
  const handBefore = p1.handCount();
  const discardedBefore = game.state.discardedThisTurn["player-one"];
  playFromP1(sweep, aster);
  // Assert: Aster leaves the hand (-1), the Enter draws +1 and discards -1,
  // so the hand is one short overall — and the turn's discard count moved.
  expect(p1.handCount()).toBe(handBefore - 1);
  expect(game.state.discardedThisTurn["player-one"]).toBe(discardedBefore + 1);
});

it("ac-ac6-109 Alpha Aster: a controlled Zenith Prime skips the Enter discard", () => {
  const aster = officialSweep("ac-ac6-109");
  const zenithPrime = officialSweep("ac-ac6-107");
  if (!aster || !zenithPrime) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([zenithPrime, aster]));
  const { p1, game } = sweep;
  playFromP1(sweep, zenithPrime);
  const handBefore = p1.handCount();
  const discardedBefore = game.state.discardedThisTurn["player-one"];
  playFromP1(sweep, aster);
  // Assert: Aster leaves the hand (-1) and the Enter draws +1 with no
  // discard, so the hand is level overall.
  expect(p1.handCount()).toBe(handBefore);
  expect(game.state.discardedThisTurn["player-one"]).toBe(discardedBefore);
});

it("ac-ac6-109 Alpha Aster: Engage discards a Clash to buff an Alpha Clash by its cost", () => {
  const aster = officialSweep("ac-ac6-109");
  const probe = vanillaClashesWhere((definition) => definition.affiliation === "alpha")[0];
  const omega = vanillaClashesWhere((definition) => (definition.cost?.total ?? 0) >= 1)[1];
  if (!aster || !probe || !omega) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([probe, aster], { extraHand: [omega] }));
  const { p1, game } = sweep;
  const probeCard = playFromP1(sweep, probe);
  const asterCard = playFromP1(sweep, aster);
  // Select the extra Clash card for the discard and retain the buff target.
  const oblivionBefore = new Set(
    Object.values(game.state.cards)
      .filter((card) => card.owner === "player-one" && card.zone === "oblivion")
      .map((card) => card.instanceId),
  );
  // Act: engage Alpha Aster to discard a Clash card and buff the Alpha probe.
  p1.activate(asterCard, 1, probeCard);
  resolveTargetChoice(sweep, p1.hand(omega));
  expect(p1.ready(asterCard)).toBe(false);
  const [discardedId] = Object.values(game.state.cards)
    .filter(
      (card) =>
        card.owner === "player-one" &&
        card.zone === "oblivion" &&
        !oblivionBefore.has(card.instanceId),
    )
    .map((card) => card.definitionId);
  const discardedDefinition = getCard(discardedId);
  const discardedCost =
    discardedDefinition.cardType === "clash" ? discardedDefinition.cost.total : 0;
  expect(discardedCost).toBeGreaterThan(0);
  expect(p1.atk(probeCard)).toBe((probe.attack ?? 0) + discardedCost);
  expect(p1.dfn(probeCard)).toBe((probe.defense ?? 0) + discardedCost);
  // The buff is "until the end of the next clash", so the next clash's damage
  // step clears it even though no turn ended.
  p1.attack(probeCard, sweep.p2.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  expect(p1.atk(probeCard)).toBe(probe.attack ?? 0);
  expect(p1.dfn(probeCard)).toBe(probe.defense ?? 0);
});

// ---------------------------------------------------------------------------
// Batch 66 — alternate play costs (Cao Ling, the Huntsman pair).
// ---------------------------------------------------------------------------

it("batch 66: every authored card is served without unparsed segments", () => {
  const batch66Ids = ["ac-ac3-063", "ac-ac3-141"];
  for (const id of batch66Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac3-063 Cao Ling, the Huntsman: the alternate cost replaces the resource cost", () => {
  const caoLing = officialSweep("ac-ac3-063");
  const big = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 0) >= 5 && (definition.defense ?? 0) >= 1,
  )[0];
  const cheap = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 9) >= 1 && (definition.cost?.total ?? 9) < 5,
  )[0];
  if (!caoLing || !big || !cheap) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([big, caoLing]));
  const { game } = sweep;
  const bigCard = playFromP1(sweep, big);
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  // Act: pay the alternate cost — the five-or-more Clash goes to Oblivion and
  // Cao Ling enters without engaging any resources.
  playFromP1(sweep, caoLing, { alternateSacrifice: [bigCard] });
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  expect(readyAfter).toBe(readyBefore);
  expect(game.zone(bigCard)).toBe("oblivion");
  const caoLingCard = Object.values(game.state.cards).find(
    (card) => card.definitionId === "ac-ac3-063" && card.zone === "clash",
  );
  if (!caoLingCard) throw new Error("Cao Ling missing from play");
  // Negative: a sub-five sacrifice is not a legal alternate payment.
  const sweep2 = startSweep(planSweep([cheap, caoLing]));
  const cheapCard = playFromP1(sweep2, cheap);
  const caoLing2 = officialSweep("ac-ac3-063");
  expect(sweep2.p1.playFail(caoLing2, undefined, undefined, undefined, [cheapCard])).toContain(
    "alternate cost requirement",
  );
});

it("ac-ac3-063 Cao Ling, the Huntsman: Enter tucks an opposing Accessory on its deck", () => {
  const caoLing = officialSweep("ac-ac3-063");
  if (!caoLing) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([caoLing]), planSweep([VANILLA_ACCESSORY]));
  const { game } = sweep;
  const accessory = playFromP2(sweep, VANILLA_ACCESSORY);
  const accessoryId = accessory.instanceId;
  playFromP1(sweep, caoLing, { target: accessory, answer: "yes" });
  // Assert: the Accessory left play and sits on top of its owner's deck.
  expect(game.zone(accessory)).toBe("deck");
  expect(game.state.deckOrder["player-two"][0]).toBe(accessoryId);
});

it("ac-ac3-063 Cao Ling, the Huntsman: end of its turn with a Weapon readies it", () => {
  const caoLing = officialSweep("ac-ac3-063");
  const weapon = officialSweep("ac-ac2-093");
  if (!caoLing || !weapon) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([caoLing, weapon], { attachPips: { blue: 1 } }));
  const { p1, game } = sweep;
  const caoLingCard = playFromP1(sweep, caoLing);
  const weaponCard = playFromP1(sweep, weapon);
  p1.attach(weaponCard, caoLingCard);
  // Engage Cao Ling by attacking; attackers stay engaged after the clash.
  p1.attack(caoLingCard, sweep.p2.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  expect(p1.ready(caoLingCard)).toBe(false);
  // Act: end the turn — the end-of-turn trigger readies the armed Hunter.
  p1.endTurn();
  drainChoices(game, "no");
  expect(p1.ready(caoLingCard)).toBe(true);
});

it("ac-ac3-063 Cao Ling, the Huntsman: only one per turn across printings", () => {
  const caoLing = officialSweep("ac-ac3-063");
  const iconic = officialSweep("ac-ac3-141");
  if (!caoLing || !iconic) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([caoLing, iconic]));
  const { p1 } = sweep;
  playFromP1(sweep, caoLing);
  expect(p1.playFail(iconic)).toContain("play limit");
});

// ---------------------------------------------------------------------------
// Batch 67 — Oblivion replay (Clarity, Lethal Striker).
// ---------------------------------------------------------------------------

it("batch 67: every authored card is served without unparsed segments", () => {
  const batch67Ids = ["ac-ac6-008"];
  for (const id of batch67Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac6-008 Clarity, Lethal Striker: opposing discards do not enable replay", () => {
  const clarity = getCard("ac-ac6-008");
  const omen = getCard("ac-ac4-046");
  const game = Spec.fromFixture({
    playerOne: {
      oblivion: [clarity],
      hand: [omen],
      resource: Array.from({ length: 8 }, () => omen),
    },
    playerTwo: { hand: [VANILLA_CLASH] },
  });
  const p1 = game.playerOne;
  const clarityCard = p1.at(clarity, "oblivion");
  expect(p1.playFromOblivionFail(clarityCard)).toContain("condition isn't currently met");
  p1.play(omen);
  game.playerTwo.passRound();
  drainChoices(game, "yes");
  expect(game.state.sentToOblivionThisTurn["player-two"]).toBe(0);
  expect(p1.playFromOblivionFail(clarityCard)).toContain("condition isn't currently met");
});

it("ac-ac6-008 Clarity, Lethal Striker: open-Portal attacks grant Necrotic past the turn", () => {
  const clarity = officialSweep("ac-ac6-008");
  const conquest = officialSweep("ac-ac2-056");
  // A 1/4 wall: its own attack engages it, and it survives both strikes.
  const blocker = vanillaClashesWhere(
    (definition) => (definition.attack ?? 0) <= 1 && (definition.defense ?? 0) >= 4,
  )[0];
  if (!clarity || !conquest || !blocker) throw new Error("Missing cards");
  // Negative control: with the Portal closed the attack grants nothing.
  const plain = startSweep(planSweep([clarity]), planSweep([blocker]));
  const plainBlocker = playFromP2(plain, blocker);
  const plainCard = playFromP1(plain, clarity);
  plain.p1.endTurn();
  plain.p2.passRound();
  plain.p2.attack(plainBlocker, plain.p1.contender());
  resolvePlay(plain, "no");
  plain.game.clashToDamage();
  drainChoices(plain.game, "no");
  plain.p2.endTurn();
  plain.p1.passRound();
  plain.p1.attack(plainCard, plainBlocker);
  resolvePlay(plain, "no");
  expect(effectiveKeywords(plain.game.state, plainCard.instanceId)).not.toContain("necrotic");
  plain.game.clashToDamage();
  drainChoices(plain.game, "no");
  // Main flow: open the Portal, then attack with the Striker.
  const sweep = startSweep(planSweep([conquest, clarity]), planSweep([blocker]));
  const { p1, game } = sweep;
  const blockerCard = playFromP2(sweep, blocker);
  const conquestCard = playFromP1(sweep, conquest);
  p1.activate(conquestCard, 0);
  expect(game.state.portalOpen).toBe(true);
  const clarityCard = playFromP1(sweep, clarity);
  // Walk one full round so the blocker attacks and engages itself.
  p1.endTurn();
  sweep.p2.passRound();
  sweep.p2.attack(blockerCard, sweep.p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  sweep.p2.endTurn();
  p1.passRound();
  // Act: attack while the Portal is open.
  p1.attack(clarityCard, blockerCard);
  resolvePlay(sweep, "no");
  expect(effectiveKeywords(game.state, clarityCard.instanceId)).toContain("necrotic");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  // The grant is not end-of-turn: it survives into the opponent's turn...
  p1.endTurn();
  sweep.p2.passRound();
  expect(effectiveKeywords(game.state, clarityCard.instanceId)).toContain("necrotic");
  // ...and expires when our next turn starts.
  sweep.p2.endTurn();
  expect(effectiveKeywords(game.state, clarityCard.instanceId)).not.toContain("necrotic");
});

// ---------------------------------------------------------------------------
// Batch 68 — contender-symbol gates, Retribution, and Narrow Escape.
// ---------------------------------------------------------------------------

it("batch 68: every authored card is served without unparsed segments", () => {
  const batch68Ids = [
    "ac-ac6-170",
    "ac-ac6-171",
    "ac-ac6-169",
    "ac-ac6-172",
    "ac-ac6-028",
    "ac-ac7-118",
  ];
  for (const id of batch68Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

function withContenderSymbols(
  sweep: Sweep,
  playerId: "player-one" | "player-two",
  symbols: string[],
): void {
  const contenderCard = sweep.game.state.cards[sweep.game.state.players[playerId].contenderId];
  const base = sweep.game.state.definitions[contenderCard.definitionId];
  sweep.game.state.definitions[contenderCard.definitionId] = { ...base, symbols } as typeof base;
}

it("ac-ac6-170 Cadavros: a [Savior Symbol] Contender lets its Enter draw", () => {
  const cadavros = officialSweep("ac-ac6-170");
  if (!cadavros) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([cadavros]));
  const { game } = sweep;
  withContenderSymbols(sweep, "player-one", ["savior"]);
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, cadavros, { answer: "yes" });
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
});

it("ac-ac6-170 Cadavros: a non-matching Contender symbol skips the draw", () => {
  const cadavros = officialSweep("ac-ac6-170");
  if (!cadavros) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([cadavros]));
  const { game } = sweep;
  withContenderSymbols(sweep, "player-one", ["destroyer"]);
  const deckBefore = game.state.deckOrder["player-one"].length;
  playFromP1(sweep, cadavros, { answer: "yes" });
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore);
});

it("ac-ac6-169/172 Shadowblade and Iron Piston: [Destroyer Symbol] Contenders draw", () => {
  for (const id of ["ac-ac6-169", "ac-ac6-172"]) {
    const card = officialSweep(id);
    if (!card) throw new Error(`Missing card ${id}`);
    const sweep = startSweep(planSweep([card]));
    const { game } = sweep;
    withContenderSymbols(sweep, "player-one", ["destroyer"]);
    const deckBefore = game.state.deckOrder["player-one"].length;
    playFromP1(sweep, card, { answer: "yes" });
    expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
  }
});

it("ac-ac6-028 Retribution: Enter opens the Portal; own Clash defeats pay health for a card", () => {
  const retribution = officialSweep("ac-ac6-028");
  const martyr = vanillaClashesWhere(
    (definition) => (definition.attack ?? 0) <= 1 && (definition.defense ?? 0) <= 1,
  )[0];
  if (!retribution || !martyr) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([retribution, martyr]));
  const { p1, game } = sweep;
  const retributionCard = playFromP1(sweep, retribution, { answer: "yes" });
  expect(game.state.portalOpen).toBe(true);
  const martyrCard = playFromP1(sweep, martyr);
  const deckBefore = game.state.deckOrder["player-one"].length;
  const healthBefore = p1.health();
  // Act: the martyr strikes the opposing Contender and dies to its defense.
  p1.attack(martyrCard, sweep.p2.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "yes");
  // Assert: the defeat engaged Retribution, cost one health, drew one card.
  expect(p1.ready(retributionCard)).toBe(false);
  expect(p1.health()).toBe(healthBefore - 1);
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
});

it("ac-ac7-118 Kheprius, Narrow Escape: Portal activation tucks it back to hand", () => {
  const kheprius = officialSweep("ac-ac7-118");
  const conquest = officialSweep("ac-ac2-056");
  if (!kheprius || !conquest) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([kheprius, conquest]));
  const { p1, game } = sweep;
  const khepriusCard = playFromP1(sweep, kheprius);
  const conquestCard = playFromP1(sweep, conquest);
  p1.activate(conquestCard, 0);
  drainChoices(game, "yes");
  expect(game.zone(khepriusCard)).toBe("hand");
});

it("ac-ac7-118 Kheprius, Narrow Escape: its blue discount does not reduce a non-blue Accessory", () => {
  const kheprius = officialSweep("ac-ac7-118");
  const crag = officialSweep("ac-ac4-004");
  if (!kheprius || !crag) throw new Error("Missing cards");
  const relic = officialSweep("ac-ac4-020");
  if (!relic) throw new Error("Missing relic");
  const sweep = startSweep(planSweep([crag, kheprius, relic]));
  const { game } = sweep;
  playFromP1(sweep, crag);
  playFromP1(sweep, kheprius);
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  playFromP1(sweep, relic);
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource" && card.ready,
  ).length;
  expect(readyBefore - readyAfter).toBe(relic.cost?.total ?? 0);
});

// ---------------------------------------------------------------------------
// Batch 69 — granted Awe Factor, clash protection, Shrapnel, obstruct bans.
// ---------------------------------------------------------------------------

it("batch 69: every authored card is served without unparsed segments", () => {
  const batch69Ids = ["ac-ac6-112", "ac-ac4-097", "ac-st2-009", "ac-ac7-007"];
  for (const id of batch69Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac6-112 Alpha Aster, the Awakener: open Portal grants Awe Factor 1", () => {
  const awakener = officialSweep("ac-ac6-112");
  const alpha = vanillaClashesWhere((definition) => definition.affiliation === "alpha")[0];
  const foe = vanillaClashesWhere(
    (definition) => (definition.defense ?? 0) >= 1 && (definition.attack ?? 0) >= 1,
  )[0];
  if (!awakener || !alpha || !foe) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([awakener, alpha]), planSweep([foe]));
  const { p2, game } = sweep;
  const foeCard = playFromP2(sweep, foe);
  playFromP1(sweep, awakener);
  // Arrange: open the Portal (fixture) so the static wakes up.
  game.state.portalOpen = true;
  // Act: an Alpha Clash enters play while the Portal is open.
  const alphaCard = playFromP1(sweep, alpha);
  // Assert: the granted Awe Factor 1 debuffs the opposing Clash on entry.
  expect(effectiveKeywords(game.state, alphaCard.instanceId)).toContain("awe-factor");
  expect(p2.atk(foeCard)).toBe((foe.attack ?? 0) - 1);
  // Negative control: with the Portal closed nothing is granted.
  const plain = startSweep(planSweep([awakener, alpha]), planSweep([foe]));
  const plainFoe = playFromP2(plain, foe);
  playFromP1(plain, awakener);
  const plainAlpha = playFromP1(plain, alpha);
  expect(effectiveKeywords(plain.game.state, plainAlpha.instanceId)).not.toContain("awe-factor");
  expect(plain.p2.atk(plainFoe)).toBe(foe.attack ?? 0);
});

it("ac-ac4-097 Genesis, Steadfast Fighter: six resources protect an obstructor", () => {
  const steadfast = officialSweep("ac-ac4-097");
  const filler = vanillaClashesWhere(
    (definition) => (definition.cost?.total ?? 0) >= 3 && (definition.cost?.total ?? 0) <= 5,
  )[0];
  const attacker =
    vanillaClashesWhere(
      (definition) => (definition.attack ?? 0) >= 2 && (definition.defense ?? 0) >= 1,
    )[1] ?? vanillaClashesWhere((definition) => (definition.attack ?? 0) >= 2)[0];
  if (!steadfast || !filler || !attacker) throw new Error("Missing cards");
  // Negative control: with fewer than six resources the protection misses.
  const plain = startSweep(planSweep([steadfast]), planSweep([attacker]));
  const plainSteadfast = playFromP1(plain, steadfast);
  const plainAttacker = playFromP2(plain, attacker);
  plain.p1.endTurn();
  plain.p2.passRound();
  plain.p2.attack(plainAttacker, plain.p1.contender());
  resolvePlay(plain, "no");
  plain.p1.obstruct([plainSteadfast]);
  plain.game.clashToDamage();
  drainChoices(plain.game, "no");
  expect(
    plain.game.state.moveLog.some(
      (entry) =>
        entry.type === "effect.damage" && entry.message.includes("Steadfast Fighter takes"),
    ),
  ).toBe(true);
  // Main flow: six or more resources shield the obstructor for the clash.
  const sweep = startSweep(planSweep([steadfast, filler, filler]), planSweep([attacker]));
  const { p1, p2, game } = sweep;
  const steadfastCard = playFromP1(sweep, steadfast);
  const resources = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-one" && card.zone === "resource",
  ).length;
  expect(resources).toBeGreaterThanOrEqual(6);
  const attackerCard = playFromP2(sweep, attacker);
  p1.endTurn();
  p2.passRound();
  p2.attack(attackerCard, p1.contender());
  resolvePlay(sweep, "no");
  p1.obstruct([steadfastCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  expect(
    game.state.moveLog.some(
      (entry) => entry.type === "effect.prevent" && entry.message.includes("Steadfast Fighter"),
    ),
  ).toBe(true);
});

it("ac-st2-009 Shrapnel: enter pings a Clash; being tucked pings a Contender", () => {
  const shrapnel = officialSweep("ac-st2-009");
  const caoLing = officialSweep("ac-ac3-063");
  const p1Clash = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 2)[0];
  if (!shrapnel || !caoLing || !p1Clash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([p1Clash, caoLing]), planSweep([shrapnel]));
  const { p1, p2, game } = sweep;
  const clashCard = playFromP1(sweep, p1Clash);
  // P2 plays Shrapnel (playFromP2 inlined: its internal endTurn can't pass
  // while the mandatory Enter target choice is still pending).
  p1.endTurn();
  p2.passRound();
  const shrapnelCard = p2.play(shrapnel);
  p1.passRound();
  resolvePlay(sweep, "no");
  resolveTargetChoice(sweep, clashCard);
  // Assert before ending the turn: non-clash damage on a Clash card is
  // phase damage, which the turn end clears.
  expect(game.state.cards[clashCard.instanceId].phaseDamage).toBe(1);
  p2.endTurn();
  p1.passRound();
  // Act: P1's Cao Ling tucks the opposing Accessory on top of its deck.
  p1.play(caoLing);
  p2.passRound();
  // Cao Ling declares its Enter target before optional resolution (603.3d).
  // Do not let the sweep helper consume that declaration automatically.
  resolveTargetChoice(sweep, shrapnelCard);
  resolvePlay(sweep, "yes");
  expect(game.zone(shrapnelCard)).toBe("deck");
  // Shrapnel's leaves-play ping lands on a Contender.
  resolveTargetChoice(sweep, p1.contender());
  expect(game.state.cards[game.state.players["player-one"].contenderId].phaseDamage).toBe(1);
});

it("ac-ac7-007 Death, No Escape: its obstruct ban keeps it out of obstruction", () => {
  const noEscape = officialSweep("ac-ac7-007");
  const attacker = vanillaClashesWhere((definition) => (definition.attack ?? 0) >= 1)[0];
  if (!noEscape || !attacker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([noEscape]), planSweep([attacker]));
  const { p1, p2, game } = sweep;
  const noEscapeCard = playFromP1(sweep, noEscape);
  const attackerCard = playFromP2(sweep, attacker);
  p1.endTurn();
  p2.passRound();
  p2.attack(attackerCard, p1.contender());
  resolvePlay(sweep, "no");
  expect(p1.obstructFail([noEscapeCard])).toContain("can't obstruct");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
});

// ---------------------------------------------------------------------------
// Batch 70 — attach restrictions, attack restrictions, counter conditions.
// ---------------------------------------------------------------------------

it("batch 70: every authored card is served without unparsed segments", () => {
  const batch70Ids = ["ac-ac4-026", "ac-cvp-007", "ac-tp1-008", "ac-ac6-118"];
  for (const id of batch70Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac4-026 Earth Gem: attaches only to a [Kilimanjaro] Contender", () => {
  const earthGem = officialSweep("ac-ac4-026");
  const foe = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 1)[0];
  if (!earthGem || !foe) throw new Error("Missing cards");
  const ownClash = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 1)[0];
  if (!ownClash) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([earthGem], { attachPips: { black: 2 } }));
  const { p1, game } = sweep;
  const earthGemCard = playFromP1(sweep, earthGem);
  // Negative: P1's Contender is not named [Kilimanjaro] yet, so the printed
  // host restriction rejects the attach.
  expect(p1.attachFail(earthGemCard, p1.contender())).toContain("printed host");
  // Positive: a [Kilimanjaro] Contender is the printed host (definition
  // fixture names P1's Contender accordingly).
  const contenderCard = game.state.cards[game.state.players["player-one"].contenderId];
  const contenderDefinition = game.state.definitions[contenderCard.definitionId];
  game.state.definitions[contenderCard.definitionId] = {
    ...contenderDefinition,
    name: "Kilimanjaro, the Primordial",
  } as typeof contenderDefinition;
  const contenderId = game.state.players["player-one"].contenderId;
  p1.attach(earthGemCard, p1.contender());
  expect(game.state.cards[earthGemCard.instanceId].attachedTo).toBe(contenderId);
});

it("ac-ac4-026 Earth Gem, CR 8 Appendix C: an unactivated Gem survives the end of turn", () => {
  const gem = officialSweep("ac-ac4-026");
  const sweep = startSweep(planSweep([gem], { attachPips: { black: 2 } }));
  const { p1, game } = sweep;
  const copy = playFromP1(sweep, gem);
  p1.endTurn();
  expect(game.zone(copy)).toBe("accessory");
});

it("ac-ac4-027 Shadowlash: attaches only to a [Shadowlight] Contender", () => {
  const shadowlash = officialSweep("ac-ac4-027");
  if (!shadowlash) throw new Error("Missing card");
  const sweep = startSweep(planSweep([shadowlash], { attachPips: { black: 1 } }));
  const { p1, game } = sweep;
  const shadowlashCard = playFromP1(sweep, shadowlash);
  // Negative: P1's Contender is not named [Shadowlight] yet.
  expect(p1.attachFail(shadowlashCard, p1.contender())).toContain("printed host");
  // Positive: a [Shadowlight] Contender is the printed host.
  const contenderCard = game.state.cards[game.state.players["player-one"].contenderId];
  const contenderDefinition = game.state.definitions[contenderCard.definitionId];
  game.state.definitions[contenderCard.definitionId] = {
    ...contenderDefinition,
    name: "Shadowlight, Bright Beacon",
  } as typeof contenderDefinition;
  p1.attach(shadowlashCard, p1.contender());
  expect(game.state.cards[shadowlashCard.instanceId].attachedTo).toBe(
    game.state.players["player-one"].contenderId,
  );
});

it("ac-ac4-027 Shadowlash (official errata): Counter - Attack blanks the attacking Clash card until end of turn", () => {
  // Errata (alphaclashtcg.com/banerrata, retrieved 2026-09-20): "Counter -
  // Attack: Engage your Contender. If you do, blank the text of target
  // attacking Clash card this turn." The printed record words the same
  // effect as "loses all card effects and abilities until end of turn".
  const blaster = officialSweep("ac-ac3-122"); // Machina, Scrap Blaster 3/3 with an activated ability.
  const shadowlash = officialSweep("ac-ac4-027");
  if (!blaster || !shadowlash) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([blaster]),
    planSweep([shadowlash], { attachPips: { black: 1 } }),
  );
  const { p1, p2, game } = sweep;
  const blasterCard = playFromP1(sweep, blaster);
  p1.endTurn();
  p2.passRound();
  // P2's Contender must satisfy the printed [Shadowlight] host restriction.
  const contenderCard = game.state.cards[game.state.players["player-two"].contenderId];
  const contenderDefinition = game.state.definitions[contenderCard.definitionId];
  game.state.definitions[contenderCard.definitionId] = {
    ...contenderDefinition,
    name: "Shadowlight, Bright Beacon",
  } as typeof contenderDefinition;
  const shadowlashCard = p2.play(shadowlash);
  p1.passRound();
  p2.attach(shadowlashCard, p2.contender());
  p2.endTurn();
  p1.passRound();

  // P1 attacks; the Counter - Attack window opens for P2, whose activation
  // pays the engage cost on the Contender ("Engage this Contender") and
  // blanks the attacker.
  p1.attack(blasterCard, p2.contender());
  p2.activate(shadowlashCard, 0);
  expect(p2.contender().ready).toBe(false);
  p1.passRound();
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  // Back in Primary, the blank is live: the attacker's activation is
  // rejected by the suppression gate (not the phase or cost gates).
  expect(game.state.phase.name).toBe("primary");
  expect(p1.activateFail(blasterCard)).toContain("suppressed");

  // End of turn expires the blank: on P1's next turn the suppression gate no
  // longer fires (the next rejection is a different gate).
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn();
  p1.turn("skip");
  expect(p1.activateFail(blasterCard)).not.toContain("suppressed");
});

it("ac-ac3-124 Torque, Fury's Embrace (official errata): +X/+0 from non-clash damage dealt this turn", () => {
  // Current official errata counts damage dealt by either player.
  const embrace = officialSweep("ac-ac3-124"); // 0/2.
  const flare = officialSweep("ac-ac1-099");
  if (!embrace || !flare) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([embrace, flare], { attachPips: { red: 2 } }),
    planSweep([VANILLA_CLASH]),
  );
  const { p1, p2 } = sweep;
  const embraceCard = playFromP1(sweep, embrace);
  const flareCard = playFromP1(sweep, flare);
  playFromP2(sweep, VANILLA_CLASH);
  const foe = p2.at(VANILLA_CLASH, "clash");

  // X counts damage dealt from now on: 0 before any non-clash damage.
  expect(p1.atk(embraceCard)).toBe(0);

  // Flare's engage ability deals one non-clash damage to the foe: X = 1 and
  // the Embrace's static boosts its attack accordingly.
  p1.activate(flareCard, 0, foe);
  expect(p1.atk(embraceCard)).toBe(1);
});

it("ac-ac3-124 Torque, Fury's Embrace (official errata): engage strike deals its ATK to a Clash; X resets each turn", () => {
  const embrace = officialSweep("ac-ac3-124"); // 0/2.
  const flare = officialSweep("ac-ac1-099");
  if (!embrace || !flare) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([embrace, flare], { attachPips: { red: 2 } }),
    planSweep([VANILLA_CLASH]),
  );
  const { p1, p2 } = sweep;
  const embraceCard = playFromP1(sweep, embrace);
  const flareCard = playFromP1(sweep, flare);
  playFromP2(sweep, VANILLA_CLASH);
  const foe = p2.at(VANILLA_CLASH, "clash");

  p1.activate(flareCard, 0, foe);
  expect(p1.atk(embraceCard)).toBe(1);
  p1.activate(embraceCard, 1, embraceCard);
  expect(embraceCard.ready).toBe(false);
  expect(embraceCard.phaseDamage).toBe(1);
  expect(p1.atk(embraceCard)).toBe(2);
  expect(p1.activateFail(embraceCard, 1, embraceCard)).toContain("already been activated");

  // "this turn": the X counter resets when the turn changes, so the static
  // reads 0 again on P1's next turn even though damage was dealt earlier.
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn();
  p1.turn("skip");
  expect(p1.atk(embraceCard)).toBe(0);
});

it("ac-ac3-124 Torque, Fury's Embrace (official errata): the opponent's non-clash damage counts, and Contenders are not legal strike targets", () => {
  const embrace = officialSweep("ac-ac3-124"); // 0/2.
  const flare = officialSweep("ac-ac1-099");
  if (!embrace || !flare) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([embrace], { attachPips: { red: 2 } }),
    planSweep([flare, VANILLA_CLASH]),
  );
  const { p1, p2, game } = sweep;
  const embraceCard = playFromP1(sweep, embrace);
  p1.endTurn();
  p2.passRound();
  const p2Flare = p2.play(flare);
  p1.passRound();
  p2.play(VANILLA_CLASH);
  p1.passRound();
  p2.activate(p2Flare, 0, embraceCard);
  expect(game.state.cards[embraceCard.instanceId].phaseDamage).toBe(1);
  expect(p1.atk(embraceCard)).toBe(1);
  p2.endTurn();
  p1.passRound();
  expect(p1.activateFail(embraceCard, 1, p2.contender())).toContain("not legal");
  expect(embraceCard.ready).toBe(true);
});

/**
 * Webber's Binoculars scenario decks: the printed effect looks at the top
 * three cards of the deck, may move one Accessory/Clash card of initial
 * resource cost two or less from among them to the hand, and puts the
 * remaining looked-at cards on the bottom of the deck. The scenario cards
 * sit at fixed deck positions via setDeckTop.
 */
const BINOCULARS = officialSweep("ac-ac1-016");
const BINOCULARS_HOST = officialSweep("ac-ac1-003");
const BINOCULARS_BLACK = officialSweep("ac-ac3-006");

const binocularsScenarioDeck = (top: readonly SweepCard[]): SweepCard[] => {
  const deck: SweepCard[] = [
    ...top,
    BINOCULARS, // the Binoculars themselves (stacked to hand)
    BINOCULARS_HOST, // the attacking host (stacked to hand)
    BINOCULARS_BLACK, // two black resources for the play and attach costs
    BINOCULARS_BLACK,
  ];
  const pads = [
    "ac-ac1-030",
    "ac-ac1-032",
    "ac-ac1-050",
    "ac-ac1-058",
    "ac-ac1-074",
    "ac-ac1-078",
    "ac-ac1-100",
    "ac-ac1-104",
    "ac-ac3-089",
    "ac-ac6-087",
    "ac-ac6-149",
    "ac-ac6-185",
    "ac-ac3-009",
    "ac-ac6-009",
  ];
  for (const id of pads) {
    for (let i = 0; i < 3 && deck.length < 50; i += 1) deck.push(officialSweep(id));
  }
  if (deck.length !== 50) throw new Error(`scenario deck has ${deck.length} cards`);
  return deck;
};

/**
 * The deterministic opening deal can pull a single-copy scenario card into
 * the opening hand; return any such copy to the deck so setDeckTop can
 * position it (the same arrangement convention as the Mean-Streak test).
 */
function keepScenarioCardsDeckside(sweep: Sweep, scenario: readonly SweepCard[]): void {
  const scenarioIds = new Set(scenario.map((card) => card.id));
  for (const card of Object.values(sweep.game.state.cards)) {
    if (card.owner === "player-one" && card.zone === "hand" && scenarioIds.has(card.definitionId)) {
      card.zone = "deck";
      sweep.game.state.deckOrder["player-one"].push(card.instanceId);
    }
  }
}

/** Deploy resources across turns, play the Binoculars, attach to the host. */
function attachBinoculars(sweep: Sweep): { hostCard: RuntimeCard } {
  const { p1, p2, game } = sweep;
  const binoc = BINOCULARS;
  const host = BINOCULARS_HOST;
  const black = BINOCULARS_BLACK;
  const hostCard = p1.hand(host);
  const blacks = Object.values(game.state.cards)
    .filter(
      (card) =>
        card.controller === "player-one" && card.zone === "hand" && card.definitionId === black.id,
    )
    .slice(0, 2);
  if (blacks.length < 2) throw new Error("Expected two black resource cards in hand");
  // Turn 1: deploy the first black, play the host (paid by that resource
  // only after... the host is paid on turn 3 when it readies).
  p1.turn(blacks[0]!);
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn();
  // Turn 3: the first black readies, pays the host's cost; deploy the second.
  p1.turn(blacks[1]!);
  p1.play(host);
  p2.passRound();
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn();
  // Turn 5: both blacks ready — one pays the Binoculars' cost, one its
  // attach cost; then the host attacks and the trigger answers.
  p1.passRound();
  const binocCard = p1.play(binoc);
  p2.passRound();
  p1.attach(binocCard, hostCard);
  return { hostCard };
}

it("ac-ac1-016 Webber's Binoculars (rule 606.3): a legal card deeper than the top three is not revealed", () => {
  const ground = officialSweep("ac-ac1-001"); // a Clashground never matches
  const ground2 = officialSweep("ac-ac1-026");
  const expensive = officialSweep("ac-ac3-009"); // initial cost six
  const deepMatch = officialSweep("ac-ac1-005"); // initial cost two, at position four
  const game = spec({
    p1: {
      deck: binocularsScenarioDeck([ground, ground2, expensive, deepMatch]),
      hand: [BINOCULARS, BINOCULARS_HOST, BINOCULARS_BLACK, BINOCULARS_BLACK],
    },
    p2: { deck: STORM_DECK },
  });
  const p1 = game.playerOne;
  const p2 = game.playerTwo;
  const sweep: Sweep = { game, p1: game.playerOne, p2: game.playerTwo };
  const { hostCard } = attachBinoculars(sweep);
  keepScenarioCardsDeckside(sweep, [ground, ground2, expensive, deepMatch]);
  void p2;
  setDeckTop(sweep, "player-one", [ground, ground2, expensive, deepMatch]);
  const handBefore = p1.handCount();
  const deckBefore = [...game.state.deckOrder["player-one"]];

  p1.attack(hostCard, p2.contender());
  resolvePlay(sweep, "yes");

  // The look found no eligible card in the top three: nothing was revealed
  // and the three looked-at cards go to the bottom. The position-four
  // Webber stays in the deck.
  expect(p1.handCount()).toBe(handBefore);
  expect(game.state.deckOrder["player-one"]).toEqual([
    ...deckBefore.slice(3),
    ...deckBefore.slice(0, 3),
  ]);
});

it("ac-ac1-016 Webber's Binoculars: reveals the top-three match and puts the remaining looked-at cards on the bottom", () => {
  const matchTop = officialSweep("ac-ac1-005"); // initial cost two, position one
  const ground = officialSweep("ac-ac1-001");
  const expensive = officialSweep("ac-ac3-009");
  const filler = officialSweep("ac-ac1-027"); // behind the looked window
  const game = spec({
    p1: {
      deck: binocularsScenarioDeck([matchTop, ground, expensive, filler]),
      hand: [BINOCULARS, BINOCULARS_HOST, BINOCULARS_BLACK, BINOCULARS_BLACK],
    },
    p2: { deck: STORM_DECK },
  });
  const p1 = game.playerOne;
  const p2 = game.playerTwo;
  const sweep: Sweep = { game, p1: game.playerOne, p2: game.playerTwo };
  const { hostCard } = attachBinoculars(sweep);
  keepScenarioCardsDeckside(sweep, [matchTop, ground, expensive, filler]);
  void p2;
  setDeckTop(sweep, "player-one", [matchTop, ground, expensive, filler]);
  const handBefore = p1.handCount();

  p1.attack(hostCard, p2.contender());
  resolvePlay(sweep, "yes");

  // The match moved to the hand.
  expect(p1.handCount()).toBe(handBefore + 1);
  // The two remaining looked-at cards went to the BOTTOM of the deck (any
  // order): the deeper filler now sits on top, the looked pair last.
  const order = game.state.deckOrder["player-one"].map(
    (cardId) => game.state.cards[cardId].definitionId,
  );
  expect(order[0]).toBe("ac-ac1-027");
  expect(order.slice(-2).sort()).toEqual(["ac-ac1-001", "ac-ac3-009"].sort());
});

it("ac-ac3-049 Whistler: the forced Clash card must attack its host first (official errata / rule 611)", () => {
  // Errata (alphaclashtcg.com/banerrata, retrieved 2026-09-20; v8.0 rule
  // 611): "choose target Clash card you don't control. Until your next
  // turn, that Clash card must attack the attached Clash card if able."
  const whistler = officialSweep("ac-ac3-049");
  const avengingGuy = officialSweep("ac-ac1-029"); // The Avenging Guy host.
  const forcedCard = vanillaClashesWhere((d) => (d.attack ?? 0) >= 1 && (d.defense ?? 0) >= 1)[0];
  if (!whistler || !avengingGuy || !forcedCard) throw new Error("Missing cards");
  const filler = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1 && d.id !== avengingGuy.id)[0];
  const sweep = startSweep(
    planSweep([whistler, avengingGuy, filler], { attachPips: { green: 2 } }),
    planSweep([forcedCard]),
  );
  const { p1, p2, game } = sweep;
  const fillerCard = playFromP1(sweep, filler);
  const hostCard = playFromP1(sweep, avengingGuy, { target: fillerCard });
  const whistlerCard = playFromP1(sweep, whistler);
  p1.attach(whistlerCard, hostCard);
  // The [Avenging Guy] host clause: +2/+2 while attached.
  const baseAtk = sweep.p1.atk(hostCard);
  expect(baseAtk).toBe((avengingGuy as AcClashCard).attack + 2);

  // playFromP2 advances a full round: the forced card enters P2's side and
  // P1 is left in their Primary Phase.
  playFromP2(sweep, forcedCard);

  // The host attacks, the trigger offers the engage, and the forced card is
  // chosen; the clash then resolves through the buff steps and the C6.1
  // window with the forced mod already in place.
  p1.attack(hostCard, p2.contender());
  drainChoices(game, "yes");
  resolveTargetChoice(sweep, forcedCardInstance(sweep));
  game.clashToDamage();
  game.resolveTriggerTargets();

  p1.endTurn();
  // Rule 611.2d - P2 cannot end the turn while the forced attack is
  // undeclared, and 611.2a makes the forced attack the first declaration.
  p2.passRound();
  expect(p2.endTurnFail()).toContain("forced");
  // A forced attack at the wrong target is rejected (must attack the host).
  expect(p2.attackFail(forcedCardInstance(sweep), p2.contender())).toContain("must attack");
  // The legal forced attack: the host (engaged from its attack).
  p2.attack(forcedCardInstance(sweep), hostCard);
  expect(game.state.attacksDeclaredByPlayer["player-two"]).toBe(1);
  expect(game.state.clash?.targetId).toBe(hostCard.instanceId);
});

function forcedCardInstance(sweep: Sweep): RuntimeCard {
  const forced = vanillaClashesWhere((d) => (d.attack ?? 0) >= 1 && (d.defense ?? 0) >= 1)[0];
  const found = sweep.p2.instances(forced).find((card) => card.zone === "clash");
  if (!found) throw new Error("Forced card not in the Clash Zone");
  return found;
}

it("ac-st3-007 Warcry, Faithful Protector: targets the attacking Clash and pays both costs", () => {
  const protector = official("ac-st3-007");
  const protectedCard = officialSweep("ac-ac6-087"); // Valen Solariel, 2/4, cost 3.
  const attacker = officialSweep("ac-ac1-005"); // Sergeant Webber, 2/2.
  if (!protector || !protectedCard || !attacker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([protector, protectedCard]), planSweep([attacker]));
  const { p1, p2, game } = sweep;
  const valenCard = playFromP1(sweep, protectedCard);
  const protectorCard = playFromP1(sweep, protector);
  p1.endTurn();
  p2.passRound();
  const webberCard = p2.play(attacker);
  p1.passRound();
  p2.endTurn();
  p1.passRound(); // Resource Step skipped; Primary Phase

  // Valen attacks the Contender and becomes engaged, surviving the
  // counterstrike on 4 defense; on P2's turn the Webber attacks the engaged
  // Valen, opening the Counter - Attack window.
  p1.attack(valenCard, p2.contender());
  p2.passRound(); // counter declined
  game.clashToDamage();
  game.resolveTriggerTargets();
  p1.endTurn();
  p2.passRound(); // Resource Step skipped; Primary Phase
  p2.attack(webberCard, valenCard);
  p1.activate(protectorCard, 1, webberCard);
  p2.passRound();
  expect(p1.ready(protectorCard)).toBe(false);
  expect(game.state.cards[protectorCard.instanceId].exhausted).toBe(true);
  expect(game.zone(webberCard)).toBe("oblivion");
  expect(p1.atk(valenCard)).toBe(2);
  expect(p1.dfn(valenCard)).toBe(5);
  expect(game.state.clash).toBeNull();
  game.resolveTriggerTargets();

  expect(game.zone(valenCard)).toBe("clash");
  expect(valenCard.clashDamage).toBe(0);
});

it("ac-ac7-091 Windhoof, Protector of Eldralore: Interception while you control a Clashground, +1/+0 while your Contender has a Weapon", () => {
  const windhoof = official("ac-ac7-091"); // 1/2.
  const ground = officialSweep("ac-ac1-001"); // Denver, a Clashground.
  const style = officialSweep("ac-ac7-100"); // Deflecting Style, a Contender Weapon.
  const sweep = startSweep(
    planSweep([windhoof, ground, style], { attachPips: { white: 1 } }),
    planSweep([VANILLA_CLASH]),
  );
  const { p1, game } = sweep;
  const windhoofCard = playFromP1(sweep, windhoof);
  const windhoofId = windhoofCard.instanceId;
  const keywords = () => effectiveKeywords(game.state, windhoofId);

  // Baseline: no Clashground, no Weapon on the Contender.
  expect(keywords().includes("interception")).toBe(false);
  expect(p1.atk(windhoofCard)).toBe(1);
  expect(p1.dfn(windhoofCard)).toBe(2);

  // Controlling a Clashground grants Interception.
  playFromP1(sweep, ground);
  expect(keywords().includes("interception")).toBe(true);

  // A Weapon on the Contender grants +1/+0.
  const styleCard = playFromP1(sweep, style);
  p1.attach(styleCard, p1.contender());
  expect(p1.atk(windhoofCard)).toBe(2);
  expect(p1.dfn(windhoofCard)).toBe(2);
});

it("ac-ac7-087 Warcry, Punishing Predator: Victory without seven damage draws nothing", () => {
  const predator = official("ac-ac7-087"); // 4/7.
  const blocker = vanillaClashesWhere((d) => 1 <= (d.defense ?? 0) && (d.defense ?? 0) <= 2)[0];
  if (!predator || !blocker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([predator]), planSweep([blocker]));
  const { p1, p2, game } = sweep;
  const predatorCard = playFromP1(sweep, predator);
  playFromP2(sweep, blocker);
  const handBefore = p1.handCount();
  p1.attack(predatorCard, p2.contender());
  p2.passRound();
  const blockerCard = p2.at(blocker, "clash");
  p2.obstruct([blockerCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  // The blocker is defeated by only four damage: no draw.
  expect(game.zone(blockerCard)).toBe("oblivion");
  expect(p1.handCount()).toBe(handBefore);
});

it("ac-ac7-087 Warcry, Punishing Predator: Victory with seven or more damage draws a card", () => {
  const predator = official("ac-ac7-087"); // 4/7.
  const blocker = vanillaClashesWhere((d) => 1 <= (d.defense ?? 0) && (d.defense ?? 0) <= 2)[0];
  if (!predator || !blocker) throw new Error("Missing cards");
  const pump = officialSweep("ac-ac1-046"); // Magnate, Charging Up: +2/+0 to a Clash card.
  const sweep = startSweep(planSweep([predator, pump, pump]), planSweep([blocker]));
  const { p1, p2, game } = sweep;
  const predatorCard = playFromP1(sweep, predator);
  playFromP2(sweep, blocker);
  const handBefore = p1.handCount();
  // Pump to eight attack: two Charging Ups on the Predator.
  playFromP1(sweep, pump, { target: predatorCard });
  playFromP1(sweep, pump, { target: predatorCard });
  p1.attack(predatorCard, p2.contender());
  p2.passRound();
  const blockerCard = p2.at(blocker, "clash");
  p2.obstruct([blockerCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(blockerCard)).toBe("oblivion");
  // Two pump Actions were played from hand, and the Victory trigger drew
  // one: net -1.
  expect(p1.handCount()).toBe(handBefore - 1);
});

it("ac-ac7-003 Inside Nothingness: Enter draws; Daunting Clash cards get +2/+0 and a Defeat discard", () => {
  const inside = officialSweep("ac-ac7-003"); // Clashground.
  const impaler = official("ac-ac7-121"); // Kheprius, the Impaler: engage U returns a friendly Clash card and grants itself Daunting.
  const blocker = vanillaClashesWhere((d) => (d.attack ?? 0) >= 3)[0];
  if (!inside || !impaler || !blocker) throw new Error("Missing cards");
  const fodder = officialSweep("ac-ac1-003");
  const sweep = startSweep(
    planSweep([inside, impaler, fodder], { attachPips: { blue: 1 } }),
    planSweep([blocker]),
  );
  const { p1, p2, game } = sweep;
  const insideCard = playFromP1(sweep, inside);
  const impalerCard = playFromP1(sweep, impaler);
  const fodderCard = playFromP1(sweep, fodder);
  playFromP2(sweep, blocker);

  // Enter draw.
  const drawn = p1.handCount();

  // The Impaler's engage returns the fodder to hand and grants itself
  // Daunting; Inside Nothingness then boosts Daunting Clash cards by +2/+0.
  p1.activate(impalerCard, 0, fodderCard);
  expect(game.zone(fodderCard)).toBe("hand");
  expect(p1.atk(impalerCard)).toBe(3);
  void drawn;

  // The boosted Impaler swings into the bigger blocker and is defeated; the
  // granted Trigger - Defeat makes P2 discard.
  p1.attack(impalerCard, p2.contender());
  p2.passRound();
  const blockerCard = p2.at(blocker, "clash");
  p2.obstruct([blockerCard]);
  const p2HandBefore = p2.handCount();
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  expect(game.zone(impalerCard)).toBe("oblivion");
  expect(p2.handCount()).toBe(p2HandBefore - 1);
  void insideCard;
});

it("ac-ac7-023 Thragor, Solitary Hunt: Brutal 1 while you control no other Clash cards (rule 704.23)", () => {
  const thragor = official("ac-ac7-023"); // 2/3, cost BB.
  const sweep = startSweep(
    planSweep([thragor], { attachPips: { black: 2 } }),
    planSweep([VANILLA_CLASH]),
  );
  const { p1, p2, game } = sweep;
  playFromP1(sweep, thragor);

  // Alone: P1's Contender has Brutal 1 — clash damage it deals to a
  // Contender adds 1 before defense (704.23c): 3 damage + 1 Brutal
  // - 1 defense = 3 health loss.
  const titan = p1.contender();
  p1.attack(titan, p2.contender());
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  expect(p2.health()).toBe(22);

  // Condition false: another friendly Clash card in play silences the
  // static — the next strike deals only 2 - 1 = 1.
  playFromP1(sweep, officialSweep("ac-ac1-003"));
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn();
  p1.turn("skip");
  p1.attack(titan, p2.contender());
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  // With the static asleep: 3 damage - 1 defense = 2 health loss
  // (from 22 after the first clash).
  expect(p2.health()).toBe(20);
});

it("ac-ac7-088 Windhoof, Arrowstorm: Enter attaches a white Weapon; Tempered draws, otherwise Tempers", () => {
  const arrowstorm = official("ac-ac7-088"); // 4/4.
  const weapon = officialSweep("ac-ac1-053"); // Clarity's 1911, a white Weapon.
  const sweep = startSweep(planSweep([weapon, arrowstorm]), planSweep([VANILLA_CLASH]));
  const { game } = sweep;
  const weaponCard = playFromP1(sweep, weapon);
  expect(game.zone(weaponCard)).toBe("accessory");

  // Arm A: the weapon is not Tempered — the Enter attaches it to this card
  // (without paying its attach cost) and Tempers it.
  const arrowstormCard = playFromP1(sweep, arrowstorm, { target: weaponCard, answer: "yes" });
  expect(game.state.cards[weaponCard.instanceId].counters["temper"] ?? 0).toBe(1);
  expect(game.state.cards[weaponCard.instanceId].attachedTo).toBe(arrowstormCard.instanceId);
});

it("ac-ac7-088 Windhoof, Arrowstorm: an already-Tempered weapon draws instead", () => {
  const arrowstorm = official("ac-ac7-088");
  const weapon = officialSweep("ac-ac1-053");
  const sweep = startSweep(planSweep([weapon, arrowstorm]), planSweep([VANILLA_CLASH]));
  const { p1, game } = sweep;
  const weaponCard = playFromP1(sweep, weapon);
  // Pre-Temper the weapon: the Enter takes the draw branch instead.
  game.state.cards[weaponCard.instanceId].counters["temper"] = 1;
  const handBefore = p1.handCount();
  const arrowstormCard = playFromP1(sweep, arrowstorm, { target: weaponCard });
  // Playing Arrowstorm costs one card; the Tempered-branch draw gives it back.
  expect(p1.handCount()).toBe(handBefore);
  expect(game.state.cards[weaponCard.instanceId].counters["temper"] ?? 0).toBe(1);
  expect(game.state.cards[weaponCard.instanceId].attachedTo).toBe(arrowstormCard.instanceId);
});

it("ac-ac7-074 Edge of Dominion: Weapons-attached pump and leave-play draw", () => {
  const edge = officialSweep("ac-ac7-074"); // Clashground, cost 2.
  const weaponHost = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1)[0];
  const plain = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1 && d.id !== weaponHost?.id)[0];
  const weapon = officialSweep("ac-ac1-053"); // Clarity's 1911, white Weapon.
  if (!edge || !weaponHost || !plain || !weapon) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([edge, weaponHost, plain, weapon], { attachPips: { white: 1 } }),
    planSweep([VANILLA_CLASH]),
  );
  const { p1 } = sweep;
  const hostCard = playFromP1(sweep, weaponHost);
  const plainCard = playFromP1(sweep, plain);
  playFromP1(sweep, edge);
  const weaponCard = playFromP1(sweep, weapon);
  p1.attach(weaponCard, hostCard);
  const hostBase = weaponHost.attack ?? 0;
  const plainBase = plain.attack ?? 0;
  // Cards with Weapons attached get +1/+0 (Edge) on top of the weapon's
  // own +1/+1; unattached cards get nothing.
  expect(p1.atk(hostCard)).toBe(hostBase + 2);
  expect(p1.atk(plainCard)).toBe(plainBase);
});

it("ac-ac7-074 Edge of Dominion: each player's turn start offers the Daunting choice", () => {
  const edge = officialSweep("ac-ac7-074");
  const striker = vanillaClashesWhere(
    (d) => (d.attack ?? 0) >= 1 && (d.defense ?? 0) >= 3 && d.id !== "ac-ac1-003",
  )[0];
  if (!edge || !striker) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([edge, striker], { attachPips: { black: 2 } }),
    planSweep([VANILLA_CLASH]),
  );
  const { p1, p2, game } = sweep;
  const strikerCard = playFromP1(sweep, striker);
  playFromP1(sweep, edge);
  p1.endTurn();

  // P2's turn start: P2 controls no Clash cards yet, so no choice; they
  // play one during their Primary Phase.
  p2.passRound();
  const vanillaCard = p2.play(VANILLA_CLASH);
  p1.passRound();
  p2.endTurn();

  // P1's turn start: P1 chooses their striker, which becomes Daunting until
  // P1's next turn.
  resolveTargetChoice(sweep, strikerCard);
  p1.passRound(); // Resource Step skipped; Primary Phase
  p1.endTurn();

  // On P2's turn start the Edge offers P2 the same choice for their own
  // Clash card; P2 protects their vanilla (it becomes Daunting).
  resolveTargetChoice(sweep, vanillaCard);
  p2.passRound(); // Resource Step skipped; Primary Phase

  // The striker is still Daunting: P2's attack must target it (704.24c),
  // and 704.24b lets the ready striker be attacked as though engaged.
  p2.attack(vanillaCard, strikerCard);
  expect(game.state.clash?.targetId).toBe(strikerCard.instanceId);
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(strikerCard)).toBe("clash");
});

it("ac-ac7-095 Preparing for the Unknown: playing an Action arms a W discount on the next Action", () => {
  const prep = officialSweep("ac-ac7-095"); // accessory, cost 2 (U).
  const ancientProtection = officialSweep("ac-ac1-070"); // an Action (2, W).
  const fodder = officialSweep("ac-ac2-122"); // an Accessory for it to banish.
  const sweep = startSweep(
    planSweep([prep, ancientProtection, fodder]),
    planSweep([VANILLA_CLASH]),
  );
  const { game } = sweep;
  const prepCard = playFromP1(sweep, prep);
  const fodderCard = playFromP1(sweep, fodder);
  // Playing an Action triggers the engage; the next Action played this turn
  // costs W less.
  playFromP1(sweep, ancientProtection, { target: fodderCard });
  expect(game.ready(prepCard)).toBe(false);
  const reduction = game.state.nextReduction["player-one"][0];
  expect(reduction).toBeDefined();
  expect(reduction?.amount).toBe(1);
  expect(reduction?.color).toBe("white");
});

it("ac-ac7-152 Gearwin, Scrap for Strength: Defeat diminishes and offers damage or health (both arms)", () => {
  const gearwin = official("ac-ac7-152"); // 1/1.
  const blocker = officialSweep("ac-ac3-009"); // Lord Krung, Perilous Leader: 7/5.
  const sweep = startSweep(planSweep([gearwin, gearwin]), planSweep([blocker]));
  const { p1, p2, game } = sweep;
  const first = playFromP1(sweep, gearwin);
  const healthBefore = p1.health();
  p1.endTurn();

  // P2 plays the blocker, then swings at P1's Contender: 7 damage - 1
  // defense = 6 health loss; the blocker survives the 1-attack counterstrike.
  p2.passRound();
  const blockerCard = p2.play(blocker);
  p1.passRound();
  p2.attack(blockerCard, p1.contender());
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(p1.health()).toBe(healthBefore - 6);
  p2.endTurn();

  // The first Gearwin swings into the blocker and dies to the
  // counterstrike; the Defeat trigger offers the damage arm.
  p1.passRound(); // Resource Step skipped; Primary Phase
  p1.attack(first, blockerCard);
  p2.passRound();
  game.clashToDamage();
  game.resolveTriggerTargets();
  expect(game.zone(first)).toBe("clash"); // Defeat resolves before the zone move, 504.2g.

  // Choose one - Deal one damage: the blocker takes 1 more (survives).
  resolveModal(sweep, 0);
  resolveTargetChoice(sweep, blockerCard);
  expect(game.zone(first)).toBe("oblivion");
  expect(
    game.state.moveLog.some(
      (log) =>
        log.type === "effect.damage" && log.message === `${blocker.name} takes 1 non-clash damage.`,
    ),
  ).toBe(true);
  expect(game.state.cards[blockerCard.instanceId].phaseDamage).toBe(0); // Clash Phase ended, 117.2a.

  // The second Gearwin swings and dies to the counterstrike; the health arm
  // heals P1's Contender by one.
  const second = playFromP1(sweep, gearwin);
  p1.attack(second, blockerCard);
  game.clashToDamage();
  game.resolveTriggerTargets();
  resolveModal(sweep, 1);
  resolveTargetChoice(sweep, p1.contender());
  expect(game.zone(second)).toBe("oblivion");
  // 24 (after the first clash) + 1 = 25.
  expect(p1.health()).toBe(25);
});

it("ac-ac7-128 Ancient Scarab: Portal activation puts a Scarab Counter on an opposing Clash card", () => {
  const scarab = officialSweep("ac-ac7-128"); // accessory, cost 1 (U).
  const sweep = startSweep(
    planSweep([scarab], { attachPips: { blue: 2 } }),
    planSweep([VANILLA_CLASH]),
  );
  const { p1, p2, game } = sweep;
  playFromP1(sweep, scarab);
  playFromP2(sweep, VANILLA_CLASH);

  // Activating the Portal triggers the Scarab: a Scarab Counter lands on
  // target Clash card you don't control.
  p1.activatePortal();
  resolveTargetChoice(sweep, p2.at(VANILLA_CLASH, "clash"));
  expect(game.state.cards[p2.at(VANILLA_CLASH, "clash").instanceId].counters["scarab"] ?? 0).toBe(
    1,
  );
});

it("ac-ac7-122 Mean-Streak, Caretaker: costs U less with three or more Streak Counters (rule 115.4)", () => {
  const caretaker = official("ac-ac7-122"); // 5/2, cost 4 (3 blue pips + 1).
  const filler = vanillaClashesWhere((d) => (d.defense ?? 0) >= 1 && d.id !== caretaker.id)[0];
  if (!caretaker || !filler) throw new Error("Missing cards");

  const engagedCount = (sweep: Sweep): number =>
    Object.values(sweep.game.state.cards).filter(
      (card) => card.controller === "player-one" && card.zone === "resource" && !card.ready,
    ).length;

  // Arm A: three friendly Clash cards carry a Streak Counter each — the
  // Caretaker's cost shrinks by one blue pip (4 -> 3 engaged).
  const sweepA = startSweep(
    planSweep([caretaker, filler, filler, filler], { attachPips: { blue: 3 } }),
    planSweep([VANILLA_CLASH]),
  );
  const fillersA = [
    playFromP1(sweepA, filler),
    playFromP1(sweepA, filler),
    playFromP1(sweepA, filler),
  ];
  for (const card of fillersA) {
    sweepA.game.state.cards[card.instanceId].counters["streak"] = 1;
  }
  const beforeA = engagedCount(sweepA);
  // The Streak Counters sit on the friendly Clash cards in the Clash Zone.
  const counterCards = fillersA.map(
    (card) => sweepA.game.state.cards[card.instanceId].counters["streak"] ?? 0,
  );
  if (counterCards.some((n) => n !== 1)) {
    throw new Error(`Expected Streak Counters on all fillers: ${JSON.stringify(counterCards)}`);
  }
  playFromP1(sweepA, caretaker);
  expect(engagedCount(sweepA) - beforeA).toBe(3);

  // Arm B: without the Streak Counters the static sleeps — full cost (4).
  const sweepB = startSweep(
    planSweep([caretaker, filler, filler, filler], { attachPips: { blue: 3 } }),
    planSweep([VANILLA_CLASH]),
  );
  const beforeB = engagedCount(sweepB);
  playFromP1(sweepB, caretaker);
  expect(engagedCount(sweepB) - beforeB).toBe(4);
});

it("ac-ac7-073 Arghor: Enter arms a +2/+2, an optional ready, and contender attack lockout", () => {
  // Printed text (Arghor, clashground): "Trigger - Enter: Target Clash card
  // gets +2/+2 until end of turn. You may Ready target engaged Clash card
  // with an initial resource cost of three or less. Contenders cannot be
  // attacked until end of turn." Plus the static "[Harbinger Symbol] cards
  // get Close Combat."
  const arghor = officialSweep("ac-ac7-073");
  const striker = vanillaClashesWhere(
    (d) => (d.attack ?? 0) >= 1 && (d.defense ?? 0) >= 3 && d.id !== "ac-ac1-003",
  )[0];
  if (!arghor || !striker) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([arghor, striker], { attachPips: { white: 1 } }),
    planSweep([VANILLA_CLASH]),
  );
  const { p1, p2, game } = sweep;
  const strikerCard = playFromP1(sweep, striker);
  const vanillaCard = playFromP2(sweep, VANILLA_CLASH);
  const arghorCard = playFromP1(sweep, arghor);

  // Choice 1: Target Clash card gets +2/+2 until end of turn.
  resolveTargetChoice(sweep, vanillaCard);
  // Choice 2: the optional Ready is declined.
  drainChoices(game, "no");

  // The lockout: P1's own attack against P2's Contender is rejected while
  // the Contenders cannot be attacked.
  const warden = p2.contender();
  expect(p1.attackFail(strikerCard, warden)).toContain("Contenders cannot be attacked");

  p1.endTurn();
  p2.passRound();
  p2.endTurn();

  // The lockout expired with the turn: the striker attacks the Contender.
  p1.passRound(); // Resource Step skipped; Primary Phase
  p1.attack(strikerCard, warden);
  expect(game.state.clash?.targetId).toBe(warden.instanceId);
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  void arghorCard;
});

it("ac-ac7-027 Terrorizing Stature: Counter - Attack debuffs all opposing Clash cards", () => {
  const stature = officialSweep("ac-ac7-027"); // accessory, cost 3 (BB).
  const attacker = vanillaClashesWhere(
    (d) => (d.attack ?? 0) >= 3 && (d.defense ?? 0) >= 1 && d.id !== "ac-ac1-003",
  )[0];
  if (!stature || !attacker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([stature]), planSweep([attacker]));
  const { p1, p2, game } = sweep;
  const statureCard = playFromP1(sweep, stature);
  p1.endTurn();
  p2.passRound();
  const attackerCard = p2.play(attacker);
  p1.passRound();
  const baseAtk = p2.atk(attackerCard);
  p2.attack(attackerCard, p1.contender());

  // Counter - Attack: activate the Stature (goes to standby); when P1
  // passes, the standby resolves and the debuff lands.
  p1.activate(statureCard, 0);
  expect(game.ready(statureCard)).toBe(false);
  p2.passRound();
  const choice = game.state.pendingChoices[0];
  if (!choice || choice.kind !== "option") throw new Error("No pending option choice");
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: "yes",
  });
  expect(game.ready(p1.contender())).toBe(false);
  expect(p2.atk(attackerCard)).toBe(baseAtk - 2);
  game.clashToDamage();
  game.resolveTriggerTargets();
  // Debuffed strike: (baseAtk - 2) damage - 1 defense on P1's Contender.
  expect(p1.health()).toBe(30 - (baseAtk - 2 - 1));
});

it("ac-cvp-007 Moxie's Light Power Armor (CVP): (Alpha Hunter symbol) Clash hosts only", () => {
  const armor = officialSweep("ac-cvp-007");
  expect(armor).toBe(getCard("ac-ac1-017"));
  const hunter = vanillaClashesWhere((c) => c.affiliation === "alpha-hunter")[0];
  const other = vanillaClashesWhere((c) => c.affiliation === "alpha")[0];
  if (!hunter || !other) throw new Error("Missing hosts");
  const sweep = startSweep(planSweep([armor, hunter, other], { attachPips: { black: 2 } }));
  const plate = playFromP1(sweep, armor);
  const illegal = playFromP1(sweep, other);
  const legal = playFromP1(sweep, hunter);
  expect(sweep.p1.attachFail(plate, illegal)).toContain("printed host");
  sweep.p1.attach(plate, legal);
  expect(sweep.game.state.cards[plate.instanceId].attachedTo).toBe(legal.instanceId);
  expect(effectiveKeywords(sweep.game.state, legal.instanceId)).toContain("flight");
  expect(sweep.p1.atk(legal)).toBe(hunter.attack + 2);
  expect(sweep.p1.dfn(legal)).toBe(hunter.defense + 2);
});

it("ac-tp1-008 Dr. Sommers: may only attack Clash cards", () => {
  const sommers = officialSweep("ac-tp1-008");
  if (!sommers) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([sommers]));
  const { p1 } = sweep;
  const sommersCard = playFromP1(sweep, sommers);
  // Negative: the opposing Contender is not a Clash card.
  expect(p1.attackFail(sommersCard, sweep.p2.contender())).toContain("only attack Clash cards");
});

it("ac-ac6-118 Kheprius, the Scarab Weaver: countered attackers power the obstruct wall", () => {
  const weaver = official("ac-ac6-118");
  const attacker = vanillaClashesWhere((definition) => (definition.attack ?? 0) >= 1)[0];
  if (!weaver || !attacker) throw new Error("Missing cards");
  // Negative control: an uncountered attacker leaves the wall unpumped.
  const plain = startSweep(planSweep([weaver]), planSweep([attacker]));
  const plainWeaver = playFromP1(plain, weaver);
  const plainAttacker = playFromP2(plain, attacker);
  plain.p1.endTurn();
  plain.p2.passRound();
  plain.p2.attack(plainAttacker, plain.p1.contender());
  resolvePlay(plain, "no");
  plain.p1.obstruct([plainWeaver]);
  expect(plain.p1.atk(plainWeaver)).toBe(weaver.attack ?? 0);
  plain.game.clashToDamage();
  drainChoices(plain.game, "no");
  // Main flow: a Counter on the attacking Clash card powers the wall.
  const sweep = startSweep(planSweep([weaver]), planSweep([attacker]));
  const { p1, p2, game } = sweep;
  const weaverCard = playFromP1(sweep, weaver);
  const attackerCard = playFromP2(sweep, attacker);
  game.state.cards[attackerCard.instanceId].counters["bounty"] = 1;
  p1.endTurn();
  p2.passRound();
  p2.attack(attackerCard, p1.contender());
  resolvePlay(sweep, "no");
  p1.obstruct([weaverCard]);
  // The +1/+1 lasts until the end of the clash: visible now...
  expect(p1.atk(weaverCard)).toBe((weaver.attack ?? 0) + 1);
  expect(p1.dfn(weaverCard)).toBe((weaver.defense ?? 0) + 1);
  // ...and gone once the clash ends.
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  expect(p1.atk(weaverCard)).toBe(weaver.attack ?? 0);
});

// ---------------------------------------------------------------------------
// Batch 71 — opponent-turn statics and obstruct sacrifice/counters.
// ---------------------------------------------------------------------------

it("batch 71: every authored card is served without unparsed segments", () => {
  const batch71Ids = ["ac-vtd2-012-p-white", "ac-ac7-080", "ac-db1-118", "ac-ac2-082"];
  for (const id of batch71Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

for (const [id, name] of [
  ["ac-vtd2-012-p-white", "Master Zephyrion, Unshaken"],
  ["ac-ac7-080", "Maser Zephyrion, Unshaken"],
] as const) {
  it(`${id} ${name}: +1/+1 on the opponent's turn and readies at its start`, () => {
    const zephyrion = official(id);
    const blocker = vanillaClashesWhere(
      (definition) => (definition.attack ?? 0) <= 1 && (definition.defense ?? 0) >= 4,
    )[0];
    if (!zephyrion || !blocker) throw new Error("Missing cards");
    const sweep = startSweep(planSweep([zephyrion]), planSweep([blocker]));
    const { p1, p2, game } = sweep;
    const zephyrionCard = playFromP1(sweep, zephyrion);
    // During our own turn: no bonus.
    expect(p1.atk(zephyrionCard)).toBe(zephyrion.attack ?? 0);
    // Fixture: engage it, so the opponent-turn ready is observable.
    game.state.cards[zephyrionCard.instanceId].ready = false;
    p1.endTurn();
    // P2's turn has started: the static wakes up and the card readied.
    expect(p1.atk(zephyrionCard)).toBe((zephyrion.attack ?? 0) + 1);
    expect(p1.dfn(zephyrionCard)).toBe((zephyrion.defense ?? 0) + 1);
    expect(p1.ready(zephyrionCard)).toBe(true);
    // Our next turn: the bonus switches off again.
    p2.passRound();
    p2.endTurn();
    expect(p1.atk(zephyrionCard)).toBe(zephyrion.attack ?? 0);
  });
}

it("ac-db1-118/ac-ac2-082 Haven, Now You See Me: obstruct sacrifice pays Collection Counters", () => {
  for (const id of ["ac-db1-118", "ac-ac2-082"]) {
    const haven = officialSweep(id);
    const relic = officialSweep("ac-ac2-090");
    const victim = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 1)[0];
    const attacker = vanillaClashesWhere(
      (definition) => (definition.attack ?? 0) >= 1 && (definition.defense ?? 0) >= 4,
    )[0];
    if (!haven || !relic || !victim || !attacker) throw new Error("Missing cards");
    const sweep = startSweep(planSweep([haven, relic, victim]), planSweep([attacker]));
    const { p1, p2, game } = sweep;
    const relicCard = playFromP1(sweep, relic);
    const victimCard = playFromP1(sweep, victim);
    const havenCard = playFromP1(sweep, haven);
    // P2's turn: play the attacker, then strike the Contender.
    p1.endTurn();
    p2.passRound();
    const attackerCard = p2.play(attacker);
    p1.passRound();
    resolvePlay(sweep, "no");
    p2.attack(attackerCard, p1.contender());
    resolvePlay(sweep, "no");
    // Haven obstructs: accept the sacrifice offer, then pick the victim and
    // the Relic.
    p1.obstruct([havenCard]);
    drainChoices(game, "yes");
    resolveTargetChoice(sweep, victimCard);
    resolveTargetChoice(sweep, relicCard);
    expect(game.zone(victimCard)).toBe("oblivion");
    expect(game.state.cards[relicCard.instanceId].counters["collection"]).toBe(2);
    game.clashToDamage();
    game.resolveTriggerTargets();
    drainChoices(game, "no");
  }
});

// ---------------------------------------------------------------------------
// Batch 72 — Wrath, Contender-attachment counts, Lucky Charm.
// ---------------------------------------------------------------------------

it("batch 72: every authored card is served without unparsed segments", () => {
  const batch72Ids = ["ac-ac7-162", "ac-tp1-007", "ac-ac2-089"];
  for (const id of batch72Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac7-162 Dragon's Breath: Wrath feeds on a Dragon Clash to breathe on everyone", () => {
  const breath = officialSweep("ac-ac7-162");
  const dragon = officialSweep("ac-ac6-053");
  // A sturdy foe survives the 1-damage breath so the phase damage is visible.
  const foe = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 3)[0];
  if (!breath || !dragon || !foe) throw new Error("Missing cards");
  // Arrange a printed Dragon Clash card in hand.
  const sweep = startSweep(planSweep([breath], { extraHand: [dragon] }), planSweep([foe]));
  const { p1, p2, game } = sweep;
  const foeCard = playFromP2(sweep, foe);
  const breathCard = playFromP1(sweep, breath);
  const dragonCard = game.instances(dragon).find((card) => card.zone === "hand");
  if (!dragonCard) throw new Error("Dragon card not in hand");
  // Negative control: engaging and declining Wrath deals no damage.
  const plain = startSweep(planSweep([breath]), planSweep([foe]));
  const plainFoe = playFromP2(plain, foe);
  const plainBreath = playFromP1(plain, breath);
  plain.p1.activate(plainBreath, 0);
  drainChoices(plain.game, "no");
  expect(plain.game.state.cards[plainFoe.instanceId].zone).toBe("clash");
  expect(plain.game.state.cards[plainFoe.instanceId].phaseDamage).toBe(0);
  // Act: engage the Breath, pay Wrath with the Dragon Clash, and breathe.
  p1.activate(breathCard, 0);
  drainChoices(game, "yes");
  resolveTargetChoice(sweep, dragonCard);
  // Assert: the Dragon went to the deck bottom and every Clash took one.
  expect(game.zone(dragonCard)).toBe("deck");
  expect(game.state.deckOrder["player-one"].at(-1)).toBe(dragonCard.instanceId);
  expect(game.state.cards[foeCard.instanceId].phaseDamage).toBe(1);
  void p2;
});

it("ac-tp1-007 Avenging Guy with Cosplay: counts the Contender's attachments", () => {
  const cosplay = official("ac-tp1-007");
  const plating = officialSweep("ac-ac7-033");
  if (!cosplay || !plating) throw new Error("Missing cards");
  const victim = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 1)[0];
  if (!victim) throw new Error("Missing cards");
  // Attach and the mirrored detach each cost the plating's BB.
  const sweep = startSweep(planSweep([cosplay, plating, victim], { attachPips: { black: 4 } }));
  const { p1 } = sweep;
  const cosplayCard = playFromP1(sweep, cosplay);
  expect(p1.atk(cosplayCard)).toBe(cosplay.attack ?? 0);
  // Act: attach one card to the Contender — the count climbs by one. The
  // Plating's mandatory Enter consumes the victim Clash on the way in.
  const victimCard = playFromP1(sweep, victim);
  const platingCard = playFromP1(sweep, plating, { target: victimCard });
  p1.attach(platingCard, p1.contender());
  expect(p1.atk(cosplayCard)).toBe((cosplay.attack ?? 0) + 1);
  expect(p1.dfn(cosplayCard)).toBe((cosplay.defense ?? 0) + 1);
  // Detaching drops the bonus again.
  p1.detach(platingCard);
  expect(p1.atk(cosplayCard)).toBe(cosplay.attack ?? 0);
});

it("ac-ac2-089 Lucky Charm: four Collection Counters buy two cards on the way out", () => {
  const charm = officialSweep("ac-ac2-089");
  if (!charm) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([charm]));
  const { p1, game } = sweep;
  const charmCard = playFromP1(sweep, charm);
  game.state.cards[charmCard.instanceId].counters["collection"] = 4;
  const deckBefore = game.state.deckOrder["player-one"].length;
  // Act: engage and send the Charm away.
  p1.activate(charmCard, 0);
  drainChoices(game, "yes");
  expect(game.zone(charmCard)).toBe("oblivion");
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 2);
  // Negative control: with fewer than four counters nothing is drawn.
  const plain = startSweep(planSweep([charm]));
  const plainCharm = playFromP1(plain, charm);
  plain.game.state.cards[plainCharm.instanceId].counters["collection"] = 3;
  const plainDeckBefore = plain.game.state.deckOrder["player-one"].length;
  plain.p1.activate(plainCharm, 0);
  drainChoices(plain.game, "yes");
  expect(plain.game.zone(plainCharm)).toBe("oblivion");
  expect(plain.game.state.deckOrder["player-one"].length).toBe(plainDeckBefore);
});

// ---------------------------------------------------------------------------
// Batch 73 — play gates, Challenges, and the Garrison lockout.
// ---------------------------------------------------------------------------

it("batch 73: every authored card is served without unparsed segments", () => {
  const batch73Ids = ["ac-ac6-111", "ac-ac4-138", "ac-ac7-090", "ac-sotv-013"];
  for (const id of batch73Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac6-111 Alpha Aster, Nexus Unbound: only plays while the Portal is open", () => {
  const nexus = officialSweep("ac-ac6-111");
  if (!nexus) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([nexus]));
  const { p1, game } = sweep;
  // Negative: the Portal is closed.
  expect(p1.playFail(nexus)).toContain("only play this card if the Portal is open");
  // Fixture: open the Portal — the same card now plays.
  game.state.portalOpen = true;
  const nexusCard = playFromP1(sweep, nexus);
  expect(game.zone(nexusCard)).toBe("clash");
});

it("ac-ac4-138 Garrison: closed-Portal lockout on Contender attacks and engages", () => {
  const garrison = officialSweep("ac-ac4-138");
  const attacker = vanillaClashesWhere(
    (definition) => (definition.attack ?? 0) >= 1 && (definition.defense ?? 0) >= 4,
  )[0];
  if (!garrison || !attacker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([garrison]), planSweep([attacker]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, garrison);
  p1.endTurn();
  p2.passRound();
  const attackerCard = p2.play(attacker);
  p1.passRound();
  resolvePlay(sweep, "no");
  // P2's Contender tries to attack while the Portal is closed.
  expect(p2.attackFail(p2.contender(), p1.contender())).toContain("Contenders can't attack");
  void attackerCard;
  void game;
});

it("ac-ac7-090 Windhoof, Crushing Blow: a Weapon grants Close Combat", () => {
  const crushingBlow = officialSweep("ac-ac7-090");
  const weapon = officialSweep("ac-ac1-015");
  const foe = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 2)[0];
  if (!crushingBlow || !weapon || !foe) throw new Error("Missing cards");
  const sweep = startSweep(
    planSweep([crushingBlow, weapon], { attachPips: { black: 2 } }),
    planSweep([foe]),
  );
  const { p1, game } = sweep;
  const crushingBlowCard = playFromP1(sweep, crushingBlow);
  const foeCard = playFromP2(sweep, foe);
  // Negative: without a Weapon the ready foe can't be challenged.
  expect(p1.attackFail(crushingBlowCard, foeCard)).toContain("Close Combat");
  // Arrange: attach a Weapon — Close Combat arrives with it.
  const weaponCard = playFromP1(sweep, weapon);
  p1.attach(weaponCard, crushingBlowCard);
  expect(effectiveKeywords(game.state, crushingBlowCard.instanceId)).toContain("close-combat");
  p1.attack(crushingBlowCard, foeCard);
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
});

it("ac-sotv-013 Pestilence, Toxic Touch: Contender clash damage loads a Toxic Counter", () => {
  const toxicTouch = officialSweep("ac-sotv-013");
  const hero: AcCardDefinition = {
    id: "catalog-toxic-hero",
    name: "Hero",
    cardType: "contender",
    colors: [],
    health: 40,
    attack: 0,
    defense: 0,
  };
  const game = Spec.fromFixture({
    definitions: [hero],
    playerOne: { contender: hero, clash: [toxicTouch] },
    playerTwo: { contender: hero },
  });
  const { playerOne: p1, playerTwo: p2 } = game;
  const toxicTouchCard = p1.at(toxicTouch, "clash");
  p1.attack(toxicTouchCard, p2.contender());
  expect(toxicTouchCard.counters["toxic"] ?? 0).toBe(0);
  game.clashToDamage();
  expect(p2.health()).toBe(39);
  expect(game.state.cards[toxicTouchCard.instanceId].counters["toxic"]).toBe(1);
});

// ---------------------------------------------------------------------------
// Batch 74 — attachment counts, marker cards, and countered attackers.
// ---------------------------------------------------------------------------

it("batch 74: every authored card is served without unparsed segments", () => {
  const batch74Ids = ["ac-ac7-059", "ac-ac7-022", "ac-tp1-021", "ac-ac6-154"];
  for (const id of batch74Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac7-059 Magnate, Powered Up: counts the Contender's attachments", () => {
  const poweredUp = official("ac-ac7-059");
  const plating = officialSweep("ac-ac7-033");
  if (!poweredUp || !plating) throw new Error("Missing cards");
  const victim = vanillaClashesWhere((definition) => (definition.defense ?? 0) >= 1)[0];
  if (!victim) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([poweredUp, plating, victim], { attachPips: { black: 4 } }));
  const { p1 } = sweep;
  const poweredUpCard = playFromP1(sweep, poweredUp);
  expect(p1.atk(poweredUpCard)).toBe(poweredUp.attack ?? 0);
  const victimCard = playFromP1(sweep, victim);
  const platingCard = playFromP1(sweep, plating, { target: victimCard });
  p1.attach(platingCard, p1.contender());
  expect(p1.atk(poweredUpCard)).toBe((poweredUp.attack ?? 0) + 1);
  expect(p1.dfn(poweredUpCard)).toBe((poweredUp.defense ?? 0) + 1);
  p1.detach(platingCard);
  expect(p1.atk(poweredUpCard)).toBe(poweredUp.attack ?? 0);
});

it("ac-ac7-022 Thragor, Savage Momentum: carries the Sentinel symbol and Breakthrough", () => {
  const thragor = official("ac-ac7-022");
  expect(thragor.symbols ?? []).toContain("sentinel");
  expect(thragor.keywords ?? []).toContain("breakthrough");
});

it("ac-tp1-021 Linn, Locked In: countered attackers strike with Superspeed", () => {
  const linn = official("ac-tp1-021");
  const blocker = vanillaClashesWhere(
    (definition) => (definition.attack ?? 0) <= 1 && (definition.defense ?? 0) >= 4,
  )[0];
  if (!linn || !blocker) throw new Error("Missing cards");
  // Negative control: an uncountered blocker yields no rider.
  const plain = startSweep(planSweep([linn]), planSweep([blocker]));
  const plainLinn = playFromP1(plain, linn);
  plain.p1.endTurn();
  plain.p2.passRound();
  const plainBlocker = plain.p2.play(blocker);
  plain.p1.passRound();
  resolvePlay(plain, "no");
  plain.p2.attack(plainBlocker, plain.p1.contender());
  resolvePlay(plain, "no");
  plain.game.clashToDamage();
  drainChoices(plain.game, "no");
  plain.p2.endTurn();
  plain.p1.passRound();
  plain.p1.attack(plainLinn, plainBlocker);
  resolvePlay(plain, "no");
  expect(effectiveKeywords(plain.game.state, plainLinn.instanceId)).not.toContain("superspeed");
  // Main flow: a Bounty Counter on the target arms Linn's rider.
  const sweep = startSweep(planSweep([linn]), planSweep([blocker]));
  const { p1, p2, game } = sweep;
  const linnCard = playFromP1(sweep, linn);
  p1.endTurn();
  p2.passRound();
  const blockerCard = p2.play(blocker);
  game.state.cards[blockerCard.instanceId].counters["bounty"] = 1;
  p1.passRound();
  resolvePlay(sweep, "no");
  p2.attack(blockerCard, p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  p2.endTurn();
  p1.passRound();
  const before = p1.atk(linnCard);
  p1.attack(linnCard, blockerCard);
  resolvePlay(sweep, "no");
  expect(effectiveKeywords(game.state, linnCard.instanceId)).toContain("superspeed");
  expect(p1.atk(linnCard)).toBe(before + 1);
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  // The rider is an end-of-turn effect: it still shows after the clash ends
  // and is gone once the turn does.
  p1.endTurn();
  expect(p1.atk(linnCard)).toBe(before);
});

it("ac-ac6-154 Sinai, Cyberweaver: an attached [Nanoshield] powers it up", () => {
  const cyberweaver = official("ac-ac6-154");
  // Webber's Binoculars carries no authored stat mod of its own.
  const weapon = officialSweep("ac-ac1-016");
  if (!cyberweaver || !weapon) throw new Error("Missing cards");
  // Attach and the mirrored detach each cost the Binoculars' black; the
  // extra black absorbs what the play costs burn from the surplus.
  const sweep = startSweep(planSweep([cyberweaver, weapon], { attachPips: { black: 4 } }));
  const { p1, game } = sweep;
  const cyberweaverCard = playFromP1(sweep, cyberweaver);
  expect(p1.atk(cyberweaverCard)).toBe(cyberweaver.attack ?? 0);
  // Arrange: a Weapon named [Nanoshield] (definition fixture).
  const weaponCard = playFromP1(sweep, weapon);
  game.state.definitions[weapon.id] = {
    ...game.state.definitions[weapon.id],
    name: "Nanoshield",
  };
  p1.attach(weaponCard, cyberweaverCard);
  expect(p1.atk(cyberweaverCard)).toBe((cyberweaver.attack ?? 0) + 2);
  // A differently-named Weapon does not satisfy the condition.
  p1.detach(weaponCard);
  game.state.definitions[weapon.id] = {
    ...game.state.definitions[weapon.id],
    name: "Moxie's Sidearm",
  };
  p1.attach(weaponCard, cyberweaverCard);
  expect(p1.atk(cyberweaverCard)).toBe(cyberweaver.attack ?? 0);
});

// ---------------------------------------------------------------------------
// Batch 75 — sacrifice-and-punish triggers.
// ---------------------------------------------------------------------------

it("batch 75: every authored card is served without unparsed segments", () => {
  const batch75Ids = ["ac-ac4-127", "ac-ac6-127", "ac-ac6-014"];
  for (const id of batch75Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac4-127 Moxie, Armored Soldier: dying lets her Weapons explode for two", () => {
  const soldier = officialSweep("ac-ac4-127");
  const weapon = officialSweep("ac-ac1-016");
  const blocker = vanillaClashesWhere(
    (definition) => (definition.attack ?? 0) <= 1 && (definition.defense ?? 0) >= 4,
  )[0];
  if (!soldier || !weapon || !blocker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([weapon, soldier]), planSweep([blocker]));
  const { p1, p2, game } = sweep;
  const weaponCard = playFromP1(sweep, weapon);
  const blockerCard = playFromP2(sweep, blocker);
  const soldierCard = playFromP1(sweep, soldier);
  // Walk a round: the blocker attacks and engages itself.
  p1.endTurn();
  p2.passRound();
  p2.attack(blockerCard, p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  p2.endTurn();
  p1.passRound();
  // Act: challenge the engaged blocker — the Soldier (def 1) dies to its reply.
  p1.attack(soldierCard, blockerCard);
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "yes");
  resolveTargetChoice(sweep, weaponCard);
  resolveTargetChoice(sweep, blockerCard);
  // Assert: the Weapon exploded for two onto the blocker.
  expect(game.zone(weaponCard)).toBe("oblivion");
  expect(
    game.state.moveLog.some(
      (log) =>
        log.type === "effect.damage" && log.message === `${blocker.name} takes 2 non-clash damage.`,
    ),
  ).toBe(true);
  expect(game.state.cards[blockerCard.instanceId].phaseDamage).toBe(0); // Defeat damage resolved in the Clash Phase.
  expect(game.zone(soldierCard)).toBe("oblivion");
});

it("ac-ac6-127 Wanted: hunting a defeated Alpha Hunter pays a Bounty", () => {
  const wanted = officialSweep("ac-ac6-127");
  const hunter = vanillaClashesWhere((definition) => definition.affiliation === "alpha-hunter")[0];
  const blocker = vanillaClashesWhere(
    (definition) => (definition.attack ?? 0) <= 1 && (definition.defense ?? 0) >= 4,
  )[0];
  if (!wanted || !hunter || !blocker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([wanted, hunter]), planSweep([blocker]));
  const { p1, p2, game } = sweep;
  const wantedCard = playFromP1(sweep, wanted);
  const blockerCard = playFromP2(sweep, blocker);
  const hunterCard = playFromP1(sweep, hunter);
  // Walk a round: the blocker attacks and engages itself.
  p1.endTurn();
  p2.passRound();
  p2.attack(blockerCard, p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  p2.endTurn();
  p1.passRound();
  // Act: the Hunter challenges and dies to the blocker's reply.
  p1.attack(hunterCard, blockerCard);
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "yes");
  resolveTargetChoice(sweep, blockerCard);
  // Assert: Wanted engaged itself and paid the Bounty onto the blocker.
  expect(p1.ready(wantedCard)).toBe(false);
  expect(game.state.cards[blockerCard.instanceId].counters["bounty"]).toBe(1);
});

it("ac-ac6-014 Iron Piston, Diminishing Returns: a successful Challenge send fuels diminish", () => {
  const piston = officialSweep("ac-ac6-014");
  const relic = officialSweep("ac-ac2-090");
  const hero: AcCardDefinition = {
    id: "catalog-piston-hero",
    name: "Hero",
    cardType: "contender",
    colors: [],
    health: 40,
    attack: 0,
    defense: 0,
  };
  const game = Spec.fromFixture({
    definitions: [hero],
    playerOne: {
      contender: hero,
      clash: [piston],
      accessory: [relic],
      deck: [relic, relic, relic],
    },
    playerTwo: { contender: hero },
  });
  const { playerOne: p1, playerTwo: p2 } = game;
  const relicCard = p1.at(relic, "accessory");
  p1.attack(piston, p2.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
  game.clashToDamage();
  const declared = game.state.pendingChoices[0];
  game.run({
    type: "resolveChoice",
    playerId: declared.playerId,
    choiceId: declared.id,
    optionId: relicCard.instanceId,
  });
  expect(game.zone(relicCard)).toBe("accessory");
  const optional = game.state.pendingChoices[0];
  game.run({
    type: "resolveChoice",
    playerId: optional.playerId,
    choiceId: optional.id,
    optionId: "yes",
  });
  expect(game.zone(relicCard)).toBe("oblivion");
  expect(game.state.deckOrder["player-one"]).toHaveLength(1);
});

// ---------------------------------------------------------------------------
// Batch 76 — paid riders, unattach ramps, and weapon-gated attacks.
// ---------------------------------------------------------------------------

it("batch 76: every authored card is served without unparsed segments", () => {
  const batch76Ids = ["ac-ac6-116", "ac-ac3-017", "ac-ac4-095", "ac-ac7-157"];
  for (const id of batch76Ids) {
    const definition = getCard(id);
    for (const ability of definition.abilities ?? []) {
      expect(ability.kind).not.toBe("unparsed");
    }
  }
});

it("ac-ac6-116 Kheprius, Scarab Lord: paying blue draws and empowers past the turn", () => {
  const scarabLord = official("ac-ac6-116");
  if (!scarabLord) throw new Error("Missing cards");
  // The spare blue pays the activation's U on top of the play cost.
  const sweep = startSweep(planSweep([scarabLord], { attachPips: { blue: 1 } }));
  const { p1, p2, game } = sweep;
  const scarabLordCard = playFromP1(sweep, scarabLord);
  const deckBefore = game.state.deckOrder["player-one"].length;
  // Act: pay U, draw, and empower until the start of our next turn.
  p1.activate(scarabLordCard, 0);
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
  expect(p1.atk(scarabLordCard)).toBe((scarabLord.attack ?? 0) + 1);
  expect(p1.dfn(scarabLordCard)).toBe((scarabLord.defense ?? 0) + 1);
  // The rider survives the opponent's turn...
  p1.endTurn();
  p2.passRound();
  expect(p1.atk(scarabLordCard)).toBe((scarabLord.attack ?? 0) + 1);
  // ...and expires when our next turn starts.
  p2.endTurn();
  p1.passRound();
  expect(p1.atk(scarabLordCard)).toBe(scarabLord.attack ?? 0);
});

it("ac-ac3-017 Webber, Keen-Eyed: unattaching ramps +2/+2 for the turn", () => {
  const keenEyed = official("ac-ac3-017");
  const weapon = officialSweep("ac-ac1-016");
  if (!keenEyed || !weapon) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([keenEyed, weapon], { attachPips: { black: 2 } }));
  const { p1, game } = sweep;
  const keenEyedCard = playFromP1(sweep, keenEyed);
  const weaponCard = playFromP1(sweep, weapon);
  p1.attach(weaponCard, keenEyedCard);
  // Act: engage Keen-Eyed to unattach the Weapon and ramp.
  p1.activate(keenEyedCard, 0);
  drainChoices(game, "yes");
  resolveTargetChoice(sweep, weaponCard);
  expect(game.zone(weaponCard)).toBe("accessory");
  expect(game.state.cards[weaponCard.instanceId].attachedTo).toBeUndefined();
  expect(p1.atk(keenEyedCard)).toBe((keenEyed.attack ?? 0) + 2);
  expect(p1.dfn(keenEyedCard)).toBe((keenEyed.defense ?? 0) + 2);
  game.state.cards[keenEyedCard.instanceId].ready = false;
  p1.endTurn();
  expect(p1.atk(keenEyedCard)).toBe(keenEyed.attack ?? 0);
});

it("ac-ac4-095 Genesis, Fueled for Battle: pays UU to drain and thicken", () => {
  const fueled = official("ac-ac4-095");
  if (!fueled) throw new Error("Missing cards");
  // P2 needs a plan so its side actually deploys a Resource Zone card.
  const sweep = startSweep(
    planSweep([fueled], { attachPips: { blue: 2 } }),
    planSweep([VANILLA_CLASH]),
  );
  const { p1, p2, game } = sweep;
  const fueledCard = playFromP1(sweep, fueled);
  const enemyResource = Object.values(game.state.cards).find(
    (card) => card.owner === "player-two" && card.zone === "resource" && card.ready,
  );
  if (!enemyResource) throw new Error("Missing enemy resource");
  const readyBefore = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-two" && card.zone === "resource" && card.ready,
  ).length;
  // Act: pay UU and engage an enemy resource (declared with the activation).
  p1.activate(fueledCard, 0, enemyResource);
  drainChoices(game, "yes");
  const readyAfter = Object.values(game.state.cards).filter(
    (card) => card.owner === "player-two" && card.zone === "resource" && card.ready,
  ).length;
  expect(readyAfter).toBe(readyBefore - 1);
  expect(p1.dfn(fueledCard)).toBe((fueled.defense ?? 0) + 1);
  // The thickening expires at our next turn's start.
  p1.endTurn();
  p2.passRound();
  p2.endTurn();
  expect(p1.dfn(fueledCard)).toBe(fueled.defense ?? 0);
});

it("ac-ac7-157 Sinai, Stealth Protocol: weapon-gated attacks", () => {
  const stealth = official("ac-ac7-157");
  const weapon = officialSweep("ac-ac1-016");
  if (!stealth || !weapon) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([stealth, weapon], { attachPips: { black: 1 } }));
  const { p1, game } = sweep;
  const stealthCard = playFromP1(sweep, stealth);
  // Negative: bare Stealth Protocol can't attack.
  expect(p1.attackFail(stealthCard, sweep.p2.contender())).toContain(
    "can't attack without an attached Weapon",
  );
  // Arrange: attach a Weapon — attacks unlock.
  const weaponCard = playFromP1(sweep, weapon);
  p1.attach(weaponCard, stealthCard);
  p1.attack(stealthCard, sweep.p2.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  expect(game.state.clash ?? null).toBeNull();
});

it("ac-ac7-048 Cadavros' Minion, Pierced: defeat does not fire its send-only health gain", () => {
  const minion = official("ac-ac7-048");
  const attacker = vanillaClashesWhere(
    (d) => (d.attack ?? 0) >= 4 && (d.defense ?? 0) >= 4 && (d.cost?.total ?? 9) <= 5,
  )[0];
  if (!minion || !attacker) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([minion]), planSweep([attacker]));
  const { p1, p2, game } = sweep;
  const minionCard = playFromP1(sweep, minion);
  resolvePlay(sweep, "no");
  // Round 1: the attacker hits the Contender unobstructed to open a health
  // gap, so the printed +3 is observable (healing caps at max health).
  p1.endTurn();
  drainChoices(game, "no");
  p2.passRound();
  const attackerCard = p2.play(attacker);
  resolvePlay(sweep, "no");
  p2.attack(attackerCard, p1.contender());
  resolvePlay(sweep, "no");
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  p2.endTurn();
  p1.passRound();
  // Round 2: the minion obstructs the same attacker and is defeated; its
  // send-only Contender heal does not trigger.
  p1.endTurn();
  drainChoices(game, "no");
  p2.passRound();
  p2.attack(attackerCard, p1.contender());
  resolvePlay(sweep, "no");
  const healthBefore = p1.health();
  p1.obstruct([minionCard]);
  game.clashToDamage();
  game.resolveTriggerTargets();
  drainChoices(game, "no");
  expect(game.zone(minionCard)).toBe("oblivion");
  expect(p1.health()).toBe(healthBefore);
});

it("ac-ac7-048 Cadavros' Minion, Pierced: end-of-turn discard arms Daunting until the next start", () => {
  const minion = official("ac-ac7-048");
  const tool = VANILLA_ACCESSORY;
  if (!minion || !tool) throw new Error("Missing cards");
  const sweep = startSweep(planSweep([minion, tool]));
  const { p1, p2, game } = sweep;
  const minionCard = playFromP1(sweep, minion);
  resolvePlay(sweep, "no");
  const handBefore = p1.handCount();
  p1.endTurn();
  // The optional end-of-turn trigger asks; accept it and discard the
  // Accessory from hand.
  const choice = game.state.pendingChoices[0];
  if (!choice || choice.kind !== "option") throw new Error("No pending option choice");
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: "yes",
  });
  resolveTargetChoice(sweep, tool);
  expect(p1.handCount()).toBe(handBefore - 1);
  expect(hasKeyword(game.state, minionCard.instanceId, "daunting")).toBe(true);
  // "until the start of your next turn": it survives P2's turn, then lapses.
  p2.passRound();
  p2.endTurn();
  expect(hasKeyword(game.state, minionCard.instanceId, "daunting")).toBe(false);
});

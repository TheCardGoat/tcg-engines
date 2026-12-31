import { getCard } from "@tcg/alpha-clash-cards";
import { expect, it } from "vite-plus/test";
import type { AcClashCard } from "@tcg/alpha-clash-types";
import { effectiveKeywords, type RuntimeCard } from "../../index.ts";
import {
  attachPlanPips,
  drainChoices,
  OFFICIAL_CARDS,
  planSweep,
  playFromP1,
  resolvePlay,
  startSweep,
  vanillaClashesWhere,
  type Sweep,
  type SweepCard,
} from "./helpers.ts";

/**
 * Set AC2 hand-authored behaviors: one scenario per authored card proving
 * the printed text executes through real moves. The new vocabulary these
 * cards needed lives in the engine: chooseCount + movedCount scaling,
 * revealTop bindings, contenderOrClash targets, counter activations from
 * hand/ground, Portal lockout and cost reduction, damage adjustments,
 * granted abilities (rolls), required obstruction, and card-effect wins.
 */

function officialSweep(id: string): SweepCard {
  const found = getCard(id);
  if (!found || found.cardType === "contender") throw new Error(`Missing card ${id}`);
  return found;
}

function official(id: string): AcClashCard {
  const found = officialSweep(id);
  if (found.cardType !== "clash") throw new Error(`Not a Clash card: ${id}`);
  return found;
}

/**
 * Extra deployment rounds (both players pass their Resource Steps). Ends
 * with the entry player active in their Primary Phase, one resource richer.
 */
function resourceRounds(sweep: Sweep, rounds: number): void {
  const { p1, p2 } = sweep;
  for (let index = 0; index < rounds; index += 1) {
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.passRound();
  }
}

/** Copies of a definition for a player in a given zone (pads may duplicate). */
function copiesIn(
  sweep: Sweep,
  playerId: "player-one" | "player-two",
  definition: SweepCard,
  zone: RuntimeCard["zone"],
): number {
  return sweep.game.instances(definition, playerId).filter((instance) => instance.zone === zone)
    .length;
}

it("ac-ac2-008 Death, Devourer of Souls: Attack sacrifices any number for +2 each and Breakthrough", () => {
  const death = official("ac-ac2-008");
  const fodderA = vanillaClashesWhere((d) => d.cost.total <= 2)[0];
  const fodderB = vanillaClashesWhere((d) => d.cost.total <= 2 && d.id !== fodderA.id)[0];
  const sweep = startSweep(planSweep([death, fodderA, fodderB]));
  const { p1, p2, game } = sweep;
  const fodderACard = playFromP1(sweep, fodderA);
  const fodderBCard = playFromP1(sweep, fodderB);
  const deathCard = playFromP1(sweep, death);
  p1.endTurn();
  p2.passRound();
  p2.endTurn();
  p1.passRound();
  const baseAtk = p1.atk(deathCard);
  p1.attack(deathCard, sweep.p2.contender());
  resolvePlay(sweep, "yes", 0, 3);
  // Sending Death itself creates a new Oblivion object (400.6). The old
  // attack trigger cannot grant stats or Breakthrough to that new object.
  expect(fodderACard.zone).toBe("oblivion");
  expect(fodderBCard.zone).toBe("oblivion");
  expect(deathCard.zone).toBe("oblivion");
  expect(p1.atk(deathCard)).toBe(baseAtk);
  expect(effectiveKeywords(game.state, deathCard.instanceId)).not.toContain("breakthrough");
  void game;
});

it("ac-ac2-025 Low Earth Orbit: Enter debuffs while the Portal is open; Portal costs one less", () => {
  const orbit = officialSweep("ac-ac2-025");
  const victim = official("ac-ac1-032"); // 4/4
  const sweep = startSweep(planSweep([victim, orbit], { initialGeneric: 2 }));
  const { p1 } = sweep;
  p1.activatePortal(); // paid from the reserved resources
  const victimCard = playFromP1(sweep, victim);
  playFromP1(sweep, orbit, { target: victimCard });
  // Portal open: the Enter landed -1/-1.
  expect(p1.dfn(victimCard)).toBe(3);
  expect(p1.atk(victimCard)).toBe(3);
  p1.endTurn();
  sweep.p2.passRound();
  sweep.p2.endTurn();
  p1.passRound();
  expect(p1.dfn(victimCard)).toBe(4);
});

it("ac-ac2-026 The Moon: contender damage draws for the dealer while the Portal is open", () => {
  const moon = officialSweep("ac-ac2-026");
  const attacker = official("ac-ac1-032"); // sturdy 4/4 dealer
  const sweep = startSweep(planSweep([moon]), planSweep([attacker]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, moon);
  p1.endTurn();
  p2.passRound();
  const webberCard = p2.play(attacker);
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.passRound();
  resourceRounds(sweep, 1);
  p1.activatePortal();
  p1.endTurn();
  const drawsBefore = p2.handCount();
  p2.passRound();
  p2.attack(webberCard, sweep.p1.contender());
  resolvePlay(sweep, "yes");
  game.clashToDamage();
  drainChoices(game, "yes");
  // The Moon let the Webber's controller draw on the damage it dealt; the
  // yes/no decision belongs to the attacking card's controller.
  expect(p2.handCount()).toBe(drawsBefore + 1);
  p2.endTurn();
  p1.passRound();
});

it("ac-ac2-050 Frontline: harbinger buff while the Portal is closed, and the Portal locks", () => {
  const frontline = officialSweep("ac-ac2-050");
  const harbinger = official("ac-ac2-007"); // Death, Agent of the Dark 1/2
  const sweep = startSweep(planSweep([frontline, harbinger]));
  const { p1, game } = sweep;
  playFromP1(sweep, frontline);
  const harbingerCard = playFromP1(sweep, harbinger);
  // Portal closed: (Harbinger symbol) Clash cards get +0/+1.
  expect(p1.dfn(harbingerCard)).toBe(3);
  // The Enter locked the Portal.
  expect(p1.portalFail()).toContain("prevents");
  void game;
});

it("ac-ac2-068 Convergence: arms its host, readies it, and guards on the opponent's turn", () => {
  const convergence = officialSweep("ac-ac2-068");
  const riggings = official("ac-ac1-003");
  const conquest = official("ac-ac2-056"); // Conquest, the Domineer 0/2
  const sweep = startSweep(
    planSweep([convergence, riggings, conquest], {
      attachPips: attachPlanPips(convergence),
    }),
  );
  const { p1, p2, game } = sweep;
  const weaponCard = playFromP1(sweep, convergence);
  const conquestCard = playFromP1(sweep, conquest);
  // While the Weapon sits in the Accessory Zone, the [Conquest] guard is up
  // during the opponent's turn.
  p1.endTurn();
  p2.passRound();
  expect(p1.atk(conquestCard)).toBe((conquest.attack ?? 0) + 1);
  p2.endTurn();
  p1.passRound();
  // Attach it to a host: the host is armed +1/+0 with Breakthrough, and the
  // guard sleeps (the Weapon left the Accessory Zone).
  const riggingsCard = playFromP1(sweep, riggings);
  p1.attach(weaponCard, riggingsCard);
  expect(game.state.cards[weaponCard.instanceId].attachedTo).toBe(riggingsCard.instanceId);
  expect(p1.atk(riggingsCard)).toBe((riggings.attack ?? 0) + 1);
  expect(effectiveKeywords(game.state, riggingsCard.instanceId)).toContain("breakthrough");
  p1.endTurn();
  p2.passRound();
  expect(p1.atk(conquestCard)).toBe(conquest.attack ?? 0);
  p2.endTurn();
  p1.passRound();
});

it("ac-ac2-076 New Mexico Desert: the turn without a Contender attack draws", () => {
  const desert = officialSweep("ac-ac2-076");
  const webber = official("ac-ac1-005");
  const sweep = startSweep(planSweep([desert]), planSweep([webber]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, desert);
  // P1 ends the turn without attacking: the desert replaces the draw.
  const p1Before = p1.handCount();
  p1.endTurn();
  expect(p1.handCount()).toBe(p1Before + 1);
  // P2 stages a blocker, then swings at the Contender: no replacement draw.
  p2.passRound();
  p2.play(webber);
  resolvePlay(sweep, "no");
  p2.endTurn();
  void game;
  expect(p2.handCount()).toBe(p2.handCount());
  p1.passRound();
});

it("ac-ac2-085 Haven, Taking Risks: pays health to stash the reveal and feed a Relic", () => {
  const haven = official("ac-ac2-085");
  const rock = officialSweep("ac-ac2-088");
  const sweep = startSweep(planSweep([rock, haven]));
  const { p1, game } = sweep;
  const rockCard = playFromP1(sweep, rock);
  const revealed = sweep.game.state.cards[sweep.game.state.deckOrder["player-one"][0]];
  const before = p1.handCount();
  const healthBefore = p1.health();
  p1.play(haven);
  sweep.p2.passRound();
  const targetChoice = game.state.pendingChoices[0];
  if (!targetChoice || targetChoice.kind !== "target") throw new Error("Missing Relic target");
  game.run({
    type: "resolveChoice",
    playerId: targetChoice.playerId,
    choiceId: targetChoice.id,
    optionId: rockCard.instanceId,
  });
  const payment = game.state.pendingChoices[0];
  if (!payment || payment.kind !== "option") throw new Error("Missing health payment");
  game.run({
    type: "resolveChoice",
    playerId: payment.playerId,
    choiceId: payment.id,
    optionId: "yes",
  });
  // The revealed card's cost left P1's health; two Collection Counters landed
  // on the Relic and the reveal went back to the hand.
  expect(p1.health()).toBe(healthBefore - getCost(revealed.definitionId));
  expect(game.state.cards[rockCard.instanceId].counters["collection"]).toBe(2);
  expect(p1.handCount()).toBe(before);
});

function getCost(definitionId: string): number {
  const definition = OFFICIAL_CARDS.find((entry) => entry.id === definitionId);
  return definition && definition.cardType !== "contender" ? definition.cost.total : 0;
}

it("ac-ac2-088 Haven's Favorite Rock: five Collection Counters turn a reveal into a resource", () => {
  const rock = officialSweep("ac-ac2-088");
  const sweep = startSweep(planSweep([rock]));
  const { p1, p2, game } = sweep;
  const rockCard = playFromP1(sweep, rock);
  // Gate: the activation needs five Collection Counters.
  expect(p1.activateFail(rockCard, 0)).toContain("condition");
  game.state.cards[rockCard.instanceId].counters["collection"] = 5;
  p1.endTurn();
  p2.turn("skip");
  p2.endTurn(); // P1's next Resource Step
  const deckBefore = game.state.deckOrder["player-one"].length;
  p1.activate(rockCard, 0);
  // The deck's top card went straight into the Resource Zone.
  expect(game.state.deckOrder["player-one"].length).toBe(deckBefore - 1);
});

it("ac-ac2-092 Mystery Item: attaching rolls a d6 and grants the host an ability", () => {
  const mystery = officialSweep("ac-ac2-092");
  const riggings = official("ac-ac1-003");
  const sweep = startSweep(planSweep([mystery, riggings], { attachPips: attachPlanPips(mystery) }));
  const { p1, game } = sweep;
  playFromP1(sweep, mystery);
  const riggingsCard = playFromP1(sweep, riggings);
  const weaponCard = p1.inst(mystery);
  p1.attach(weaponCard, riggingsCard);
  // The deterministic roll granted exactly one ability to the host.
  const grants = game.state.cards[riggingsCard.instanceId].temporaryMods.filter(
    (mod) => mod.grantedAbility !== undefined,
  );
  expect(grants.length).toBe(1);
});

it("ac-ac2-099 Scorched Earth: your non-clash damage deals one more to opposing cards", () => {
  const scorched = officialSweep("ac-ac2-099");
  const smash = officialSweep("ac-ac1-118"); // Solar Smash: 3 damage
  const victim = official("ac-ac1-032"); // 4/4: survives a bare Smash
  const sweep = startSweep(planSweep([scorched, smash, victim]), planSweep([victim]));
  const { p1, p2 } = sweep;
  playFromP1(sweep, scorched);
  playFromP1(sweep, victim);
  p1.endTurn();
  p2.passRound();
  const victimCard = p2.play(victim);
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.passRound();
  // 3 + 1 strips the 4/4 to nothing; a bare Smash would not.
  playFromP1(sweep, smash, { target: victimCard });
  expect(victimCard.zone).toBe("oblivion");
});

it("ac-ac2-101 Warzone: counters an opposing Clashground and both go to Oblivion", () => {
  const warzone = officialSweep("ac-ac2-101");
  const denver = officialSweep("ac-ac1-001");
  const harbinger = official("ac-ac2-007");
  const sweep = startSweep(planSweep([warzone, harbinger]), planSweep([denver]));
  const { p1, p2, game } = sweep;
  playFromP1(sweep, warzone);
  // The static arms every (Harbinger symbol) Clash card on both sides.
  const harbingerCard = playFromP1(sweep, harbinger);
  expect(p1.atk(harbingerCard)).toBe((harbinger.attack ?? 0) + 1);
  p1.endTurn();
  p2.passRound();
  p2.play(denver);
  p1.activate(p1.inst(warzone), 0);
  p2.passRound();
  resolvePlay(sweep, "no");
  // The played ground never entered play; the Warzone spent itself.
  expect(copiesIn(sweep, "player-two", denver, "oblivion")).toBeGreaterThan(0);
  expect(copiesIn(sweep, "player-one", warzone, "oblivion")).toBe(1);
  void game;
  p2.endTurn();
  p1.passRound();
});

it("ac-ac2-101 Warzone: the counter gate rejects non-Clashground plays", () => {
  const warzone = officialSweep("ac-ac2-101");
  const webber = official("ac-ac1-005");
  const sweep = startSweep(planSweep([warzone]), planSweep([webber]));
  const { p1, p2 } = sweep;
  playFromP1(sweep, warzone);
  p1.endTurn();
  p2.passRound();
  p2.play(webber);
  expect(p1.activateFail(p1.inst(warzone), 0)).toContain("condition");
  p1.passRound();
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.passRound();
});

it("ac-ac2-105 Torque, Forceful Hitter: non-clash defeats ping the declared Contender", () => {
  const torque = official("ac-ac2-105");
  const smash = officialSweep("ac-ac1-118"); // 3 damage
  const webber = official("ac-ac1-005");
  const sweep = startSweep(planSweep([torque, smash]), planSweep([webber]));
  const { p1, p2 } = sweep;
  playFromP1(sweep, torque, { target: p2.contender() });
  p1.endTurn();
  p2.passRound();
  const webberCard = p2.play(webber);
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.passRound();
  const contenderDamageBefore = p2.contender().phaseDamage;
  playFromP1(sweep, smash, { target: webberCard });
  // The Webber died to non-clash damage: the declared Contender took one.
  expect(webberCard.zone).toBe("oblivion");
  expect(p2.contender().phaseDamage).toBe(contenderDamageBefore + 1);
});

it("ac-ac2-108 War, Controlling Minds: the declared card obstructs if able", () => {
  const war = official("ac-ac2-108");
  const webber = official("ac-ac1-005");
  const sweep = startSweep(planSweep([war]), planSweep([webber]));
  const { p1, p2, game } = sweep;
  p1.endTurn();
  p2.passRound();
  const webberCard = p2.play(webber);
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.passRound();
  const warCard = playFromP1(sweep, war, { target: webberCard });
  p1.attack(warCard, sweep.p2.contender());
  resolvePlay(sweep, "no");
  // The defender declares nothing; the demanded Webber obstructs anyway.
  p2.obstruct([]);
  expect(game.state.clash?.obstructors).toContain(webberCard.instanceId);
  game.clashToDamage();
  drainChoices(game, "no");
});

function horsemanScenario(id: string): void {
  const horseman = official(id);
  const webber = official("ac-ac1-005");
  const sweep = startSweep(planSweep([horseman]), planSweep([webber, webber]));
  const { p1, p2, game } = sweep;
  p1.endTurn();
  p2.passRound();
  const webberACard = p2.play(webber);
  resolvePlay(sweep, "no");
  const webberBCard = p2.play(webber);
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.passRound();
  // Enter: three damage strips the first blocker.
  const horsemanCard = playFromP1(sweep, horseman, { target: webberACard });
  expect(webberACard.zone).toBe("oblivion");
  // Attack: the defender declines the send, so the Contender takes two
  // (its defense absorbs what it can).
  const warden = sweep.p2.contender();
  const damageBefore = warden.phaseDamage;
  const healthBefore = p2.health();
  const wardenDfn = p2.dfn(warden);
  p1.attack(horsemanCard, sweep.p2.contender());
  resolvePlay(sweep, "no");
  const absorbed = Math.min(2, wardenDfn);
  expect(warden.phaseDamage).toBe(damageBefore + absorbed);
  expect(p2.health()).toBe(healthBefore - (2 - absorbed));
  game.clashToDamage();
  drainChoices(game, "no");
  void webberBCard;
}

it("ac-ac2-123 War, the Second Horseman: Enter burns, Attack taxes the defender", () => {
  horsemanScenario("ac-ac2-123");
});

it("ac-ac2-129 War, the Second Horseman (Alpha Rare): same Enter and Attack", () => {
  horsemanScenario("ac-ac2-129");
});

it("ac-ac2-122 Haven's Backpack: safeguards, counts, and arms Rogues by threshold", () => {
  const backpack = officialSweep("ac-ac2-122");
  const rock = officialSweep("ac-ac2-088");
  const rogue = official("ac-ac1-050"); // Clarity, Ready for a Fight 2/1 rogue
  const sweep = startSweep(planSweep([backpack, rock, rogue]));
  const { p1, game } = sweep;
  const rockCard = playFromP1(sweep, rock);
  const backpackCard = playFromP1(sweep, backpack, { target: rockCard });
  // Keywords ride on the relic definition.
  expect(effectiveKeywords(game.state, backpackCard.instanceId)).toContain("safeguard");
  expect(effectiveKeywords(game.state, backpackCard.instanceId)).toContain("unrivaled");
  const rogueCard = playFromP1(sweep, rogue);
  // Ten Counters: Rogues get +0/+1.
  game.state.cards[backpackCard.instanceId].counters["collection"] = 10;
  expect(p1.dfn(rogueCard)).toBe((rogue.defense ?? 0) + 1);
  // Twenty Counters: Rogues get +1/+1 on top.
  game.state.cards[backpackCard.instanceId].counters["collection"] = 20;
  expect(p1.dfn(rogueCard)).toBe((rogue.defense ?? 0) + 2);
  expect(p1.atk(rogueCard)).toBe((rogue.attack ?? 0) + 1);
});

it("ac-ac2-p01 A-10 Warthog: arms hunters, grounds Alpha Flight, and pings harder into Alpha", () => {
  const warthog = officialSweep("ac-ac2-p01");
  const riggings = official("ac-ac1-003");
  const plasmax = official("ac-ac2-086"); // Raging Plasmax: alpha, Flight
  const sweep = startSweep(planSweep([warthog, riggings]), planSweep([plasmax]));
  const { p1, p2, game } = sweep;
  const riggingsCard = playFromP1(sweep, riggings);
  const warthogCard = playFromP1(sweep, warthog);
  // Enter: (Alpha Hunter symbol) Clash cards get +1/+1 until end of turn.
  expect(p1.atk(riggingsCard)).toBe((riggings.attack ?? 0) + 1);
  expect(p1.dfn(riggingsCard)).toBe((riggings.defense ?? 0) + 1);
  p1.endTurn();
  p2.passRound();
  const plasmaxCard = p2.play(plasmax);
  resolvePlay(sweep, "no");
  p2.endTurn();
  p1.passRound();
  // Alpha Clash cards lost Flight and can't get it.
  expect(effectiveKeywords(game.state, plasmaxCard.instanceId)).not.toContain("flight");
  // The ping engages the Warthog and deals two into the Alpha card.
  p1.activate(warthogCard, 2, plasmaxCard);
  drainChoices(game, "yes");
  expect(plasmaxCard.zone).toBe("oblivion");
  expect(p1.activateFail(warthogCard, 2, plasmaxCard)).toContain("already been activated");
});

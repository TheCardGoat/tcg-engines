import { expect, describe, it } from "vite-plus/test";
import type { AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { getCard } from "@tcg/alpha-clash-cards";
import { effectiveKeywords } from "../../index.ts";
import { Spec, spec } from "../../testing/index.ts";
import {
  OFFICIAL_CARDS,
  drainChoices,
  resolvePlay,
  resolveTargetChoice,
  vanillaClashesWhere,
  type Sweep,
} from "./helpers.ts";

const SOLAR_SMASH = getCard("ac-ac1-118");
const WAR_STRIFE_BRINGER = getCard("ac-ac2-112");

/**
 * Official Contender batches ("contenders-ac1" onward): one set of scenarios
 * per authored Contender proving the printed record joins the authored
 * behavior — the Contender frame (stat line, starting health, Contender Zone,
 * clash participation, rules 103.4/301.1/301.4/301.9b) plus every printed
 * ability executing through real moves (rule 301.3 thresholds; rule 602
 * activations; rule 603 paid triggers).
 */

/** The authored Contender definition under test, joined to its printed record. */
function authoredContender(id: string): AcContenderCard {
  const found = OFFICIAL_CARDS.find((definition): definition is AcContenderCard => {
    return definition.id === id && definition.cardType === "contender";
  });
  if (found === undefined) throw new Error(`Missing authored Contender ${id}`);
  return found;
}

const MAGNATE_AWAKENED = authoredContender("ac-st-001");
const TORQUE_THE_DIABOLICAL = authoredContender("ac-ac1-096");
const WAR_LEGION_COMMANDER = authoredContender("ac-ac2-098");

/** The cheapest vanilla Clash card matching the predicate; a probe or victim. */
function vanillaProbeWhere(predicate: (definition: AcClashCard) => boolean): AcClashCard {
  const found = vanillaClashesWhere(predicate)[0];
  if (found === undefined) throw new Error("No vanilla Clash card matches the probe predicate");
  return found;
}

/** Wrap a fixture game in the sweep shape the resolve helpers take. */
function sweepOf(game: ReturnType<typeof Spec.fromFixture>): Sweep {
  return { game, p1: game.playerOne, p2: game.playerTwo };
}

/** Vanilla (no abilities, no keywords) Clash card probes per affiliation. */
function vanillaProbe(affiliation: AcClashCard["affiliation"]): AcClashCard {
  const found = vanillaClashesWhere((definition) => definition.affiliation === affiliation)[0];
  if (found === undefined) throw new Error(`No vanilla ${affiliation} Clash card in the catalog`);
  return found;
}

/** A 50-card deck of vanilla Clash cards (rule 100.2a/100.4a) — no side effects. */
function vanillaDeck(): readonly AcClashCard[] {
  const deck: AcClashCard[] = [];
  for (const candidate of vanillaClashesWhere(() => true)) {
    for (let copy = 0; copy < 4 && deck.length < 50; copy += 1) deck.push(candidate);
    if (deck.length >= 50) break;
  }
  if (deck.length < 50) throw new Error("Not enough vanilla Clash cards for a 50-card deck");
  return deck;
}

describe("authored Contenders - Magnate, Awakened (ac-st-001)", () => {
  it("joins the printed stat line and Contender frame: health 30, 1/0, Contender Zone, clash participation", () => {
    // Printed record: Health 30, Attack 1, Defense 0 (rules 211/103.4).
    expect(MAGNATE_AWAKENED.affiliation).toBe("alpha");
    expect(MAGNATE_AWAKENED.health).toBe(30);
    expect(MAGNATE_AWAKENED.attack).toBe(1);
    expect(MAGNATE_AWAKENED.defense).toBe(0);

    const game = spec({ p1: { contender: MAGNATE_AWAKENED } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const magnate = p1.contender();
    const warden = p2.contender();
    // Rule 301.1 - the Contender starts the game in its Contender Zone, ready.
    expect(magnate.zone).toBe("contender");
    expect(magnate.ready).toBe(true);
    expect(p1.health()).toBe(30);

    // Rule 301.4 - Contenders may attack. Turn 3 (rule 103.8a keeps turn 1
    // peaceful for the first player).
    p1.turn("skip");
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn("skip");
    p1.attack(magnate, warden);
    game.clashToDamage();
    drainChoices(game, "no");
    // Contenders strike mutually (rule 504.2f): Magnate's 1 attack is fully
    // absorbed by Warden's 1 defense (no health loss), while Warden's
    // counterstrike deals 2 over Magnate's 0 defense.
    expect(p2.health()).toBe(25);
    expect(p1.health()).toBe(28);

    // Defense 0 absorbs nothing: Warden's 2 attack lands as 2 more excess
    // health loss on Magnate's controller.
    p1.endTurn();
    p2.turn("skip");
    p2.attack(warden, magnate);
    game.clashToDamage();
    drainChoices(game, "no");
    expect(p1.health()).toBe(26);
  });

  it("{30} static is active at 30 or less health: (Alpha symbol) Clash cards get +0/+1, others untouched", () => {
    const alphaProbe = vanillaProbe("alpha");
    const harbingerProbe = vanillaProbe("harbinger");
    const game = Spec.fromFixture({
      playerOne: { contender: MAGNATE_AWAKENED, clash: [alphaProbe, harbingerProbe] },
    });
    const alphaCard = game.playerOne.at(alphaProbe, "clash");
    const outsiderCard = game.playerOne.at(harbingerProbe, "clash");
    // At 30 health the {30} threshold holds (rules 301.3/107.4b): +0/+1 to
    // (Alpha symbol) Clash cards only.
    expect(game.playerOne.health()).toBe(30);
    expect(game.playerOne.dfn(alphaCard)).toBe(alphaProbe.defense + 1);
    expect(game.playerOne.atk(alphaCard)).toBe(alphaProbe.attack);
    expect(game.playerOne.dfn(outsiderCard)).toBe(harbingerProbe.defense);
    expect(game.playerOne.atk(outsiderCard)).toBe(harbingerProbe.attack);
  });

  it("{30} static sleeps above 30 health", () => {
    const alphaProbe = vanillaProbe("alpha");
    const game = Spec.fromFixture({
      playerOne: { contender: MAGNATE_AWAKENED, health: 31, clash: [alphaProbe] },
    });
    const alphaCard = game.playerOne.at(alphaProbe, "clash");
    // 31 health is above the printed {30} threshold: the static is inactive.
    expect(game.playerOne.health()).toBe(31);
    expect(game.playerOne.dfn(alphaCard)).toBe(alphaProbe.defense);
    expect(game.playerOne.atk(alphaCard)).toBe(alphaProbe.attack);
  });

  it("{10} activated: engaging the Contender makes target opponent discard, once per turn, Primary Phase only", () => {
    const game = spec({
      p1: { contender: MAGNATE_AWAKENED },
      p2: { deck: vanillaDeck() },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const magnate = p1.contender();
    p1.turn("skip");
    const handBefore = p2.handCount();

    // "You may engage this card. If you do, target opponent discards one card."
    p1.activate(magnate, 1);
    const discardChoice = game.state.pendingChoices[0];
    expect(discardChoice?.playerId).toBe(p2.playerId);
    drainChoices(game, "no");
    expect(magnate.ready).toBe(false); // the engage cost was paid (rule 602.1)
    expect(p2.handCount()).toBe(handBefore - 1);
    // "Once per turn ...": a second activation this turn is rejected.
    expect(p1.activateFail(magnate, 1)).toContain("already been activated");
    // Next turn: the once-per-turn bookkeeping resets (beginTurn), but during
    // the Resource Step the printed "during your Primary Phase" gate still
    // rejects the activation.
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    const handBeforeSecond = p2.handCount(); // includes P2's turn-2 draw
    expect(p1.activateFail(magnate, 1)).toContain("Primary Phase");

    // Passing the Resource Step enters Primary, the Contender re-readied at
    // the ready step, so the ability fires again.
    p1.turn("skip");
    p1.activate(magnate, 1);
    drainChoices(game, "no");
    expect(p2.handCount()).toBe(handBeforeSecond - 1);
  });

  it("{10} activated: an engaged Contender cannot pay the engage cost", () => {
    const game = spec({ p1: { contender: MAGNATE_AWAKENED } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const magnate = p1.contender();
    const warden = p2.contender();
    p1.turn("skip");
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn("skip");
    // Attacking engages the Contender (rule 501.3); back in Primary after the
    // clash, the engage cost is unpayable.
    p1.attack(magnate, warden);
    game.clashToDamage();
    drainChoices(game, "no");
    expect(magnate.ready).toBe(false);
    expect(p1.activateFail(magnate, 1)).toContain("engage cost");
  });
});

describe("authored Contenders - Torque, the Diabolical (ac-ac1-096)", () => {
  it("joins the printed stat line and Contender frame: health 30, 1/0, Contender Zone, clash participation", () => {
    // Printed record: Health 30, Attack 1, Defense 0 (rules 211/103.4).
    expect(TORQUE_THE_DIABOLICAL.affiliation).toBe("alpha");
    expect(TORQUE_THE_DIABOLICAL.health).toBe(30);
    expect(TORQUE_THE_DIABOLICAL.attack).toBe(1);
    expect(TORQUE_THE_DIABOLICAL.defense).toBe(0);

    const game = spec({ p1: { contender: TORQUE_THE_DIABOLICAL } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const torque = p1.contender();
    const warden = p2.contender();
    // Rule 301.1 - the Contender starts the game in its Contender Zone, ready.
    expect(torque.zone).toBe("contender");
    expect(torque.ready).toBe(true);
    expect(p1.health()).toBe(30);

    // Rule 301.4 - Contenders may attack. Turn 3 (rule 103.8a keeps turn 1
    // peaceful for the first player).
    p1.turn("skip");
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn("skip");
    p1.attack(torque, warden);
    game.clashToDamage();
    drainChoices(game, "no");
    // Torque's 1 attack is fully absorbed by Warden's 1 defense (no health
    // loss), while Warden's counterstrike deals 2 over Torque's 0 defense.
    expect(p2.health()).toBe(25);
    expect(p1.health()).toBe(28);

    // Defense 0 absorbs nothing: Warden's 2 attack lands as 2 more excess
    // health loss on Torque's controller.
    p1.endTurn();
    p2.turn("skip");
    p2.attack(warden, torque);
    game.clashToDamage();
    drainChoices(game, "no");
    expect(p1.health()).toBe(26);
  });

  it("{30} activated (official errata): the target is declared before any cost is paid (rule 601.1)", () => {
    // Errata (alphaclashtcg.com/banerrata, retrieved 2026-09-20): "When you
    // activate Torque's (30) ability, you must declare the target before
    // paying any costs." Falsifiable consequence: a rejected target never
    // leaves the engage cost paid, and an unpayable cost never damages the
    // declared target.
    const victim = vanillaProbeWhere((definition) => definition.defense === 2);
    const game = Spec.fromFixture({
      playerOne: { contender: TORQUE_THE_DIABOLICAL },
      playerTwo: { clash: [victim] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const torque = p1.contender();
    const victimCard = p2.at(victim, "clash");
    const warden = p2.contender();

    // A Contender is not a legal target ("target Clash card"): the
    // declaration is rejected (rule 113.6b) before the engage cost, so
    // Torque stays ready.
    expect(p1.activateFail(torque, 0, warden)).toContain("not legal");
    expect(torque.ready).toBe(true);

    // Engage Torque through a real attack declaration, resolved to the end
    // (back in Primary): attacking engages the Contender until his next
    // ready step, so the engage cost is now unpayable. A valid target
    // declared against it fails on the cost, and the declared card takes no
    // damage.
    p1.attack(torque, warden);
    game.clashToDamage();
    drainChoices(game, "no");
    expect(game.state.phase.name).toBe("primary");
    expect(torque.ready).toBe(false);
    expect(p1.activateFail(torque, 0, victimCard)).toContain("engage cost");
    expect(p1.dfn(victimCard)).toBe(victim.defense);
  });

  it("{30} activated: engaging the Contender deals one damage to target Clash card, once per turn, Primary Phase only", () => {
    // Defense exactly 2: the victim survives the first damage and the second
    // exhausts its defense (rule 303.5).
    const victim = vanillaProbeWhere((definition) => definition.defense === 2);
    const game = Spec.fromFixture({
      playerOne: { contender: TORQUE_THE_DIABOLICAL },
      playerTwo: { clash: [victim] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const torque = p1.contender();
    const victimCard = p2.at(victim, "clash");

    // "You may engage this card. If you do, deal one damage to target Clash card."
    p1.activate(torque, 0, victimCard);
    expect(torque.ready).toBe(false); // the engage cost was paid (rule 602.1)
    expect(p1.dfn(victimCard)).toBe(victim.defense - 1); // one non-clash damage
    // "Once per turn ...": a second activation this turn is rejected.
    expect(p1.activateFail(torque, 0, victimCard)).toContain("already been activated");

    // Next turn: the once-per-turn bookkeeping resets (beginTurn), but during
    // the Resource Step the printed "during your Primary Phase" gate still
    // rejects the activation.
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    expect(p1.activateFail(torque, 0, victimCard)).toContain("Primary Phase");

    // Passing the Resource Step enters Primary, the Contender re-readied at
    // the ready step, and the activation fires again: one more non-clash
    // damage on the fresh turn (the previous turn's damage has expired).
    p1.turn("skip");
    expect(torque.ready).toBe(true);
    p1.activate(torque, 0, victimCard);
    expect(p1.dfn(victimCard)).toBe(victim.defense - 1);
  });

  it("{30} trigger: non-clash damage to the Contender draws one card, only once per turn; the {10} trigger stays asleep above 10", () => {
    const game = Spec.fromFixture({
      playerOne: { contender: TORQUE_THE_DIABOLICAL },
      playerTwo: {
        hand: [SOLAR_SMASH, SOLAR_SMASH],
        resource: [WAR_STRIFE_BRINGER, WAR_STRIFE_BRINGER, WAR_STRIFE_BRINGER, WAR_STRIFE_BRINGER],
      },
    });
    const sweep = sweepOf(game);
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const handBefore = p1.handCount();

    // P2's turn: Solar Smash deals 3 non-clash damage to Torque.
    p1.endTurn();
    p2.turn("skip");
    p2.play(SOLAR_SMASH, p1.contender());
    resolvePlay(sweep, "no");
    expect(p1.health()).toBe(27); // 30 - 3 over defense 0
    expect(p1.handCount()).toBe(handBefore + 1); // the {30} trigger drew
    expect(game.state.pendingChoices).toHaveLength(0); // the {10} trigger slept

    // "This ability triggers only once per turn": the second damage is quiet.
    p2.play(SOLAR_SMASH, p1.contender());
    resolvePlay(sweep, "no");
    expect(p1.health()).toBe(24);
    expect(p1.handCount()).toBe(handBefore + 1);
  });

  it("{10} trigger: at 10 or less health non-clash damage puts +1/+1 on target Clash card you control until end of turn", () => {
    const probe = vanillaProbeWhere((definition) => definition.affiliation === "alpha");
    const game = Spec.fromFixture({
      playerOne: { contender: TORQUE_THE_DIABOLICAL, health: 10, clash: [probe] },
      playerTwo: { hand: [SOLAR_SMASH], resource: [WAR_STRIFE_BRINGER, WAR_STRIFE_BRINGER] },
    });
    const sweep = sweepOf(game);
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const probeCard = p1.at(probe, "clash");

    p1.endTurn();
    p2.turn("skip");
    p2.play(SOLAR_SMASH, p1.contender());
    resolvePlay(sweep, "no");
    // 10 - 3 = 7: the {10} threshold still holds, so the trigger opens its
    // target choice (rule 113.6).
    expect(p1.health()).toBe(7);
    resolveTargetChoice(sweep, probeCard);
    expect(p1.atk(probeCard)).toBe(probe.attack + 1);
    expect(p1.dfn(probeCard)).toBe(probe.defense + 1);

    // "until end of turn": the modification expires when the turn ends.
    p2.endTurn();
    expect(p1.atk(probeCard)).toBe(probe.attack);
    expect(p1.dfn(probeCard)).toBe(probe.defense);
  });
});

describe("authored Contenders - War, Legion Commander (ac-ac2-098)", () => {
  it("joins the printed stat line and Contender frame: health 30, 1/0, Contender Zone, clash participation", () => {
    // Printed record: Health 30, Attack 1, Defense 0 (rules 211/103.4).
    expect(WAR_LEGION_COMMANDER.affiliation).toBe("harbinger");
    expect(WAR_LEGION_COMMANDER.health).toBe(30);
    expect(WAR_LEGION_COMMANDER.attack).toBe(1);
    expect(WAR_LEGION_COMMANDER.defense).toBe(0);

    const game = spec({ p1: { contender: WAR_LEGION_COMMANDER } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const war = p1.contender();
    const warden = p2.contender();
    expect(war.zone).toBe("contender");
    expect(war.ready).toBe(true);
    expect(p1.health()).toBe(30);

    // Turn 3 (rule 103.8a keeps turn 1 peaceful for the first player).
    p1.turn("skip");
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn("skip");
    p1.attack(war, warden);
    game.clashToDamage();
    drainChoices(game, "no");
    expect(p2.health()).toBe(25); // 1 attack fully absorbed by defense 1
    expect(p1.health()).toBe(28); // counterstrike: 2 over defense 0

    p1.endTurn();
    p2.turn("skip");
    p2.attack(warden, war);
    game.clashToDamage();
    drainChoices(game, "no");
    expect(p1.health()).toBe(26);
  });

  it("{30} grant: the second attack declared this turn draws one card; the first stays quiet", () => {
    // Two survivors: defense 2 or more keeps both probes alive across the
    // clashes so the scenario isolates the granted trigger.
    const probe = vanillaProbeWhere(
      (definition) => definition.affiliation === "alpha" && definition.defense >= 2,
    );
    const game = Spec.fromFixture({
      playerOne: { contender: WAR_LEGION_COMMANDER, clash: [probe, probe] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const [first, second] = game.instances(probe, "player-one");
    if (first === undefined || second === undefined) throw new Error("Expected two probes");
    const handBefore = p1.handCount();

    // First attack of the turn: the counter reads 1, the granted trigger's
    // "second attack" condition fails.
    p1.attack(first, p2.contender());
    game.clashToDamage();
    drainChoices(game, "no");
    expect(game.state.attacksDeclaredByPlayer[p1.playerId]).toBe(1);
    expect(p1.handCount()).toBe(handBefore);

    // Second attack: the granted "Trigger - Attack" fires and draws (rule 504.1).
    p1.attack(second, p2.contender());
    expect(game.state.attacksDeclaredByPlayer[p1.playerId]).toBe(2);
    expect(p1.handCount()).toBe(handBefore + 1);
  });

  it("{30} grant (official errata): only attacks declared with a Clash card count toward the draw", () => {
    // Errata (alphaclashtcg.com/banerrata, retrieved 2026-09-20): "Trigger -
    // Attack: If this is the second attack you have declared with a Clash
    // card this turn, draw one card." A Contender attack is declared but is
    // not an attack "with a Clash card".
    const probe = vanillaProbeWhere(
      (definition) => definition.affiliation === "alpha" && definition.defense >= 2,
    );
    const game = Spec.fromFixture({
      playerOne: { contender: WAR_LEGION_COMMANDER, clash: [probe] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const [only] = game.instances(probe, "player-one");
    if (only === undefined) throw new Error("Expected one probe");
    const handBefore = p1.handCount();

    // First declaration of the turn is the Contender's own attack.
    p1.attack(p1.contender(), p2.contender());
    game.clashToDamage();
    drainChoices(game, "no");
    expect(game.state.attacksDeclaredByPlayer[p1.playerId]).toBe(1);

    // The probe's attack is only the FIRST attack declared with a Clash card:
    // the errata'd condition fails and no card is drawn.
    p1.attack(only, p2.contender());
    expect(game.state.attacksDeclaredByPlayer[p1.playerId]).toBe(2);
    expect(p1.handCount()).toBe(handBefore);
  });

  it("{30} grant (official errata): a Contender attack between Clash attacks still allows the draw on the second Clash attack", () => {
    const probe = vanillaProbeWhere(
      (definition) => definition.affiliation === "alpha" && definition.defense >= 2,
    );
    const game = Spec.fromFixture({
      playerOne: { contender: WAR_LEGION_COMMANDER, clash: [probe, probe] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const [first, second] = game.instances(probe, "player-one");
    if (first === undefined || second === undefined) throw new Error("Expected two probes");
    const handBefore = p1.handCount();

    p1.attack(first, p2.contender());
    game.clashToDamage();
    drainChoices(game, "no");
    // Interleave a Contender attack: it does not advance the Clash-attack count.
    p1.attack(p1.contender(), p2.contender());
    game.clashToDamage();
    drainChoices(game, "no");

    // Second attack declared with a Clash card: the draw fires despite the
    // total declaration count being three.
    p1.attack(second, p2.contender());
    expect(game.state.attacksDeclaredByPlayer[p1.playerId]).toBe(3);
    expect(p1.handCount()).toBe(handBefore + 1);
  });

  it("{30} grant sleeps above 30 health: no draw on the second attack", () => {
    const probe = vanillaProbeWhere(
      (definition) => definition.affiliation === "alpha" && definition.defense >= 2,
    );
    const game = Spec.fromFixture({
      playerOne: { contender: WAR_LEGION_COMMANDER, health: 31, clash: [probe, probe] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const [first, second] = game.instances(probe, "player-one");
    if (first === undefined || second === undefined) throw new Error("Expected two probes");
    const handBefore = p1.handCount();
    p1.attack(first, p2.contender());
    game.clashToDamage();
    drainChoices(game, "no");
    p1.attack(second, p2.contender());
    // 31 health is above the printed {30} threshold: the granting static is
    // inactive (rule 301.3), so no draw.
    expect(p1.handCount()).toBe(handBefore);
  });

  it("{10} statics: Clash tokens you control get +1/+0 and Breakthrough at 10 or less health", () => {
    const game = Spec.fromFixture({
      playerOne: {
        contender: WAR_LEGION_COMMANDER,
        health: 10,
        hand: [WAR_STRIFE_BRINGER],
        resource: [WAR_STRIFE_BRINGER, WAR_STRIFE_BRINGER, WAR_STRIFE_BRINGER, WAR_STRIFE_BRINGER],
      },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    // War, Strife Bringer's Enter creates two 1/1 War Minion Clash tokens.
    p1.play(WAR_STRIFE_BRINGER);
    resolvePlay(sweepOf(game), "no");
    const minions = Object.values(game.state.cards).filter(
      (card) => card.isToken && card.controller === "player-one" && card.zone === "clash",
    );
    expect(minions).toHaveLength(2);
    for (const minion of minions) {
      expect(p1.atk(minion)).toBe(2); // printed 1 + the {10} static's +1/+0
      expect(p1.dfn(minion)).toBe(1);
      expect(effectiveKeywords(game.state, minion.instanceId)).toContain("breakthrough");
    }
    void p2;
  });

  it("{10} statics sleep above 10 health: tokens keep their printed 1/1 without Breakthrough", () => {
    const game = Spec.fromFixture({
      playerOne: {
        contender: WAR_LEGION_COMMANDER,
        hand: [WAR_STRIFE_BRINGER],
        resource: [WAR_STRIFE_BRINGER, WAR_STRIFE_BRINGER, WAR_STRIFE_BRINGER, WAR_STRIFE_BRINGER],
      },
    });
    const p1 = game.playerOne;
    p1.play(WAR_STRIFE_BRINGER);
    resolvePlay(sweepOf(game), "no");
    const minions = Object.values(game.state.cards).filter(
      (card) => card.isToken && card.controller === "player-one" && card.zone === "clash",
    );
    expect(minions).toHaveLength(2);
    for (const minion of minions) {
      expect(p1.atk(minion)).toBe(1); // printed 1: the {10} static is asleep
      expect(p1.dfn(minion)).toBe(1);
      expect(effectiveKeywords(game.state, minion.instanceId)).not.toContain("breakthrough");
    }
  });
});

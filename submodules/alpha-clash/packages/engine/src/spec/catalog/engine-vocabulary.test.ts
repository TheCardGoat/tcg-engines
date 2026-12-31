import { describe, expect, it } from "vite-plus/test";
import type {
  AcAbility,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcEffect,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import type { MatchState } from "../../types.ts";
import { drainChoices, type Sweep } from "./helpers.ts";

/**
 * Engine capability specs for the Contender-authoring vocabulary:
 *
 * 1. Paid triggered abilities (rule 603.5) — engage/resource/discard-self
 *    costs paid when the trigger resolves; optional paid triggers pay on
 *    acceptance only ("You may engage your Contender. If you do, draw one
 *    card.").
 * 2. Contender damage-received triggers — `contenderDamaged` fires from the
 *    clash and non-clash damage paths with the damage kind.
 * 3. Attacks-declared-this-turn — a per-player counter incremented at
 *    declaration (rule 504.1), reset on turn change, read by the
 *    `attacksDeclaredThisTurn` condition; plus the `activePhase` gate for
 *    "... is defeated during a Primary Phase".
 *
 * Synthetic definitions stand in for authored cards (the engine proves the
 * vocabulary; the card batches compose it).
 */

/** Pass response windows open without answering any pending choices. */
function resolveWindows(sweep: Sweep): void {
  const { game, p1, p2 } = sweep;
  let guard = 0;
  while (game.state.responseWindow !== null && guard < 8) {
    guard += 1;
    if (game.state.responseWindow.openFor === p2.playerId) p2.passRound();
    else p1.passRound();
  }
}

function contenderWith(
  id: string,
  name: string,
  abilities: readonly AcAbility[],
  health = 25,
): AcContenderCard {
  return {
    id,
    name,
    colors: ["red"],
    cardType: "contender",
    affiliation: "alpha",
    health,
    attack: 1,
    defense: 0,
    abilities,
  };
}

function clashWith(
  id: string,
  name: string,
  abilities: readonly AcAbility[],
  attack = 3,
  defense = 4,
): AcClashCard {
  return {
    id,
    name,
    colors: ["red"],
    cardType: "clash",
    affiliation: "alpha",
    cost: { total: 0 },
    attack,
    defense,
    abilities,
  };
}

function basicAction(id: string, name: string, effects: readonly AcEffect[]): AcActionCard {
  return {
    id,
    name,
    colors: ["red"],
    cardType: "action",
    subtype: "basic",
    cost: { total: 0 },
    effects,
  };
}

const ENGAGE_DRAW: readonly AcEffect[] = [{ type: "draw", controller: "friendly", amount: 1 }];

const OPTIONAL_ENGAGER = contenderWith("spec-engage-optional", "Spec Engage Optional", [
  {
    kind: "triggered",
    text: "At the start of your turn, you may engage this card. If you do, draw one card.",
    trigger: { event: "startOfTurn" },
    optional: true,
    cost: { kind: "engage", target: { type: "self" } },
    effects: ENGAGE_DRAW,
  },
]);

const MANDATORY_ENGAGER = contenderWith("spec-engage-mandatory", "Spec Engage Mandatory", [
  {
    kind: "triggered",
    text: "At the start of your turn, engage this card. If you do, draw one card.",
    trigger: { event: "startOfTurn" },
    cost: { kind: "engage", target: { type: "self" } },
    effects: ENGAGE_DRAW,
  },
]);

describe("triggered abilities pay engage costs (rule 603.5)", () => {
  it("an optional engage-cost trigger pays on acceptance: ready becomes engaged, then the effects resolve", () => {
    const game = Spec.fromFixture({ playerOne: { contender: OPTIONAL_ENGAGER } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const contender = p1.contender();
    expect(contender.ready).toBe(true);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    // P1's turn-5 start-of-turn trigger waits as an optional choice; the
    // payment is deferred to the acceptance.
    expect(game.state.pendingChoices).toHaveLength(1);
    const choice = game.state.pendingChoices[0];
    if (choice.kind !== "option") throw new Error("Expected an option choice");
    expect(choice.cost).toEqual({ kind: "engage", target: { type: "self" } });
    const handAtChoice = p1.handCount(); // Start triggers precede the Ready and Draw Steps.
    drainChoices(game, "yes");
    expect(contender.ready).toBe(true); // The cost is paid before the Ready Step readies it.
    expect(
      game.state.moveLog.some((entry) => entry.message.includes("engages to pay the trigger cost")),
    ).toBe(true);
    expect(p1.handCount()).toBe(handAtChoice + 2); // Trigger draw, then normal Expansion draw.
  });

  it("declining an optional engage-cost trigger never pays the cost", () => {
    const game = Spec.fromFixture({ playerOne: { contender: OPTIONAL_ENGAGER } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const contender = p1.contender();
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    expect(game.state.pendingChoices).toHaveLength(1);
    const handAtChoice = p1.handCount();
    drainChoices(game, "no");
    expect(contender.ready).toBe(true); // nothing engaged the Contender
    expect(p1.handCount()).toBe(handAtChoice + 1); // Only the normal Expansion draw.
  });

  it("a mandatory engage-cost trigger pays when the trigger resolves", () => {
    const game = Spec.fromFixture({ playerOne: { contender: MANDATORY_ENGAGER } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const contender = p1.contender();
    p1.endTurn();
    p2.turn("skip");
    const handBefore = p1.handCount();
    p2.endTurn(); // P1's turn starts: the trigger pays and draws immediately
    expect(game.state.pendingChoices).toHaveLength(0);
    // The cost payment is visible in the log and funded the extra draw.
    expect(
      game.state.moveLog.some(
        (entry) => entry.type === "ability.cost" && entry.message.includes("engages to pay"),
      ),
    ).toBe(true);
    expect(p1.handCount()).toBe(handBefore + 2); // turn draw plus trigger draw
    // Start-of-turn triggers resolve before the Ready Step (502.2), which
    // legitimately re-readies the Contender after the trigger engaged it.
    expect(contender.ready).toBe(true);
  });

  it("an unpayable engage cost skips the trigger's effects", () => {
    const game = Spec.fromFixture({ playerOne: { contender: MANDATORY_ENGAGER } });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const contender = p1.contender();
    const warden = p2.contender();
    // Attacking engages the Contender; start-of-turn triggers resolve before
    // the Ready Step (502.2), so the cost is unpayable when the trigger fires.
    p1.attack(contender, warden);
    game.clashToDamage();
    drainChoices(game, "no");
    expect(contender.ready).toBe(false);
    p1.endTurn();
    p2.turn("skip");
    const handBefore = p1.handCount();
    p2.endTurn();
    expect(game.state.pendingChoices).toHaveLength(0); // effects were skipped
    expect(p1.handCount()).toBe(handBefore + 1); // only the turn's draw
    expect(contender.ready).toBe(true); // the Ready Step still readied it
  });

  it("an unpayable optional engage-cost trigger offers no impossible choice", () => {
    // The defeat trigger fires during the Primary Phase — after the Ready
    // Step — so its engage cost cannot be paid (115.2, 605.2b).
    const defeatEngager = contenderWith("spec-defeat-engager", "Spec Defeat Engager", [
      {
        kind: "triggered",
        text: "When a Clash card an opponent controls is defeated, you may engage this card. If you do, draw one card.",
        trigger: { event: "defeated" },
        observer: { controller: "opponent" },
        optional: true,
        cost: { kind: "engage", target: { type: "self" } },
        effects: ENGAGE_DRAW,
      },
    ]);
    const victim = clashWith("spec-victim", "Spec Victim", [], 1, 2);
    const smite = basicAction("spec-smiter", "Spec Smiter", [
      {
        type: "dealDamage",
        target: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
        amount: 5,
        damageType: "clash",
      },
    ]);
    const game = Spec.fromFixture({
      definitions: [defeatEngager, victim, smite],
      playerOne: { contender: defeatEngager, hand: [smite] },
      playerTwo: { clash: [victim] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const contender = p1.contender();
    const warden = p2.contender();
    // Attacking engages the Contender; back in Primary it stays engaged.
    p1.attack(contender, warden);
    game.clashToDamage();
    drainChoices(game, "no");
    expect(contender.ready).toBe(false);
    p1.play(smite);
    const handAfterPlay = p1.handCount();
    resolveWindows({ game, p1, p2 });
    expect(game.inst(victim).zone).toBe("oblivion");
    expect(game.state.pendingChoices).toHaveLength(0);
    expect(p1.handCount()).toBe(handAfterPlay); // no draw
    expect(contender.ready).toBe(false); // and nothing was engaged
  });

  it("a discard-self trigger cost sends the source to Oblivion before the effects", () => {
    const sacrificer = clashWith("spec-sacrificer", "Spec Sacrificer", [
      {
        kind: "triggered",
        text: "At the start of your turn, discard this card. If you do, draw one card.",
        trigger: { event: "startOfTurn" },
        cost: { kind: "discardSelf" },
        effects: ENGAGE_DRAW,
      },
    ]);
    const game = Spec.fromFixture({
      definitions: [sacrificer],
      playerOne: { clash: [sacrificer] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    p1.endTurn();
    p2.turn("skip");
    const handBefore = p1.handCount();
    p2.endTurn();
    const card = game.inst(sacrificer);
    expect(card.zone).toBe("oblivion"); // the cost discarded the source
    expect(game.state.discardedThisTurn[p1.playerId]).toBe(1);
    expect(p1.handCount()).toBe(handBefore + 2); // turn draw plus trigger draw
  });
});

const DAMAGED_CONTENDER = contenderWith(
  "spec-damaged",
  "Spec Damaged",
  [
    {
      kind: "triggered",
      text: "Whenever non-clash damage is dealt to this Contender, draw one card.",
      trigger: { event: "contenderDamaged", combatKind: "non-clash" },
      effects: ENGAGE_DRAW,
    },
    {
      kind: "triggered",
      text: "Whenever this Contender takes clash damage, it gains one health.",
      trigger: { event: "contenderDamaged", combatKind: "clash" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
  ],
  30,
);

describe("contenderDamaged triggers", () => {
  it("fires with combatKind non-clash from the effect damage path; kind-gated triggers match", () => {
    const smite = basicAction("spec-smite", "Spec Smite", [
      {
        type: "dealDamage",
        target: { type: "contender", controller: "opponent" },
        amount: 2,
        damageType: "non-clash",
      },
    ]);
    const game = Spec.fromFixture({
      definitions: [DAMAGED_CONTENDER, smite],
      playerOne: { hand: [smite] },
      playerTwo: { contender: DAMAGED_CONTENDER },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const handBefore = p2.handCount();
    p1.play(smite);
    resolveWindows({ game, p1, p2 });
    expect(p2.health()).toBe(28); // 2 excess over defense 0
    expect(p2.handCount()).toBe(handBefore + 1); // only the non-clash trigger drew
  });

  it("fires with combatKind clash from the clash damage step; kind-gated triggers match", () => {
    const attacker = clashWith("spec-attacker", "Spec Attacker", [], 4, 4);
    const game = Spec.fromFixture({
      definitions: [DAMAGED_CONTENDER, attacker],
      playerOne: { clash: [attacker] },
      playerTwo: { contender: DAMAGED_CONTENDER },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const handBefore = p2.handCount();
    p1.attack(game.inst(attacker), p2.contender());
    game.clashToDamage();
    drainChoices(game, "no");
    expect(p2.health()).toBe(27); // 30 - 4 clash damage, +1 from the clash trigger
    expect(p2.handCount()).toBe(handBefore); // the non-clash trigger stayed quiet
  });
});

function warbringer(): AcClashCard {
  return clashWith("spec-warbringer", "Spec Warbringer", [
    {
      kind: "triggered",
      text: "Trigger - Attack: If this is the second attack you have declared this turn, draw one card.",
      trigger: { event: "attackDeclared" },
      condition: {
        type: "allOf",
        conditions: [
          { type: "isAttacker" },
          {
            type: "attacksDeclaredThisTurn",
            controller: "friendly",
            comparison: { operator: "eq", value: 2 },
          },
        ],
      },
      effects: ENGAGE_DRAW,
    },
  ]);
}

describe("attacks declared this turn", () => {
  it("the second attack in a turn satisfies attacksDeclaredThisTurn; the first does not", () => {
    const warrior = warbringer();
    const game = Spec.fromFixture({
      definitions: [warrior],
      playerOne: { clash: [warrior, warrior] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const [first, second] = game.instances(warrior);
    const handBefore = p1.handCount();

    // First attack of the turn: the counter reads 1 and the trigger stays quiet.
    p1.attack(first, p2.contender());
    game.clashToDamage();
    drainChoices(game, "no");
    expect(game.state.attacksDeclaredByPlayer[p1.playerId]).toBe(1);
    expect(p1.handCount()).toBe(handBefore);

    // Second attack of the same turn: the counter reads 2, the trigger fires,
    // and applyCommand drains it at the command boundary (one draw).
    p1.attack(second, p2.contender());
    expect(game.state.attacksDeclaredByPlayer[p1.playerId]).toBe(2);
    expect(p1.handCount()).toBe(handBefore + 1);
  });

  it("the counter resets on turn change and survives state serialization", () => {
    const warrior = warbringer();
    const game = Spec.fromFixture({
      definitions: [warrior],
      playerOne: { clash: [warrior] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const attacker = game.inst(warrior);
    const handBefore = p1.handCount();

    p1.attack(attacker, p2.contender());
    game.clashToDamage();
    drainChoices(game, "no");
    expect(game.state.attacksDeclaredByPlayer[p1.playerId]).toBe(1);
    expect(p1.handCount()).toBe(handBefore); // no draw from a first attack

    // The counter is plain serializable state: it round-trips.
    const restored = JSON.parse(JSON.stringify(game.state)) as MatchState;
    expect(restored.attacksDeclaredByPlayer).toEqual({ "player-one": 1, "player-two": 0 });

    // Next turn the counter is back to zero, so a fresh attack reads 1 again.
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    expect(game.state.attacksDeclaredByPlayer[p1.playerId]).toBe(0);
    const handAfterDraw = p1.handCount();
    p1.turn("skip"); // pass the Resource Step into Primary
    p1.attack(attacker, p2.contender());
    expect(game.state.attacksDeclaredByPlayer[p1.playerId]).toBe(1);
    expect(p1.handCount()).toBe(handAfterDraw); // no draw: still the first attack
  });
});

const CONQUEST_STYLE = contenderWith("spec-conquest", "Spec Conquest", [
  {
    kind: "triggered",
    text:
      "When a Clash card an opponent controls is defeated during a Primary Phase, " +
      "you may engage this card. If you do, draw one card.",
    trigger: { event: "defeated" },
    observer: { controller: "opponent" },
    condition: { type: "activePhase", name: "primary" },
    optional: true,
    cost: { kind: "engage", target: { type: "self" } },
    effects: ENGAGE_DRAW,
  },
]);

function opponentDefeatVictim(): AcClashCard {
  return clashWith("spec-victim", "Spec Victim", [], 1, 2);
}

describe("activePhase gate for defeat triggers", () => {
  it("a defeat during the Primary Phase opens the paid optional trigger", () => {
    const victim = opponentDefeatVictim();
    const smite = basicAction("spec-smiter", "Spec Smiter", [
      {
        type: "dealDamage",
        target: {
          type: "card",
          controller: "opponent",
          cardTypes: ["clash"],
          zones: ["clash"],
        },
        amount: 5,
        damageType: "clash",
      },
    ]);
    const game = Spec.fromFixture({
      definitions: [CONQUEST_STYLE, victim, smite],
      playerOne: { contender: CONQUEST_STYLE, hand: [smite] },
      playerTwo: { clash: [victim] },
    });
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const handBefore = p1.handCount();
    p1.play(smite);
    // Pass the response windows only: the paid optional trigger's choice must
    // still be pending when the play resolves.
    resolveWindows({ game, p1, p2 });
    // The victim is defeated by state-based actions while the phase is Primary.
    expect(game.inst(victim).zone).toBe("oblivion"); // The pending trigger belongs to an observer.
    expect(game.state.pendingChoices).toHaveLength(1);
    const handAtChoice = p1.handCount(); // the smite left the hand
    drainChoices(game, "yes");
    expect(game.inst(victim).zone).toBe("oblivion");
    expect(p1.contender().ready).toBe(false); // the engage cost was paid
    expect(p1.handCount()).toBe(handAtChoice + 1);
    expect(handAtChoice).toBe(handBefore - 1);
  });

  it("a defeat during the Clash Phase stays quiet under a Primary-Phase gate", () => {
    const victim = opponentDefeatVictim();
    const attacker = clashWith("spec-attacker", "Spec Attacker", [], 5, 4);
    const game = Spec.fromFixture({
      definitions: [CONQUEST_STYLE, victim, attacker],
      playerOne: { contender: CONQUEST_STYLE, clash: [attacker] },
      playerTwo: { clash: [{ card: victim, ready: false }] },
    });
    const p1 = game.playerOne;
    const handBefore = p1.handCount();
    p1.attack(game.inst(attacker), game.inst(victim));
    game.clashToDamage();
    drainChoices(game, "no");
    expect(game.inst(victim).zone).toBe("oblivion"); // defeated during the clash...
    expect(game.state.pendingChoices).toHaveLength(0); // ...so the gate kept it quiet
    expect(p1.contender().ready).toBe(true);
    expect(p1.handCount()).toBe(handBefore);
  });
});

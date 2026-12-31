import type { CardEffect, UnitCard } from "@tcg/gundam-types";
import { describe, expect, it } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockBase,
  createMockCommand,
  createMockPilot,
  createMockUnit,
  expectFailure,
  expectSuccess,
} from "@tcg/gundam-engine";
import { passTurnThroughPublicMoves } from "./legal-gameplay-test-helpers.ts";

function damageCommand(owner: "friendly" | "opponent", amount: number) {
  return createMockCommand({
    level: 0,
    cost: 0,
    effects: [
      {
        type: "command",
        activation: { timing: ["main"] },
        directives: [
          {
            action: {
              action: "dealDamage",
              amount,
              target: { owner, cardType: "unit", count: 1 },
            },
          },
        ],
        sourceText: `Choose 1 ${owner} Unit. Deal ${amount} damage to it.`,
      },
    ] as CardEffect[],
  });
}

/** Exercise the Blocker keyword through an ordinary attack and declareBlock move. */
export function expectBlockerAbility(
  card: UnitCard,
  options: { friendlyCompanions?: readonly UnitCard[] } = {},
): void {
  const attacker = createMockUnit({ name: "Attacker", ap: 1, hp: 6 });
  const originalTarget = createMockUnit({ name: "Original Target", ap: 1, hp: 5 });
  const engine = GundamTestEngine.create(
    { play: [attacker] },
    {
      play: [
        { card: originalTarget, exhausted: true },
        card,
        ...(options.friendlyCompanions ?? []),
      ],
    },
  );
  const p1 = engine.asPlayer(PLAYER_ONE);
  const p2 = engine.asPlayer(PLAYER_TWO);
  const attackerId = p1.getCardsInZone("battleArea")[0]!;
  const [originalTargetId, blockerId] = p2.getCardsInZone("battleArea");

  expectSuccess(p1.enterBattle(attackerId, originalTargetId!));
  expectSuccess(p2.declareBlock(blockerId!));

  expect(p1.getBoardView().pendingCombat).toMatchObject({
    blockerId,
    stage: "blocker-declared",
  });
  expect(p2.isExhausted(blockerId!)).toBe(true);
  expect(p2.getDamage(originalTargetId!)).toBe(0);

  const restedEngine = GundamTestEngine.create(
    { play: [attacker] },
    {
      play: [
        { card: originalTarget, exhausted: true },
        { card, exhausted: true },
        ...(options.friendlyCompanions ?? []),
      ],
    },
  );
  const restedAttacker = restedEngine.asPlayer(PLAYER_ONE);
  const restedDefender = restedEngine.asPlayer(PLAYER_TWO);
  const restedAttackerId = restedAttacker.getCardsInZone("battleArea")[0]!;
  const [restedTargetId, restedBlockerId] = restedDefender.getCardsInZone("battleArea");

  expectSuccess(restedAttacker.enterBattle(restedAttackerId, restedTargetId!));
  expectFailure(restedDefender.declareBlock(restedBlockerId!), "CANNOT_BLOCK");
  expect(restedAttacker.getBoardView().pendingCombat).toMatchObject({ target: restedTargetId });
}

/** Exercise Breach and prove the printed value is dealt to the enemy Base. */
export function expectBreachAbility(card: UnitCard, amount: number): void {
  const defender = createMockUnit({ name: "Breach Defender", ap: 0, hp: 1 });
  const base = createMockBase({ name: "Breach Base", hp: amount + 2 });
  const engine = GundamTestEngine.create(
    { play: [card] },
    { play: [{ card: defender, exhausted: true }], baseSection: [base] },
  );
  const p1 = engine.asPlayer(PLAYER_ONE);
  const p2 = engine.asPlayer(PLAYER_TWO);
  const attackerId = p1.getCardsInZone("battleArea")[0]!;
  const defenderId = p2.getCardsInZone("battleArea")[0]!;
  const baseId = p2.getCardsInZone("baseSection")[0]!;

  expectSuccess(p1.enterBattle(attackerId, defenderId));
  expectSuccess(p2.passBlock());
  expectSuccess(p2.passBattleAction());
  expectSuccess(p1.passBattleAction());

  expect(p2.getCardZone(defenderId)).toBe(`trash:${PLAYER_TWO}`);
  expect(p2.getDamage(baseId)).toBe(amount);

  const sturdyDefender = createMockUnit({
    name: "Sturdy Defender",
    ap: 0,
    hp: Math.max(card.ap + 1, 2),
  });
  const untouchedBase = createMockBase({ name: "Untouched Base", hp: amount + 2 });
  const noDestroyEngine = GundamTestEngine.create(
    { play: [card] },
    { play: [{ card: sturdyDefender, exhausted: true }], baseSection: [untouchedBase] },
  );
  const noDestroyP1 = noDestroyEngine.asPlayer(PLAYER_ONE);
  const noDestroyP2 = noDestroyEngine.asPlayer(PLAYER_TWO);
  const noDestroyAttackerId = noDestroyP1.getCardsInZone("battleArea")[0]!;
  const noDestroyDefenderId = noDestroyP2.getCardsInZone("battleArea")[0]!;
  const untouchedBaseId = noDestroyP2.getCardsInZone("baseSection")[0]!;

  expectSuccess(noDestroyP1.enterBattle(noDestroyAttackerId, noDestroyDefenderId));
  expectSuccess(noDestroyP2.passBlock());
  expectSuccess(noDestroyP2.passBattleAction());
  expectSuccess(noDestroyP1.passBattleAction());

  expect(noDestroyP2.getCardZone(noDestroyDefenderId)).toBe(`battleArea:${PLAYER_TWO}`);
  expect(noDestroyP2.getDamage(untouchedBaseId)).toBe(0);
}

/** Exercise Repair at the controller's End Phase and not the opponent's End Phase. */
export function expectRepairAbility(card: UnitCard, amount: number): void {
  const friendlyDamage = damageCommand("friendly", amount + 1);
  const engine = GundamTestEngine.create(
    { hand: [friendlyDamage], play: [card], deck: 5 },
    { deck: 5 },
  );
  const p1 = engine.asPlayer(PLAYER_ONE);
  const cardId = p1.getCardsInZone("battleArea")[0]!;

  expectSuccess(p1.playCommand(friendlyDamage));
  expectSuccess(p1.resolveEffect({ targets: [cardId] }));
  expect(p1.getDamage(cardId)).toBe(amount + 1);
  passTurnThroughPublicMoves(engine, PLAYER_ONE);
  expect(p1.getDamage(cardId)).toBe(1);

  const opponentDamage = damageCommand("opponent", amount + 1);
  const opponentTurnEngine = GundamTestEngine.create(
    { play: [card], deck: 5 },
    { hand: [opponentDamage], deck: 5 },
    { initialActivePlayer: PLAYER_TWO },
  );
  const opponentTurnP1 = opponentTurnEngine.asPlayer(PLAYER_ONE);
  const opponentTurnP2 = opponentTurnEngine.asPlayer(PLAYER_TWO);
  const opponentTurnCardId = opponentTurnP1.getCardsInZone("battleArea")[0]!;

  expectSuccess(opponentTurnP2.playCommand(opponentDamage));
  expectSuccess(opponentTurnP2.resolveEffect({ targets: [opponentTurnCardId] }));
  passTurnThroughPublicMoves(opponentTurnEngine, PLAYER_TWO);
  expect(opponentTurnP1.getDamage(opponentTurnCardId)).toBe(amount + 1);
}

/** Exercise Support through useSupport and prove its rest cost and exact AP bonus. */
export function expectSupportAbility(card: UnitCard, amount: number): void {
  const firstAlly = createMockUnit({ name: "First Ally", ap: 3, hp: 5 });
  const secondAlly = createMockUnit({ name: "Second Ally", ap: 4, hp: 5 });
  const engine = GundamTestEngine.create({ play: [card, firstAlly, secondAlly] });
  const p1 = engine.asPlayer(PLAYER_ONE);
  const [supporterId, firstAllyId, secondAllyId] = p1.getCardsInZone("battleArea");

  expectSuccess(p1.useSupport(supporterId!, firstAllyId!));
  expect(p1.isExhausted(supporterId!)).toBe(true);
  expect(p1.getVisibleCard(firstAllyId!)?.effectiveAp).toBe(3 + amount);
  expect(p1.getVisibleCard(secondAllyId!)?.effectiveAp).toBe(4);

  const selfTargetEngine = GundamTestEngine.create({ play: [card, firstAlly] });
  const selfTargetP1 = selfTargetEngine.asPlayer(PLAYER_ONE);
  const selfTargetSupporterId = selfTargetP1.getCardsInZone("battleArea")[0]!;

  expectFailure(
    selfTargetP1.useSupport(selfTargetSupporterId, selfTargetSupporterId),
    "ILLEGAL_TARGET",
  );
  expect(selfTargetP1.isExhausted(selfTargetSupporterId)).toBe(false);
}

export function expectHighManeuverAbility(card: UnitCard): void {
  const blocker = createMockUnit({
    name: "Enemy Blocker",
    keywordEffects: [{ keyword: "Blocker" }],
  });
  const engine = GundamTestEngine.create({ play: [card] }, { play: [blocker] });
  const p1 = engine.asPlayer(PLAYER_ONE);
  const p2 = engine.asPlayer(PLAYER_TWO);
  const attackerId = p1.getCardsInZone("battleArea")[0]!;
  const blockerId = p2.getCardsInZone("battleArea")[0]!;

  expectSuccess(p1.enterBattle(attackerId, "direct"));
  expectFailure(p2.declareBlock(blockerId), "CANNOT_BLOCK_HIGH_MANEUVER");

  expect(p2.isExhausted(blockerId)).toBe(false);
}

export function expectSuppressionAbility(
  card: UnitCard,
  options: { friendlyCompanions?: readonly UnitCard[] } = {},
): void {
  const engine = GundamTestEngine.create(
    { play: [card, ...(options.friendlyCompanions ?? [])] },
    {
      shieldArea: [
        createMockUnit({ name: "First Shield" }),
        createMockUnit({ name: "Second Shield" }),
      ],
    },
  );
  const p1 = engine.asPlayer(PLAYER_ONE);
  const p2 = engine.asPlayer(PLAYER_TWO);
  const attackerId = p1.getCardsInZone("battleArea")[0]!;

  expectSuccess(p1.enterBattle(attackerId, "direct"));
  expectSuccess(p2.passBlock());
  expectSuccess(p2.passBattleAction());
  expectSuccess(p1.passBattleAction());

  expect(p2.getCardsInZone("shieldArea")).toHaveLength(0);
  expect(p2.getCardsInZone("trash")).toHaveLength(2);
}

/** A second friendly Unit with the specified trait grants Blocker only while present. */
export function testCompanionBlocker(card: UnitCard, trait: string) {
  const other = () => createMockUnit({ traits: [trait], hp: 1, ap: 0 });
  function setup(companions: UnitCard[], enemyTrait = false) {
    const attacker = createMockUnit({ ap: 1, hp: 6, traits: enemyTrait ? [trait] : [] });
    const engine = GundamTestEngine.create({ play: [attacker] }, { play: [card, ...companions] });
    const p1 = engine.asPlayer(PLAYER_ONE),
      p2 = engine.asPlayer(PLAYER_TWO);
    expectSuccess(p1.enterBattle(attacker, "direct"));
    return p2;
  }
  it("blocks an attack on another Unit only when active", () => {
    expectBlockerAbility(card, { friendlyCompanions: [other()] });
  });
  it("can intercept a direct attack after deployment", () => {
    const attacker = createMockUnit({ ap: 1, hp: 6 });
    const game = GundamTestEngine.create(
      {
        hand: [card],
        play: [other()],
        resourceArea: activeResources(Math.max(card.level, card.cost)),
        deck: 5,
      },
      { play: [attacker], deck: 5 },
    );
    const p1 = game.asPlayer(PLAYER_ONE),
      p2 = game.asPlayer(PLAYER_TWO);
    expectSuccess(p1.deployUnit(card));
    expect(p1.getCardZone(card)).toBe(`battleArea:${PLAYER_ONE}`);
    passTurnThroughPublicMoves(game, PLAYER_ONE);
    expectSuccess(p2.enterBattle(attacker, "direct"));
    expectSuccess(p1.declareBlock(card));
    expect(p1.isExhausted(card)).toBe(true);
  });
  it("does not count its own matching trait", () => {
    const p2 = setup([]);
    expectFailure(p2.declareBlock(card), "CANNOT_BLOCK_DIRECT");
    expect(p2.isExhausted(card)).toBe(false);
  });
  it("ignores an enemy with the trait", () => {
    expectFailure(setup([], true).declareBlock(card), "CANNOT_BLOCK_DIRECT");
  });
  it("ignores a friendly Unit without the trait", () => {
    expectFailure(
      setup([createMockUnit({ traits: ["other"] })]).declareBlock(card),
      "CANNOT_BLOCK_DIRECT",
    );
  });
  it("loses Blocker when the last eligible companion leaves play", () => {
    const first = createMockUnit({ ap: 1, hp: 4 }),
      second = createMockUnit({ ap: 1, hp: 4 }),
      ally = other();
    const game = GundamTestEngine.create(
      { play: [first, second] },
      { play: [card, { card: ally, exhausted: true }] },
    );
    const p1 = game.asPlayer(PLAYER_ONE),
      p2 = game.asPlayer(PLAYER_TWO);
    expectSuccess(p1.enterBattle(first, p2.getCardsInZone("battleArea")[1]!));
    expectSuccess(p2.passBlock());
    expectSuccess(p2.passBattleAction());
    expectSuccess(p1.passBattleAction());
    expect(p2.getCardZone(ally)).toBe(`trash:${PLAYER_TWO}`);
    expectSuccess(p1.enterBattle(second, "direct"));
    expectFailure(p2.declareBlock(card), "CANNOT_BLOCK_DIRECT");
  });
}

/** Q490–Q492 and Q523. Re-evaluating the keyword must not undo the block. */
export function expectEstablishedBlock(
  card: UnitCard,
  requirement: { enemyCount: 3 } | { companion: string } | { pilot: string },
) {
  const pilot = createMockPilot({
    traits: "pilot" in requirement ? [requirement.pilot] : [],
    apBonus: 0,
    hpBonus: 0,
  });
  const companion = createMockUnit({
    traits: "companion" in requirement ? [requirement.companion] : [],
  });
  const attacker = createMockUnit({ hp: 8, ap: 1 });
  const remove = createMockCommand({
    level: 0,
    cost: 0,
    effects: [
      {
        type: "command",
        activation: { timing: ["action"] },
        directives: [
          {
            action: {
              action: "destroy",
              target: {
                owner: "enemyCount" in requirement ? "opponent" : "friendly",
                cardType: "pilot" in requirement ? "pilot" : "unit",
                count: 1,
              },
            },
          },
        ],
        sourceText: "Destroy a chosen card.",
      },
    ],
  });
  const engine = GundamTestEngine.create(
    {
      hand: [remove, pilot],
      resourceArea: activeResources(1),
      deck: 6,
      play: [card, companion],
    },
    { play: [attacker, createMockUnit(), createMockUnit()], deck: 6 },
  );
  const p1 = engine.asPlayer(PLAYER_ONE),
    p2 = engine.asPlayer(PLAYER_TWO);
  if ("pilot" in requirement) expectSuccess(p1.assignPilot(pilot, card));
  passTurnThroughPublicMoves(engine, PLAYER_ONE);
  const lostId =
    "enemyCount" in requirement
      ? p2.getCardsInZone("battleArea")[2]!
      : "pilot" in requirement
        ? p1.getPilotId(card)!
        : p1.getCardsInZone("battleArea")[1]!;
  expectSuccess(p2.enterBattle(attacker, "direct"));
  expect(p1.getVisibleCard(card)?.keywords).toContain("Blocker");
  expectSuccess(p1.declareBlock(card));
  expectSuccess(p1.playCommand(remove));
  expectSuccess(p1.resolveEffect({ targets: [lostId] }));
  expect(p1.getCardZone(lostId)).toBe(
    `trash:${"enemyCount" in requirement ? PLAYER_TWO : PLAYER_ONE}`,
  );
  expect(p1.getVisibleCard(card)?.keywords).toEqual([]);
  expectSuccess(p2.passBattleAction());
  expectSuccess(p1.passBattleAction());
  expect(p2.getDamage(attacker)).toBe(card.ap);
}

/** Check ordinary deployment and printed Link alternatives independently
 * of the keyword-specific fixtures, which start with a Unit already in play. */
export function describeKeywordDeployment(
  card: UnitCard,
  level: number,
  cost: number,
  ap: number,
  hp: number,
  links: readonly ({ name: string } | { trait: string })[],
) {
  describe("Deployment and Link", () => {
    function deploy() {
      const game = GundamTestEngine.create(
        {
          hand: [card],
          resourceArea: activeResources(level),
          deck: 4,
        },
        { shieldArea: [createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_ONE);
      const id = p.getHand()[0]!;
      expectSuccess(p.deployUnit(card));
      expect(p.getCardsInZone("resourceArea").filter((r) => p.isExhausted(r))).toHaveLength(cost);
      expect(p.getVisibleCard(id)).toMatchObject({ effectiveAp: ap, effectiveHp: hp });
      expect(p.isExhausted(id)).toBe(false);
      return p;
    }
    it("deploys for its stated cost and cannot attack immediately without a Link", () => {
      const p = deploy();
      expectFailure(p.enterBattle(card, "direct"), "CANNOT_ATTACK");
    });
    function withPilot(name: string, traits: string[]) {
      const pilot = createMockPilot({ name, traits, cost: 0, level: 0 });
      const game = GundamTestEngine.create(
        {
          hand: [card, pilot],
          resourceArea: activeResources(level),
          deck: 4,
        },
        { shieldArea: [createMockUnit()] },
      );
      const p = game.asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(card));
      expectSuccess(p.assignPilot(pilot, card));
      return p.enterBattle(card, "direct");
    }
    it("an unrelated Pilot is not sufficient", () => {
      expectFailure(withPilot("Unrelated Pilot", []), "CANNOT_ATTACK");
    });
    for (const requirement of links) {
      if ("trait" in requirement) {
        it(`can attack immediately after linking by the ${requirement.trait} trait`, () => {
          expectSuccess(withPilot("Matching trait", [requirement.trait]));
        });
      } else {
        it(`can attack immediately after linking with ${requirement.name}`, () => {
          expectSuccess(withPilot(requirement.name, []));
        });
      }
    }
  });
}

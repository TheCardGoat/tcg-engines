import type { BaseCard } from "@tcg/gundam-types";
import { describe, expect, it } from "vite-plus/test";
import {
  activeResources,
  createMockUnit,
  expectSuccess,
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
} from "@tcg/gundam-engine";

import { chooseSingleTarget } from "./target-choice-test-helpers.ts";

export function expectBaseBurstAndDeployAbilities(
  card: BaseCard,
  deployTarget?: "enemyUnit",
): void {
  function verifyDeployChoice(
    player: ReturnType<GundamTestEngine["asPlayer"]>,
    opponent: ReturnType<GundamTestEngine["asPlayer"]>,
  ) {
    if (deployTarget === "enemyUnit") {
      const legal = opponent.getCardsInZone("battleArea");
      chooseSingleTarget(player, opponent, legal, legal[0]!, player.getCardsInZone("battleArea"));
    }
    expect(player.getBoardView().pendingChoice).toBeFalsy();
  }
  const attacker = createMockUnit({ name: "Attacker", level: 1, ap: 1, hp: 4 });
  const friendlyBlueUnit = createMockUnit({
    name: "Friendly Blue G Generation Unit",
    color: "blue",
    traits: ["g generation"],
    hp: 4,
  });
  const friendlyWhiteUnit = createMockUnit({
    name: "Friendly White G Generation Unit",
    color: "white",
    traits: ["g generation"],
    hp: 4,
  });
  const enemyUnit = createMockUnit({
    name: "Enemy G Generation Unit",
    level: 2,
    color: "blue",
    traits: ["g generation"],
    hp: 4,
  });
  const burstEngine = GundamTestEngine.create(
    { play: [attacker, enemyUnit] },
    {
      play: [friendlyBlueUnit, { card: friendlyWhiteUnit, exhausted: true }],
      shieldArea: [card, createMockUnit({ name: "Remaining Shield" })],
    },
  );
  const attackerPlayer = burstEngine.asPlayer(PLAYER_ONE);
  const defendingPlayer = burstEngine.asPlayer(PLAYER_TWO);
  const attackerId = attackerPlayer.getCardsInZone("battleArea")[0]!;

  expectSuccess(attackerPlayer.enterBattle(attackerId, "direct"));
  expectSuccess(defendingPlayer.passBlock());
  expectSuccess(defendingPlayer.passBattleAction());
  expectSuccess(attackerPlayer.passBattleAction());
  const burst = defendingPlayer.getBoardView().pendingChoice;
  if (burst?.kind !== "optional") {
    throw new Error(`Expected ${card.cardNumber}'s visible Burst choice`);
  }
  const revealedId = burst.sourceCardId;
  expect(burst).toMatchObject({
    controllerId: PLAYER_TWO,
    prompt: "【Burst】Deploy this card.",
  });

  expectSuccess(
    defendingPlayer.resolveEffect({ optionalAnswers: { [burst.directiveIndex]: true } }),
  );
  verifyDeployChoice(defendingPlayer, attackerPlayer);

  expect(defendingPlayer.getCardZone(revealedId)).toBe(`baseSection:${PLAYER_TWO}`);
  expect(defendingPlayer.getBoardView().players[PLAYER_TWO]?.shieldCount).toBe(0);
  expect(defendingPlayer.getHand()).toHaveLength(1);

  const deployEngine = GundamTestEngine.create(
    {
      hand: [card],
      play: [friendlyBlueUnit, { card: friendlyWhiteUnit, exhausted: true }],
      shieldArea: [
        createMockUnit({ name: "First Shield" }),
        createMockUnit({ name: "Second Shield" }),
      ],
      resourceArea: activeResources(Math.max(card.level, card.cost)),
    },
    { play: [enemyUnit] },
  );
  const deployingPlayer = deployEngine.asPlayer(PLAYER_ONE);
  const baseId = deployingPlayer.getHand()[0]!;

  expectSuccess(deployingPlayer.deployBase(baseId));
  verifyDeployChoice(deployingPlayer, deployEngine.asPlayer(PLAYER_TWO));

  expect(deployingPlayer.getCardZone(baseId)).toBe(`baseSection:${PLAYER_ONE}`);
  expect(deployingPlayer.getBoardView().players[PLAYER_ONE]?.shieldCount).toBe(1);
  expect(deployingPlayer.getHand()).toHaveLength(1);
}

// Use this group for Bases whose Burst deploys the card and takes a Shield.
// Owners test any further Deploy instructions in their own scenarios.
export function describeBaseShield(card: BaseCard, deployTarget?: "enemyUnit") {
  describe("【Burst】Deploy this card.", () => {
    it("deploys on Burst and takes a Shield on both the owner's and the opponent's turn", () =>
      expectBaseBurstAndDeployAbilities(card, deployTarget));
    it("leaves the second Shield untouched if the owner declines", () => {
      const attacker = createMockUnit({ ap: 1 });
      const engine = GundamTestEngine.create(
        { play: [attacker] },
        { shieldArea: [card, createMockUnit()] },
      );
      const p1 = engine.asPlayer(PLAYER_ONE),
        p2 = engine.asPlayer(PLAYER_TWO);
      expectSuccess(p1.enterBattle(attacker, "direct"));
      expectSuccess(p2.passBlock());
      expectSuccess(p2.passBattleAction());
      expectSuccess(p1.passBattleAction());
      const choice = p2.getBoardView().pendingChoice;
      if (choice?.kind !== "optional") throw new Error("Missing Burst");
      expect(choice.controllerId).toBe(PLAYER_TWO);
      expectSuccess(p2.resolveEffect({ optionalAnswers: { [choice.directiveIndex]: false } }));
      expect(p2.getCardZone(choice.sourceCardId)).toBe(`trash:${PLAYER_TWO}`);
      expect(p2.shieldCount()).toBe(1);
      expect(p2.getHand()).toHaveLength(0);
      expect(p2.getBoardView().pendingChoice).toBeUndefined();
    });
  });
}

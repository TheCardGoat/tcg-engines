import { describe, expect, it } from "vite-plus/test";
import type { CardEffect } from "@tcg/gundam-types";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockBase,
  createMockUnit,
  expectSuccess,
} from "../../index.ts";

const damageEnemyBase: CardEffect = {
  type: "activated",
  activation: { timing: ["activate:main"] },
  directives: [
    {
      action: {
        action: "dealDamage",
        amount: 3,
        target: { owner: "opponent", cardType: "base", count: 1 },
      },
    },
  ],
  sourceText: "【Activate･Main】Deal 3 damage to 1 enemy Base.",
};

function setup(isToken: boolean) {
  const engine = GundamTestEngine.create(
    { play: [createMockUnit({ ap: 3, hp: 3, effects: [damageEnemyBase] })], deck: 5 },
    { baseSection: [{ card: createMockBase({ hp: 3 }), isToken }], deck: 5 },
  );
  const p1 = engine.asPlayer(PLAYER_ONE);
  const p2 = engine.asPlayer(PLAYER_TWO);
  return {
    engine,
    p1,
    p2,
    attackerId: p1.getCardsInZone("battleArea")[0]!,
    baseId: p2.getCardsInZone("baseSection")[0]!,
  };
}

function attackDirectly({ p1, p2, attackerId }: ReturnType<typeof setup>) {
  expectSuccess(p1.enterBattle(attackerId, "direct"));
  expectSuccess(p2.passBlock());
  expectSuccess(p2.passBattleAction());
  expectSuccess(p1.passBattleAction());
}

describe("Destroyed Base tokens leave the game (5-17-2-5)", () => {
  it("removes a Base token destroyed by battle damage instead of leaving it in the trash", () => {
    const game = setup(true);
    attackDirectly(game);

    expect(game.p2.getCardsInZone("baseSection")).toHaveLength(0);
    expect(game.p2.getCardsInZone("trash")).toHaveLength(0);
    expect(game.p2.getCardZone(game.baseId)).toBeUndefined();
  });

  it("removes a Base token destroyed by effect damage", () => {
    const game = setup(true);
    expectSuccess(game.p1.activateAbility(game.attackerId, 0));
    if (game.p1.getBoardView().pendingChoice) {
      expectSuccess(game.p1.resolveEffect({ targets: [game.baseId] }));
    }

    expect(game.p2.getCardsInZone("trash")).toHaveLength(0);
    expect(game.p2.getCardZone(game.baseId)).toBeUndefined();
  });

  it("still puts a regular Base destroyed by battle damage into its owner's trash", () => {
    const game = setup(false);
    attackDirectly(game);

    expect(game.p2.getCardsInZone("trash")).toEqual([game.baseId]);
  });
});

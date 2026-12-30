import { describe, expect, it } from "vite-plus/test";
import type { CardEffect } from "@tcg/gundam-types";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  expectSuccess,
} from "../../index.ts";

const hpWhileTrashHasCard: CardEffect = {
  type: "constant",
  activation: {
    timing: [],
    conditions: [
      { type: "cardInZone", owner: "friendly", zone: "trash", comparison: "gte", count: 1 },
    ],
  },
  directives: [
    {
      action: {
        action: "statModifier",
        stat: "hp",
        amount: 1,
        duration: "permanent",
        target: { owner: "self", cardType: "unit" },
      },
    },
  ],
  sourceText: "While there is a card in your trash, this Unit gets HP+1.",
};

function fight(defenderTrash: number) {
  const engine = GundamTestEngine.create(
    { play: [createMockUnit({ ap: 3, hp: 5 })] },
    {
      play: [
        { card: createMockUnit({ ap: 1, hp: 3, effects: [hpWhileTrashHasCard] }), exhausted: true },
      ],
      trash: Array.from({ length: defenderTrash }, () => createMockUnit({})),
    },
  );
  const p1 = engine.asPlayer(PLAYER_ONE);
  const p2 = engine.asPlayer(PLAYER_TWO);
  const attackerId = p1.getCardsInZone("battleArea")[0]!;
  const defenderId = p2.getCardsInZone("battleArea")[0]!;
  expectSuccess(p1.enterBattle(attackerId, defenderId));
  if (p2.getAvailableMoves().includes("passBlock")) expectSuccess(p2.passBlock());
  expectSuccess(p2.passBattleAction());
  expectSuccess(p1.passBattleAction());
  return { p2, defenderId };
}

describe("Battle destruction uses HP gained from a conditional constant effect", () => {
  it("keeps a Unit in play when its conditional HP exceeds the battle damage", () => {
    const { p2, defenderId } = fight(1);

    expect(p2.getCardZone(defenderId)).toBe(`battleArea:${PLAYER_TWO}`);
    expect(p2.getDamage(defenderId)).toBe(3);
  });

  it("destroys the same Unit when the condition is not met", () => {
    const { p2, defenderId } = fight(0);

    expect(p2.getCardZone(defenderId)).toBe(`trash:${PLAYER_TWO}`);
  });
});

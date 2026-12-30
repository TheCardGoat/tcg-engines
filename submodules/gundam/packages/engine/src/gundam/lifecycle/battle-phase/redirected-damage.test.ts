import { describe, expect, it } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  expectSuccess,
} from "../../../index.ts";

/** Player One attacks a Unit whose battle damage goes to another Unit of Player Two. */
function attackWithRedirect(options: { receiverHp: number; breach?: number }) {
  const attacker = createMockUnit({
    ap: 3,
    hp: 5,
    keywordEffects: options.breach ? [{ keyword: "Breach", value: options.breach }] : [],
  });
  const engine = GundamTestEngine.create(
    { play: [attacker], deck: 5 },
    {
      play: [
        { card: createMockUnit({ ap: 1, hp: 3 }), exhausted: true },
        createMockUnit({ ap: 0, hp: options.receiverHp }),
      ],
      shieldArea: [createMockUnit()],
      deck: 5,
    },
  );
  const p1 = engine.asPlayer(PLAYER_ONE);
  const p2 = engine.asPlayer(PLAYER_TWO);
  const attackerId = p1.getCardsInZone("battleArea")[0]!;
  const [targetId, receiverId] = p2.getCardsInZone("battleArea") as [string, string];
  engine.getG().continuousEffects.push({
    id: "redirect",
    sourceId: receiverId,
    targetId,
    payload: { kind: "battle-damage-redirect", redirectToId: receiverId },
    duration: "this-turn",
    createdAtTurn: 1,
  });

  expectSuccess(p1.enterBattle(attackerId, targetId));
  if (p2.getAvailableMoves().includes("passBlock")) expectSuccess(p2.passBlock());
  expectSuccess(p2.passBattleAction());
  expectSuccess(p1.passBattleAction());
  return { p2, targetId, receiverId };
}

describe("Redirected battle damage", () => {
  it("destroys the Unit that receives it when it is lethal", () => {
    const { p2, targetId, receiverId } = attackWithRedirect({ receiverHp: 3 });

    expect(p2.getCardZone(receiverId)).toBe(`trash:${PLAYER_TWO}`);
    expect(p2.getCardZone(targetId)).toBe(`battleArea:${PLAYER_TWO}`);
    expect(p2.getDamage(targetId)).toBe(0);
  });

  it("keeps the receiver in play with its damage when it is not lethal", () => {
    const { p2, receiverId } = attackWithRedirect({ receiverHp: 4 });

    expect(p2.getCardZone(receiverId)).toBe(`battleArea:${PLAYER_TWO}`);
    expect(p2.getDamage(receiverId)).toBe(3);
  });

  it("activates the attacker's <Breach> when the receiver is destroyed", () => {
    const { p2 } = attackWithRedirect({ receiverHp: 3, breach: 1 });

    expect(p2.getCardsInZone("shieldArea")).toHaveLength(0);
  });
});

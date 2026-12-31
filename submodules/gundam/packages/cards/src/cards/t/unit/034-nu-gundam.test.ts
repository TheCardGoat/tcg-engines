import { describe, expect, it } from "vite-plus/test";
import { createMockUnit, GundamTestEngine, PLAYER_ONE, PLAYER_TWO } from "@tcg/gundam-engine";
import { resolveUnitBattle } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { tNuGundam034 } from "./034-nu-gundam.ts";

/** @behavioral-proof complete */
describe("Nu Gundam (T-034)", () => {
  it("uses First Strike to destroy a 3 HP defender before it deals lethal damage", () => {
    const engine = GundamTestEngine.create(
      { play: [{ card: tNuGundam034, isToken: true }] },
      { play: [{ card: createMockUnit({ ap: 3, hp: 3 }), exhausted: true }] },
    );
    const p1 = engine.asPlayer(PLAYER_ONE);
    const p2 = engine.asPlayer(PLAYER_TWO);
    const attacker = p1.getCardsInZone("battleArea")[0]!;
    const defender = p2.getCardsInZone("battleArea")[0]!;
    resolveUnitBattle(engine, PLAYER_ONE, attacker, defender);
    expect(p2.getCardsInZone("trash")).toEqual([defender]);
    expect(p1.getCardsInZone("battleArea")).toContain(attacker);
    expect(p1.getDamage(attacker)).toBe(0);
  });
});

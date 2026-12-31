import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { soothingDisillusion } from "../cards/AMB/actions/soothing-disillusion.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "./class-bonus-test-champion.ts";
import { passEffectsStack } from "./decisions.ts";

/** Printed token power/life, zero-power attack restriction, and Tokens rule 3. */
export function proveVanillaTokenAlly({
  card,
  power,
  life,
}: {
  card: GrandArchiveCard<GrandArchiveAbilityDefinition, "token-representation">;
  power: number;
  life: number;
}) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(card, true, "activation-discount"),
  );
  it("uses its printed power in combat and rests to attack", () => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: { field: [card], hand: [soothingDisillusion, woodlandSquirrels, woodlandSquirrels] },
      },
      playerTwo: { champion },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const ally = p.card(card),
      target = q.card(champion);
    expect(game.state.objects[ally.objectId]?.isToken).toBe(true);
    expect(game.state.objects[ally.objectId]?.states.has("rested")).toBe(false);
    if (power === 0) {
      const before = game.state;
      expect(() => p.declareAttack(ally, target)).toThrow();
      expect(game.state).toEqual(before);
      p.activate(soothingDisillusion, {
        modeIds: ["mode-2"],
        targets: { "target-1": [ally.objectId] },
        reservePayment: p
          .cards(woodlandSquirrels)
          .map((ref) => ({ kind: "card", cardId: ref.objectId })),
      });
      passEffectsStack(game);
      expect(game.state.objects[ally.objectId]?.counters.buff).toBe(1);
    }
    p.declareAttack(ally, target);
    game.resolveCombatWithoutRetaliation();
    expect(game.state.objects[target.objectId]?.damage).toBe(power === 0 ? 1 : power);
    expect(game.state.objects[ally.objectId]?.states.has("rested")).toBe(true);
  });

  it("survives below its printed life, then ceases on lethal damage", () => {
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: "playerTwo",
      playerOne: { champion, zones: { field: [card] } },
      playerTwo: {
        champion,
        zones: { field: Array.from({ length: life }, () => woodlandSquirrels) },
      },
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      ally = p.card(card);
    for (const [index, attacker] of q.cards(woodlandSquirrels).entries()) {
      q.declareAttack(attacker, ally);
      game.resolveCombatWithoutRetaliation();
      if (index + 1 < life) expect(game.state.objects[ally.objectId]?.temporaryDamage).toBe(index + 1);
      else expect(game.state.objects[ally.objectId]).toBeUndefined();
    }
    expect(p.zone("graveyard")).toHaveLength(0);
  });
}

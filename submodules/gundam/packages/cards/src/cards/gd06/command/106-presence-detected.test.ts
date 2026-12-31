import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockBase,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describeCommandLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06PresenceDetected106 } from "./106-presence-detected.ts";

/** @behavioral-proof complete */
describe("Presence Detected (GD06-106)", () => {
  describeCommandLimits(gd06PresenceDetected106, 4, 1, "action");
  describe("【Action】During this battle, your shield area cards can't receive damage from enemy Units with 6 or less AP.", () => {
    it.each([
      { base: true, breach: false, ap: 6, damage: 0 },
      { base: true, breach: false, ap: 7, damage: 7 },
      { base: true, breach: true, ap: 6, damage: 0 },
      { base: true, breach: true, ap: 7, damage: 3 },
      { base: false, breach: false, ap: 6, damage: 0 },
      { base: false, breach: false, ap: 7, damage: 1 },
      { base: false, breach: true, ap: 6, damage: 0 },
      { base: false, breach: true, ap: 7, damage: 1 },
    ])(
      "Q539 checks the source AP for both battle and Breach damage to either section (%o)",
      ({ base, breach, ap, damage }) => {
        const attack = createMockUnit({
          ap,
          hp: 3,
          keywordEffects: breach ? [{ keyword: "Breach", value: 3 }] : [],
        });
        const follow = createMockUnit({ ap: 1, hp: 4 });
        const victim = createMockUnit({ ap: 1, hp: 2 });
        const shield = createMockBase({ hp: 10 });
        const game = GundamTestEngine.create(
          {
            play: [attack, follow],
          },
          {
            hand: [gd06PresenceDetected106],
            resourceArea: activeResources(4),
            play: [{ card: victim, exhausted: true }],
            baseSection: base ? [shield] : [],
            shieldArea: [createMockUnit(), createMockUnit(), createMockUnit()],
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const id = op.getCardsInZone("battleArea")[0]!;
        expectSuccess(p.enterBattle(attack, breach ? id : "direct"));
        expectSuccess(op.passBlock());
        expectSuccess(op.playCommand(gd06PresenceDetected106));
        expectSuccess(p.passBattleAction());
        expectSuccess(op.passBattleAction());
        if (breach) expect(op.getCardZone(id)).toBe(`trash:${PLAYER_TWO}`);
        const received = () => (base ? op.getDamage(shield) : 3 - op.shieldCount());
        expect(received()).toBe(damage);
        restUnitsByAttackingDirectly(game, PLAYER_ONE, [p.getCardsInZone("battleArea")[1]!]);
        expect(received()).toBe(damage + 1);
      },
    );
  });
});

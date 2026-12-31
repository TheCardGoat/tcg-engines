import { visibleNumbers } from "../../../test-helpers/visible-zone-test-helpers.ts";
import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockCommand,
  createMockPilot,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  expectPrivateLook,
  inspectionBase,
  inspectTopFirst,
} from "../../../test-helpers/deck-look-test-helpers.ts";
import { gd06DestroyGundamMaMode042 } from "./042-destroy-gundam-ma-mode.ts";

/** @behavioral-proof complete */
describe("Destroy Gundam (MA Mode) (GD06-042)", () => {
  describePlayLimits(gd06DestroyGundamMaMode042, 6, 6);
  describe("【Deploy】Look at the top 4 cards of your deck. You may pair 1 (Biological CPU) Pilot card among them with this Unit. Return the remaining cards randomly to the bottom of your deck.", () => {
    function setup() {
      const eligible = createMockPilot({
        level: 9,
        cost: 7,
        traits: ["biological cpu"],
        apBonus: 2,
        hpBonus: 1,
        effects: [
          {
            type: "triggered",
            activation: { timing: ["whenPaired"] },
            directives: [{ action: { action: "draw", count: 1 } }],
            sourceText: "【When Paired】Draw 1.",
          },
        ],
      });
      const extra = createMockPilot({ traits: ["biological cpu"] });
      const game = GundamTestEngine.create(
        {
          hand: [gd06DestroyGundamMaMode042],
          resourceArea: activeResources(6),
          baseSection: [inspectionBase()],
          deck: [
            extra,
            createMockPilot({ traits: ["phantom pain"] }),
            createMockUnit({ traits: ["biological cpu"] }),
            createMockCommand({ traits: ["biological cpu"] }),
            eligible,
          ],
        },
        { deck: 4 },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      expectSuccess(p.deployUnit(gd06DestroyGundamMaMode042));
      return { p, op, extra, ...expectPrivateLook(p, op, 4) };
    }
    it("Q513 pairs a matching Pilot directly with this Unit without cost and triggers When Paired", () => {
      const { p, op, prompt, select, extra } = setup();
      expect(prompt.tutorDestination).toBe("pair");
      const id = prompt.revealedCardIds[0]!;
      expect(prompt.legalTutorCardIds).toEqual([id]);
      expectSuccess(select(id));
      expect(p.getPilotId(gd06DestroyGundamMaMode042)).toBe(id);
      expect(p.getVisibleCard(gd06DestroyGundamMaMode042)).toMatchObject({
        effectiveAp: 6,
        effectiveHp: 7,
      });
      expect(visibleNumbers(p, "hand")).toEqual([extra.cardNumber]);
      expect(new Set(inspectTopFirst(p, op))).toEqual(new Set(prompt.revealedCardIds.slice(1)));
      expect(p.getCardsInZone("deck")).toHaveLength(3);
      expect(p.getCardsInZone("resourceArea").every((r) => p.isExhausted(r))).toBe(true);
      expectSuccess(p.enterBattle(gd06DestroyGundamMaMode042, "direct"));
    });
    it("Q514 requires the look but permits leaving this Unit unpaired", () => {
      const check = setup();
      check.rejectInvalid();
      check.randomBottom();
      expect(check.p.getPilotId(gd06DestroyGundamMaMode042)).toBeUndefined();
      expectFailure(check.p.enterBattle(gd06DestroyGundamMaMode042, "direct"), "CANNOT_ATTACK");
    });
    it("rejects a matching Pilot outside the top four and the wrong traits or types", () => {
      const check = setup();
      for (const id of [...check.prompt.revealedCardIds.slice(1), "outside-look"])
        expectFailure(check.select(id), "INVALID_DECK_LOOK_TUTOR");
      check.randomBottom();
    });
  });
});

import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  restedResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { expectBlockerAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { gd06SumoSilverType069 } from "./069-sumo-silver-type.ts";

/** @behavioral-proof complete */
describe("SUMO Silver Type (GD06-069)", () => {
  describePlayLimits(gd06SumoSilverType069, 4, 3);
  describe("<Blocker> (Rest this Unit to change the attack target to it.)", () => {
    it("intercepts an attack with Blocker", () => expectBlockerAbility(gd06SumoSilverType069));
  });
  describe("【Activate･Action】【Once per Turn】①：Choose 1 of your damaged (Dianna Counter) Units. It recovers 1 HP.", () => {
    it.each([0, 2])(
      "heals only one damaged Dianna Counter Unit at most once (active Resources %i)",
      (active) => {
        const ally = () => createMockUnit({ hp: 5, traits: ["dianna counter"] });
        const game = GundamTestEngine.create(
          {
            play: [
              { card: gd06SumoSilverType069, damage: 1 },
              { card: ally(), damage: 2 },
              ally(),
              { card: createMockUnit({ hp: 5 }), damage: 1 },
            ],
            resourceArea: [...activeResources(active), ...restedResources(1)],
          },
          { play: [{ card: ally(), damage: 1 }] },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = p.getCardsInZone("battleArea"),
          chosen = ids[1]!;
        const heal = (id: string) => p.activateAbility(gd06SumoSilverType069, 0, { targets: [id] });
        const ready = () =>
          p.getCardsInZone("resourceArea").filter((id) => !p.isExhausted(id)).length;
        expectFailure(heal(chosen));
        expectSuccess(p.passPhase());
        expectSuccess(op.passActionStep());
        for (const id of [...ids.slice(2), op.getCardsInZone("battleArea")[0]!])
          expectFailure(heal(id));
        if (active) {
          expectSuccess(heal(chosen));
          expectSuccess(op.passActionStep());
          expectFailure(heal(ids[0]!));
        } else expectFailure(heal(chosen));
        expect(ready()).toBe(active ? 1 : 0);
        expect(ids.map((id) => p.getDamage(id))).toEqual([1, active ? 1 : 2, 0, 1]);
      },
    );
  });
});

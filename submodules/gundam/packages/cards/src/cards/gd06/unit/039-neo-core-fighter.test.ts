import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { gd06CoreTop044 as coreTop } from "./044-core-top.ts";
import { gd06CoreBase045 as coreBase } from "./045-core-base.ts";
import { gd06ZzGundam033 as zz } from "./033-zz-gundam.ts";
import { gd06NeoCoreFighter039 } from "./039-neo-core-fighter.ts";

/** @behavioral-proof complete */
describe("Neo Core Fighter (GD06-039)", () => {
  describePlayLimits(gd06NeoCoreFighter039, 2, 2);
  describe("【Activate･Main】Destroy 2 of your (Gundam Team) Units with unique card names that are Lv.3 and this Unit：Deploy 1 (Gundam Team) Unit card that is Lv.8 or higher from your hand.", () => {
    function board(hasCoreBase = true) {
      const twin = () => createMockUnit({ name: "Core Top", level: 3, traits: ["gundam team"] });
      const heavy = (level: number) => createMockUnit({ level, cost: 8, traits: ["gundam team"] });
      const game = GundamTestEngine.create(
        {
          play: [
            gd06NeoCoreFighter039,
            coreTop,
            twin(),
            ...(hasCoreBase ? [coreBase] : []),
            heavy(4),
            createMockUnit({ level: 3, traits: ["aeug"] }),
          ],
          hand: [zz, heavy(8), heavy(7), createMockUnit({ level: 8, traits: ["aeug"] })],
        },
        { play: [twin(), createMockUnit({ level: 7, hp: 8, ap: 2 })] },
      );
      const p = game.asPlayer(PLAYER_ONE),
        op = game.asPlayer(PLAYER_TWO);
      const ids = p.getCardsInZone("battleArea"),
        targets = op.getCardsInZone("battleArea"),
        cards = p.getHand();
      return { p, op, ids, targets, cards };
    }
    it("Q511–512 sacrifices the two named parts and source, then deploys ZZ Gundam from hand for free", () => {
      const { p, op, ids, targets, cards } = board();
      const procedure = p.getMoveProcedure("activateAbility", { cardId: ids[0], effectIndex: 0 });
      expect(procedure).toMatchObject([
        { kind: "selectTarget", role: "cost", minTargets: 2, maxTargets: 2 },
      ]);
      if (procedure[0]?.kind !== "selectTarget") throw new Error("Missing cost");
      expect([...procedure[0].candidateIds].sort()).toEqual(ids.slice(1, 4).sort());
      expect(procedure[0].candidateIds.slice(0, 2)).toEqual([ids[1], ids[3]]);
      expect(
        p.getMoveProcedure("activateAbility", {
          cardId: ids[0],
          effectIndex: 0,
          targets: [ids[1]],
        }),
      ).toMatchObject([
        {
          kind: "selectTarget",
          role: "cost",
          candidateIds: [ids[1], ids[3]],
        },
      ]);
      expectSuccess(p.activateAbility(gd06NeoCoreFighter039, 0, { targets: [ids[1]!, ids[3]!] }));
      expect(p.getCardsInZone("trash").sort()).toEqual([ids[0], ids[1], ids[3]].sort());
      expect(p.getCardsInZone("battleArea")).toEqual([ids[2], ids[4], ids[5]]);
      // Core Base triggers from the payment before the activated effect.
      chooseSingleTarget(p, op, [targets[0]!], targets[0]!, [targets[1]!]);
      expect(op.getDamage(targets[0]!)).toBe(1);
      for (const id of cards) expect(JSON.stringify(op.getBoardView())).not.toContain(id);
      chooseSingleTarget(p, op, cards.slice(0, 2), cards[0]!, cards.slice(2));
      expect(p.getCardZone(zz)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(p.getCardsInZone("resourceArea")).toHaveLength(0);
      expect(op.getDamage(targets[1]!)).toBe(3);
      expect(p.getHand()).toEqual(cards.slice(1));
    });
    it("can deploy the level eight alternative without resources", () => {
      const { p, op, ids, targets, cards } = board();
      expectSuccess(p.activateAbility(gd06NeoCoreFighter039, 0, { targets: [ids[2]!, ids[3]!] }));
      chooseSingleTarget(p, op, [targets[0]!], targets[0]!);
      chooseSingleTarget(p, op, cards.slice(0, 2), cards[1]!);
      expect(p.getCardZone(cards[1]!)).toBe(`battleArea:${PLAYER_ONE}`);
      expect(op.getDamage(targets[1]!)).toBe(0);
    });
    it("rejects duplicate names, repeated cards, wrong level, wrong trait, self, enemy and incomplete costs atomically", () => {
      const { p, ids, targets, cards } = board();
      for (const group of [[1, 2], [1, 1], [1, 4], [1, 5], [0, 1], [1], [1, 3, 2]]) {
        expectFailure(
          p.activateAbility(gd06NeoCoreFighter039, 0, { targets: group.map((i) => ids[i]!) }),
        );
      }
      expectFailure(
        p.activateAbility(gd06NeoCoreFighter039, 0, { targets: [ids[3]!, targets[0]!] }),
      );
      expect(p.getCardsInZone("battleArea")).toEqual(ids);
      expect(p.getHand()).toEqual(cards);
      expect(p.getCardsInZone("trash")).toHaveLength(0);
    });
    it("cannot start payment if the level three Units share a name", () => {
      const { p, ids } = board(false);
      expect(p.getMoveProcedure("activateAbility", { cardId: ids[0] })).toEqual([]);
      expectFailure(
        p.activateAbility(gd06NeoCoreFighter039, 0, { targets: ids.slice(1, 3) }),
        "COST_NOT_PAYABLE",
      );
      expect(p.getCardsInZone("battleArea")).toEqual(ids);
    });
  });
});

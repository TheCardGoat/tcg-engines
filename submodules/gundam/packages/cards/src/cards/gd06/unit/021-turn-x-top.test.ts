import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  createMockBase,
  createMockCommand,
  expectSuccess,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { chooseSingleTarget } from "../../../test-helpers/target-choice-test-helpers.ts";
import { restUnitsByAttackingDirectly } from "../../../test-helpers/legal-gameplay-test-helpers.ts";
import { gd06TurnX019 } from "./019-turn-x.ts";
import { gd06TurnXTop021 } from "./021-turn-x-top.ts";

/** @behavioral-proof complete */
describe("Turn X (Top) (GD06-021)", () => {
  describePlayLimits(gd06TurnXTop021, 4, 3);
  describe("【Deploy】Choose 1 of your Unit tokens. Deploy 1 rested Unit token of the same kind.", () => {
    it.each([
      [0, "T-031", 2, 3],
      [1, "T-032", 3, 2],
    ] as const)(
      "Q498 deploys a new rested token from part %i (%s) with its printed stats",
      (index, cardNumber, ap, hp) => {
        const changeOriginals = createMockCommand({
          effects: [
            {
              type: "command",
              activation: { timing: ["main"] },
              directives: [
                {
                  action: {
                    action: "dealDamage",
                    amount: 1,
                    target: { owner: "friendly", cardType: "unit", isToken: true, count: "all" },
                  },
                },
                {
                  action: {
                    action: "statModifier",
                    stat: "ap",
                    amount: 2,
                    duration: "thisTurn",
                    target: { owner: "friendly", cardType: "unit", isToken: true, count: "all" },
                  },
                },
              ],
              sourceText:
                "【Main】Deal 1 damage to each of your Unit tokens. They get AP+2 during this turn.",
            },
          ],
        });
        const game = GundamTestEngine.create(
          {
            play: [gd06TurnX019],
            deck: 6,
            hand: [changeOriginals, gd06TurnXTop021],
            resourceArea: activeResources(4),
          },
          {
            play: [{ card: createMockUnit(), isToken: true }],
            baseSection: [createMockBase({ hp: 9 })],
            deck: 6,
          },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const source = p.getCardsInZone("battleArea")[0]!;
        restUnitsByAttackingDirectly(game, PLAYER_ONE, [source]);
        const parts = p.getCardsInZone("battleArea").slice(1),
          selected = parts[index]!;
        expect(parts).toHaveLength(2);
        expectSuccess(p.playCommand(changeOriginals));
        expect(p.getDamage(selected)).toBe(1);
        expect(p.getVisibleCard(selected)?.effectiveAp).toBe(ap + 2);
        expectSuccess(p.deployUnit(gd06TurnXTop021));
        const top = p.getCardsInZone("battleArea").at(-1)!;
        chooseSingleTarget(p, op, parts, selected, [
          source,
          top,
          op.getCardsInZone("battleArea")[0]!,
        ]);
        const area = p.getCardsInZone("battleArea"),
          copy = area.at(-1)!;
        expect(area).toEqual([source, ...parts, top, copy]);
        expect(parts).not.toContain(copy);
        expect(p.getVisibleDefinition(copy)).toMatchObject({
          cardNumber,
          ap,
          hp,
          traits: ["ghingnham fleet", "long-range weapon"],
        });
        expect(op.getVisibleDefinition(copy)?.cardNumber).toBe(cardNumber);
        expect(p.getVisibleCard(copy)?.effectiveAp).toBe(ap);
        expect(p.isExhausted(copy)).toBe(true);
        expect(p.getDamage(copy)).toBe(0);
        expect(p.getDamage(selected)).toBe(1);
        expect(p.getVisibleCard(selected)?.effectiveAp).toBe(ap + 2);
      },
    );
    it("cannot use an enemy token, a friendly Base token or an ordinary Unit", () => {
      const game = GundamTestEngine.create(
        {
          play: [createMockUnit()],
          baseSection: [{ card: createMockBase(), isToken: true }],
          hand: [gd06TurnXTop021],
          resourceArea: activeResources(4),
        },
        { play: [{ card: createMockUnit(), isToken: true }] },
      );
      const p = game.asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(gd06TurnXTop021));
      expect(p.getBoardView().pendingChoice).toBeFalsy();
      expect(p.getCardsInZone("battleArea")).toHaveLength(2);
    });
  });
});

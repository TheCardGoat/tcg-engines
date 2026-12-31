import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { galesMare } from "../allies/gales-mare.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { sunderingMoon } from "../../AMB/weapons/sundering-moon.ts";
import { shuangJiOfSacrifice } from "../../P24/weapons/shuang-ji-of-sacrifice.ts";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deflectingAdvantage } from "./deflecting-advantage.ts";
import { singeingLeap } from "../../PTM/actions/singeing-leap.ts";
import { demolition } from "../../HVN/actions/demolition.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { passEffectsStack, answerDecision, currentDecision } from "../../../testing/decisions.ts";

/** @covers 40TLLuE6oG-a1 */
describe("Deflecting Advantage", () => {
  for (const initialDamage of [0, 2, 3, 5, 6])
    it(`shields against opposing sources using ${initialDamage} damage counters`, () => {
      const champion = enableAllTestElements(lineageTestChampion("Other", 0));
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            hand: [
              deflectingAdvantage,
              ...Array.from({ length: initialDamage + 1 }, () => singeingLeap),
              ...Array.from({ length: initialDamage + 2 }, () => woodlandSquirrels),
            ],
          },
        },
        playerTwo: {
          champion,
          zones: {
            hand: [demolition, demolition, ...Array.from({ length: 6 }, () => woodlandSquirrels)],
          },
        },
      });
      const p = game.player("player-one"),
        q = game.player("player-two"),
        target = p.card(champion);
      const selfDamage = () => {
        p.activate(p.cards(singeingLeap, { zone: "hand" })[0]!, {
          reservePayment: [
            { kind: "card", cardId: p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
          ],
        });
        passEffectsStack(game);
      };
      for (let i = 0; i < initialDamage; i++) selfDamage();
      expect(game.state.objects[target.objectId]!.damage).toBe(initialDamage);
      p.activate(deflectingAdvantage, {
        reservePayment: [
          { kind: "card", cardId: p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
        ],
        targets: { "target-unit": [target.objectId] },
      });
      passEffectsStack(game);
      selfDamage();
      expect(game.state.objects[target.objectId]!.damage).toBe(initialDamage + 1);
      for (let hit = 1; hit <= 2; hit++) {
        const wait = game.waitState();
        if (wait.kind === "opportunity" && wait.playerId === p.id) p.pass();
        q.activate(q.cards(demolition, { zone: "hand" })[0]!, {
          reservePayment: q
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 3)
            .map((ref) => ({ kind: "card" as const, cardId: ref.objectId })),
          targets: { "target-1": [target.objectId] },
        });
        passEffectsStack(game);
        expect(game.state.objects[target.objectId]!.damage).toBe(
          initialDamage + 1 + 3 * hit - Math.floor(initialDamage / 3),
        );
      }
    });
});

/** @covers 40TLLuE6oG-a2 */
for (const branch of [
  "retrigger",
  "missing condition",
  "optional",
  "decline",
  "wrong name",
  "no weapon",
])
  it(`chooses only a controlled Polearm and adds durability before its entry trigger resolves, ${branch}`, () => {
    const weapon =
      branch === "optional" || branch === "decline" ? shuangJiOfSacrifice : sunderingMoon;
    const { game, p, q, object, stat, activateFor } = cardScenario(deflectingAdvantage, {
      name: branch === "wrong name" ? "Other" : "Jin",
      reserve: 2,
      zones: {
        hand: [deflectingAdvantage],
        field: [
          trainingSword,
          ...(branch === "no weapon" ? [] : [weapon]),
          ...copies(branch === "missing condition" ? 1 : 2, galesMare),
        ],
        "main-deck": copies(6),
      },
      opponent: { field: [weapon] },
    });
    const hero = p.zone("field")[0]!,
      top = p.zone("main-deck")[0]!,
      eligible = branch !== "wrong name" && branch !== "no weapon";
    activateFor(deflectingAdvantage, 1, { targets: { "target-unit": [hero.objectId] } });
    passEffectsStack(game);
    if (eligible) {
      for (const bad of [q.card(weapon), p.card(trainingSword), hero])
        expect(() => answerDecision(game, "resolve-effect-choice", [bad.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [p.card(weapon).objectId]);
      expect(object(p.card(weapon)).counters.durability).toBe(weapon === sunderingMoon ? 3 : 4);
      expect(object(hero).damage).toBe(0);
      expect(stat(p.card(weapon), "power")).toBe(1);
      passEffectsStack(game);
      if (weapon === shuangJiOfSacrifice)
        answerDecision(game, "resolve-optional-effect", branch === "optional");
      passEffectsStack(game);
      if (weapon === sunderingMoon)
        expect(stat(p.card(weapon), "power")).toBe(branch === "retrigger" ? 2 : 1);
    }
    expect(currentDecision(game)).toBeFalsy();
    if (branch === "wrong name") expect(object(p.card(weapon)).counters.durability).toBe(2);
    expect(object(hero).damage).toBe(branch === "optional" ? 5 : 0);
    expect(object(top).zone).toBe(branch === "optional" ? "hand" : "main-deck");
    expect(object(q.card(weapon)).counters.durability).toBe(weapon === sunderingMoon ? 2 : 3);
  });

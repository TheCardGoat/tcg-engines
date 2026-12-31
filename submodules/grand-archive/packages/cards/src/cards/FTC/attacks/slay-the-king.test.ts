import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { resumeScenario } from "../../../testing/card-scenario.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceCombatToTrigger,
  answerDecision,
  currentDecision,
  declareResolvedAttack,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { naturesInsight } from "../../AMB/actions/natures-insight.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { seersSword } from "../../DEMO22/weapons/seers-sword.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { slateWhetstone } from "../../P24/items/slate-whetstone.ts";
import { steelHalberd } from "../../P24/weapons/steel-halberd.ts";
import { overchargedDroid } from "../../PRD/allies/overcharged-droid.ts";
import { slayTheKing } from "./slay-the-king.ts";

/** @covers 6v374coy34-a1 */
for (const branch of [
  "materialize",
  "activate",
  "decline play",
  "decline banish",
  "off-class",
  "no kill",
])
  it(`offers only the card it banished on a kill and charges its printed cost, ${branch}`, () => {
    const card = branch === "activate" ? blitzMage : slateWhetstone;
    const { game, p, q, object, attack, pay } = attackScenario(slayTheKing, 2, {
      matching: branch !== "off-class",
      reserve: 8,
      zones: {
        hand: [naturesInsight],
        memory: branch === "activate" ? [card] : [],
        "material-deck": branch === "activate" ? [trainingSword] : [card, trainingSword],
        banishment: [steelHalberd],
      },
      opponent: { field: [overchargedDroid, giantTortoise], "material-deck": [trainingSword] },
    });
    const selected = p.card(card),
      old = p.card(steelHalberd);
    if (branch === "activate") {
      p.activate(naturesInsight, { reservePayment: pay(5) });
      passEffectsStack(game);
      answerDecision(game, "resolve-effect-choice", [selected.objectId]);
      passEffectsStack(game);
      expect(object(selected).zone).toBe("material-deck");
      expect(object(selected).states.has("preserved")).toBe(true);
    }
    attack(q.card(branch === "no kill" ? giantTortoise : overchargedDroid));
    passEffectsStack(game);
    const banish = branch !== "off-class" && branch !== "decline banish";
    if (branch !== "off-class") answerDecision(game, "resolve-optional-effect", banish);
    if (banish) {
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [q.card(trainingSword).objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", [selected.objectId]);
      expect(object(selected).zone).toBe("banishment");
    }
    if (!banish || branch === "no kill") {
      game.resolveCombatWithoutRetaliation();
      expect(object(selected).zone).toBe(banish ? "banishment" : "material-deck");
      return;
    }
    advanceCombatToTrigger(game, "granted-ye5b4p-a1");
    passEffectsStack(game);
    const restored = resumeScenario(game);
    answerDecision(restored.game, "resolve-optional-effect", branch !== "decline play");
    if (branch === "activate" || branch === "materialize") {
      const kind =
        branch === "activate" ? "announce-effect-activation" : "announce-effect-materialization";
      expect(currentDecision(restored.game)).toMatchObject({
        kind,
        cardId: selected.objectId,
        playerId: p.id,
      });
      if (branch === "activate")
        expect(() =>
          answerDecision(restored.game, kind, { reservePayment: restored.pay(2) }),
        ).toThrow();
      answerDecision(
        restored.game,
        kind,
        branch === "activate" ? { reservePayment: restored.pay(3) } : {},
      );
      expect(restored.object(selected).zone).toBe("effects-stack");
      expect(restored.p.zone("memory")).toHaveLength(branch === "activate" ? 10 : 1);
      passEffectsStack(restored.game);
    }
    restored.game.resolveCombatWithoutRetaliation();
    expect(restored.object(old).zone).toBe("banishment");
    expect(restored.object(selected).zone).toBe(branch === "decline play" ? "banishment" : "field");
  });

describe("Slay the King", () => {
  for (const actor of ["p1", "p2"]) {
    for (const scenario of [
      "wrong class",
      "decline banish",
      "survive",
      "decline play",
      "play",
    ] as const) {
      it(`${actor}: ${scenario}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(
            slayTheKing,
            scenario !== "wrong class",
            "activation-discount",
          ),
        );
        const other = actor === "p1" ? "p2" : "p1";
        const owner = {
          id: actor,
          champion,
          zones: {
            hand: [slayTheKing, woodlandSquirrels, woodlandSquirrels],
            "material-deck": [trainingSword, seersSword],
            banishment: [seersSword],
          },
        };
        const opponent = {
          id: other,
          champion,
          zones: { field: [woodlandSquirrels, giantTortoise], "material-deck": [seersSword] },
        };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: actor === "p1" ? owner : opponent,
          playerTwo: actor === "p1" ? opponent : owner,
        });
        const p = game.player(actor),
          q = game.player(other);
        const attacker = p.card(champion);
        const target = q.card(scenario === "survive" ? giantTortoise : woodlandSquirrels);
        const chosen = p.card(seersSword, { zone: "material-deck" });
        const unrelated = p.card(seersSword, { zone: "banishment" });
        const attack = p.card(slayTheKing);
        p.activate(attack, {
          attackAttackerId: attacker.objectId,
          reservePayment: p
            .cards(woodlandSquirrels)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        passEffectsStack(game);
        declareResolvedAttack(game, attacker.objectId, target.objectId, "Use Slay the King");
        passEffectsStack(game);
        const banish = scenario !== "wrong class" && scenario !== "decline banish";
        if (scenario !== "wrong class") {
          answerDecision(game, "resolve-optional-effect", banish);
          if (banish) {
            const before = game.state;
            for (const invalid of [
              [],
              [unrelated.objectId],
              [q.card(seersSword).objectId],
              [chosen.objectId, p.card(trainingSword).objectId],
            ]) {
              expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
              expect(game.state).toEqual(before);
            }
            answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
          }
          passEffectsStack(game);
        }
        expect(game.state.objects[chosen.objectId]?.zone).toBe(
          banish ? "banishment" : "material-deck",
        );
        expect(p.zone("memory")).toHaveLength(2);
        const restored = restoreImbuedEntry(game);
        advanceCombatToTrigger(restored, "granted-ye5b4p-a1");
        passEffectsStack(restored);
        const play = scenario === "play";
        if (play || scenario === "decline play") {
          answerDecision(restored, "resolve-optional-effect", play);
          if (play) {
            expect(restored.state.decision).toMatchObject({
              kind: "announce-effect-materialization",
              playerId: actor,
              cardId: chosen.objectId,
            });
            answerDecision(restored, "announce-effect-materialization", {});
          }
          passEffectsStack(restored);
        }
        if (restored.state.combat) restored.resolveCombatWithoutRetaliation();
        expect(restored.state.decision).toBeFalsy();
        expect(restored.state.objects[target.objectId]?.zone).toBe(
          scenario === "survive" ? "field" : "graveyard",
        );
        if (scenario === "survive") expect(restored.markedDamage(target.objectId)).toBe(4);
        expect(restored.state.objects[chosen.objectId]?.zone).toBe(
          play ? "field" : banish ? "banishment" : "material-deck",
        );
        expect(restored.state.objects[unrelated.objectId]?.zone).toBe("banishment");
        expect(restored.player(actor).zone("memory")).toHaveLength(play ? 1 : 2);
        expect(restored.player(actor).zone("material-deck")).toHaveLength(banish ? 1 : 2);
      });
    }
  }
});

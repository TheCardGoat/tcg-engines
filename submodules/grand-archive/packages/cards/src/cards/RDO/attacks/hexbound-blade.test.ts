import { cardScenario } from "../../../testing/card-scenario.ts";
import { aeneanScorchingComet } from "../../PRD/actions/aenean-scorching-comet.ts";
import { spirelleSchwartzQueen } from "../../DTR/allies/spirelle-schwartz-queen.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { curseScenario } from "../../../testing/curse-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";
import { hexboundBlade } from "./hexbound-blade.ts";
import { speedPotion } from "../items/speed-potion.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceToMain,
  passEffectsStack,
  declareResolvedAttack,
  advanceCombatToTrigger,
  answerDecision,
} from "../../../testing/decisions.ts";

/** @covers RfQhLQ539Z-a1 */
describe("Hexbound Blade — agility power", () => {
  for (const mode of ["none", "own", "opponent", "response", "expired", "stacked"])
    it(`checks current controller agility during attack: ${mode}`, () => {
      const champion = enableAllTestElements(lineageTestChampion("Other", 0));
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            field: [speedPotion, speedPotion],
            hand: [hexboundBlade, woodlandSquirrels, woodlandSquirrels],
            "main-deck": [woodlandSquirrels, woodlandSquirrels],
          },
        },
        playerTwo: {
          champion,
          zones: { field: [speedPotion], "main-deck": [woodlandSquirrels, woodlandSquirrels] },
        },
      });
      const p = game.player("player-one"),
        q = game.player("player-two");
      const gain = (player: typeof p) => {
        player.activateAbility(player.cards(speedPotion, { zone: "field" })[0]!, "0Z1r8GC8a8-a3");
        passEffectsStack(game);
      };
      if (["own", "expired", "stacked"].includes(mode)) gain(p);
      if (mode === "stacked") gain(p);
      if (mode === "opponent") {
        p.pass();
        gain(q);
      }
      if (mode === "expired") advanceToMain(game, p.id, game.state.turn.number);
      const hero = p.card(champion),
        foe = q.card(champion);
      p.activate(hexboundBlade, {
        attackAttackerId: hero.objectId,
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 2)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      passEffectsStack(game);
      declareResolvedAttack(game, hero.objectId, foe.objectId, "Attack with Hexbound Blade");
      if (mode === "response") gain(p);
      game.resolveCombatWithoutRetaliation();
      expect(game.state.objects[foe.objectId]!.damage).toBe(
        ["own", "response", "stacked"].includes(mode) ? 6 : 2,
      );
      expect(p.cards(hexboundBlade, { zone: "graveyard" })).toHaveLength(1);
    });
});

/** @covers RfQhLQ539Z-a2 */
for (const bonus of [true, false])
  for (const own of [true, false])
    for (const hitAlly of [true, false])
      it(`moves the attack card under a chosen champion on hit, Tristan=${bonus}, own=${own}, hit ally=${hitAlly}`, () => {
        const { p, q, game, hero, foe, object, pay } = curseScenario(hexboundBlade, {
          friendly: 1,
          hostile: 1,
          name: bonus ? "Tristan" : "Other",
          reserve: 2,
          zones: { hand: [hexboundBlade] },
          opponent: { field: [giantTortoise] },
        });
        const card = p.card(hexboundBlade),
          turtle = q.card(giantTortoise),
          target = own ? hero : foe;
        p.activate(card, { attackAttackerId: hero.objectId, reservePayment: pay(2) });
        passEffectsStack(game);
        declareResolvedAttack(
          game,
          hero.objectId,
          (hitAlly ? turtle : foe).objectId,
          "resolve Hexbound Blade",
        );
        advanceCombatToTrigger(game);
        if (bonus) {
          announceTrigger(game, [target], [[turtle], [], [hero, foe]], "target-champion");
          passEffectsStack(game);
        }
        game.resolveCombatWithoutRetaliation();
        expect(object(card).zone).toBe(bonus ? "inner-lineage" : "graveyard");
        if (bonus) {
          expect(object(card).hostId).toBe(target.objectId);
          expect(
            p
              .zone("inner-lineage")
              .filter((c) => object(c).hostId === target.objectId)
              .at(-1),
          ).toEqual(card);
        }
      });

/** @covers RfQhLQ539Z-a3 */
for (const own of [false, true])
  for (const host of [false, true])
    it(`adds one only to Umbra damage to the champion carrying the Curse, own=${own}, hit host=${host}`, () => {
      const { game, p, q, object, pay } = cardScenario(hexboundBlade, {
        name: "Tristan",
        reserve: 6,
        zones: { hand: [hexboundBlade, spirelleSchwartzQueen, aeneanScorchingComet] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        victim = own ? hero : foe,
        target = host ? victim : own ? foe : hero;
      p.activate(hexboundBlade, { attackAttackerId: hero.objectId, reservePayment: pay(2) });
      passEffectsStack(game);
      declareResolvedAttack(game, hero.objectId, foe.objectId, "resolve Curse attack");
      advanceCombatToTrigger(game);
      announceTrigger(game, [victim], [], "target-champion");
      passEffectsStack(game);
      game.resolveCombatWithoutRetaliation();
      expect(object(p.card(hexboundBlade)).hostId).toBe(victim.objectId);
      const before = object(target).damage;
      p.activate(aeneanScorchingComet, {
        reservePayment: pay(2),
        targets: { "target-1": [target.objectId] },
      });
      passEffectsStack(game);
      expect(object(target).damage).toBe(before + 2);
      p.activate(spirelleSchwartzQueen, { reservePayment: pay(2) });
      passEffectsStack(game);
      announceTrigger(game, [target]);
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", false);
      passEffectsStack(game);
      expect(object(target).damage).toBe(before + (host ? 6 : 5));
    });

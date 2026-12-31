import { describe, expect, it } from "vitest";
import { returnToTheDepths } from "./return-to-the-depths.ts";
import { proveChampionNextPrevention } from "../../../testing/champion-next-prevention.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import {
  enableAllTestElements,
  createClassBonusTestChampion,
  grantTestChampionLevel,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack, answerDecision } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { cardScenario, resumeScenario } from "../../../testing/card-scenario.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
/** @covers fNlJ0MaxiI-a1 */
describe("return-to-the-depths — next champion damage", () => {
  proveChampionNextPrevention({ card: returnToTheDepths, enlighten: false, reserveCost: 3 });
});

/** @covers fNlJ0MaxiI-a2 */
describe("Return to the Depths — Ciel prevention follow-up", () => {
  for (const startsCiel of [false, true]) {
    it(`keeps the delayed ability chosen at resolution after a level change, Ciel=${startsCiel}`, () => {
      const starter = enableAllTestElements(lineageTestChampion(startsCiel ? "Other" : "Ciel", 0));
      const active = enableAllTestElements(lineageTestChampion(startsCiel ? "Ciel" : "Other", 1));
      const hit = entryConditionResponse("delevel-and-hit", {
        kind: "sequence",
        effects: [
          { kind: "delevel", subject: { kind: "champion", player: "controller" } },
          {
            kind: "deal-damage",
            recipient: { kind: "champion", player: "controller" },
            source: { kind: "source" },
            amount: 4,
          },
        ],
      });
      const initial = cardScenario(returnToTheDepths, {
        champion: starter,
        lineage: [active],
        reserve: 4,
        zones: { hand: [returnToTheDepths, hit], graveyard: [woodlandSquirrels] },
      });
      initial.activateFor(returnToTheDepths, 3);
      passEffectsStack(initial.game);
      const { game, p, object, stat } = resumeScenario(initial.game);
      const hero = p.card(starter);
      expect(stat(hero, "level")).toBe(1);
      p.activate(hit);
      passEffectsStack(game);
      expect(stat(hero, "level")).toBe(0);
      expect(object(hero).damage).toBe(1);
      if (startsCiel) {
        answerDecision(game, "resolve-optional-effect", true);
        const omen = p.card(woodlandSquirrels, { zone: "graveyard" });
        answerDecision(game, "resolve-effect-choice", [omen.objectId]);
        passEffectsStack(game);
        expect(object(omen).zone).toBe("banishment");
        expect(object(omen).counters.omen).toBe(1);
      } else expect(p.zone("banishment")).toHaveLength(0);
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
    });
  }
  for (const matching of [false, true])
    for (const amount of [3, 4, 5])
      for (const accept of [false, true])
        for (const combat of [false, true])
          it(`offers an omen after at least three damage is prevented: ${matching}/${amount}/${accept}/combat=${combat}`, () => {
            const champion = enableAllTestElements(
              lineageTestChampion(matching ? "Ciel" : "Other", 0),
            );
            const casterBase = enableAllTestElements(
              grantTestChampionLevel(
                createClassBonusTestChampion(fireball, true, "activation-discount"),
                amount - 1,
              ),
            );
            const casterFace = requireSingleFace(casterBase);
            const caster = {
              ...casterBase,
              layout: {
                kind: "single-faced" as const,
                face: { ...casterFace, stats: { ...casterFace.stats, power: amount } },
              },
            };
            const game = GrandArchiveTestEngine.startFixture({
              firstPlayer: "playerTwo",
              playerOne: {
                champion,
                zones: {
                  hand: [
                    returnToTheDepths,
                    woodlandSquirrels,
                    woodlandSquirrels,
                    woodlandSquirrels,
                  ],
                  graveyard: [woodlandSquirrels],
                },
              },
              playerTwo: {
                champion: caster,
                zones: {
                  hand: [fireball, woodlandSquirrels, woodlandSquirrels],
                  graveyard: [woodlandSquirrels],
                },
              },
            });
            const p = game.player("player-one"),
              q = game.player("player-two"),
              hero = p.card(champion),
              omen = p.card(woodlandSquirrels, { zone: "graveyard" });
            q.pass();
            p.activate(returnToTheDepths, {
              reservePayment: p
                .cards(woodlandSquirrels, { zone: "hand" })
                .map((ref) => ({ kind: "card" as const, cardId: ref.objectId })),
            });
            passEffectsStack(game);
            expect(game.state.decision).toBeNull();
            const source = p.card(returnToTheDepths, { zone: "graveyard" });
            // The Ciel paragraph creates the delayed ability on resolution,
            // before a damage event or a decision about the omen exists.
            expect(
              game.state.delayedTriggers.filter((t) => t.sourceId === source.objectId),
            ).toHaveLength(matching ? 1 : 0);
            const wait = game.waitState();
            if (wait.kind === "opportunity" && wait.playerId === p.id) p.pass();
            if (combat) q.declareAttack(caster, hero);
            else
              q.activate(fireball, {
                reservePayment: q
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .map((ref) => ({ kind: "card" as const, cardId: ref.objectId })),
                targets: { "target-1": [hero.objectId] },
              });
            if (matching && amount >= 4) {
              for (
                let step = 0;
                step < 16 && !game.state.stack.some((item) => item.kind === "triggered-ability");
                step++
              ) {
                const opportunity = game.waitState();
                if (game.state.decision?.kind === "choose-retaliators") {
                  answerDecision(game, "choose-retaliators", []);
                  continue;
                }
                if (opportunity.kind !== "opportunity")
                  throw new Error(`Unexpected ${opportunity.kind} before prevention trigger`);
                game.player(opportunity.playerId).pass();
              }
              const trigger = game.state.stack.find((item) => item.kind === "triggered-ability");
              expect(trigger?.sourceId).toBe(
                p.card(returnToTheDepths, { zone: "graveyard" }).objectId,
              );
              if (!combat) expect(q.cards(fireball, { zone: "graveyard" })).toHaveLength(1);
              expect(game.state.objects[hero.objectId]!.damage).toBe(1);
              expect(game.state.decision).toBeNull();
              expect(game.waitState().kind).toBe("opportunity");
            }
            if (combat && !(matching && amount >= 4)) game.resolveCombatWithoutRetaliation();
            passEffectsStack(game);
            expect(game.state.objects[hero.objectId]!.damage).toBe(1);
            if (matching && amount >= 4) {
              expect(game.state.decision?.kind).toBe("resolve-optional-effect");
              answerDecision(game, "resolve-optional-effect", accept);
              if (accept) {
                const before = game.state;
                expect(() =>
                  answerDecision(game, "resolve-effect-choice", [
                    q.card(woodlandSquirrels, { zone: "graveyard" }).objectId,
                  ]),
                ).toThrow();
                expect(game.state).toEqual(before);
                answerDecision(game, "resolve-effect-choice", [omen.objectId]);
              }
              passEffectsStack(game);
            } else expect(game.state.decision).toBeNull();
            const banished = matching && amount >= 4 && accept;
            expect(game.state.objects[omen.objectId]!.zone).toBe(
              banished ? "banishment" : "graveyard",
            );
            expect(game.state.objects[omen.objectId]!.counters.omen ?? 0).toBe(banished ? 1 : 0);
          });
});

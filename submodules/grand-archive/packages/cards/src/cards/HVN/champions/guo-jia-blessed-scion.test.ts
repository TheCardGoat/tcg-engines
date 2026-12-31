import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveCard,
  GrandArchiveEffect,
  GrandArchiveTargetDeclaration,
} from "@tcg/grand-archive-types";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { idleFatestone } from "../items/idle-fatestone.ts";

import { proveChampionLineage } from "../../../testing/champion-lineage.ts";
import { guoJiaBlessedScion } from "./guo-jia-blessed-scion.ts";

/** @covers 59ipqa91r2-a1 */
describe("Guo Jia, Blessed Scion — Lineage restriction", () => {
  proveChampionLineage({
    card: guoJiaBlessedScion,
    lineageName: "Guo Jia",
    level: 2,
    memoryCost: 2,
  });
});

/** @covers 59ipqa91r2-a3 */
for (const actor of ["p1", "p2"])
  for (const kind of ["card", "ability", "trigger"] as const)
    for (const victim of [
      "own-fatestone",
      "own-fatebound",
      "enemy-fatestone",
      "own-other",
    ] as const)
      it(`${actor}: Lineage Release against ${kind} targeting ${victim}`, () => {
        const starter = lineageTestChampion("Guo Jia", 0),
          active = lineageTestChampion("Guo Jia", 3);
        const opponentBase = lineageTestChampion("Opponent", 0);
        const target: GrandArchiveTargetDeclaration = {
          id: "target-object",
          kind: "target",
          declared: "announcement",
          chooser: "controller",
          count: { kind: "exactly", amount: 1 },
          candidates: { kind: "object", zones: ["field"] },
        };
        const effect: GrandArchiveEffect = {
          kind: "add-counter",
          subject: { kind: "bound", binding: target.id },
          counter: { named: "test" },
          amount: 1,
        };
        const actionBase = entryConditionResponse("guo-jia-target", effect);
        const action: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
          ...actionBase,
          layout: {
            kind: "single-faced",
            face: {
              ...requireSingleFace(actionBase),
              abilities: [
                {
                  id: "entry-response-guo-jia-target-a1",
                  kind: "card-resolution",
                  text: "Target a field object.",
                  targets: [target],
                  effect,
                },
              ],
            },
          },
        };
        const opponent: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
          ...opponentBase,
          layout: {
            kind: "single-faced",
            face: {
              ...requireSingleFace(opponentBase),
              abilities: [
                {
                  id: "guo-jia-opponent-a1",
                  kind: "activated",
                  activation: "ability",
                  text: "Target a field object.",
                  cost: { kind: "pay-reserve", amount: 0 },
                  targets: [target],
                  effect,
                },
                ...(kind === "trigger"
                  ? [
                      {
                        id: "guo-jia-opponent-a2" as const,
                        kind: "triggered" as const,
                        text: "When a card is activated, target a field object.",
                        trigger: {
                          kind: "event" as const,
                          event: { name: "card-activated" as const, actor: "controller" as const },
                        },
                        targets: [target],
                        effect,
                      },
                    ]
                  : []),
              ],
            },
          },
        };
        const transform = entryConditionResponse("guo-jia-transform", {
          kind: "transform",
          subject: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "controller",
              filter: { kind: "subtype", oneOf: ["FATESTONE"] },
            },
          },
        });
        const owner = {
          champion: starter,
          lineage: [guoJiaBlessedScion, active],
          zones: { field: [idleFatestone, woodlandSquirrels], hand: [transform] },
        };
        const foe = { champion: opponent, zones: { field: [idleFatestone], hand: [action] } };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer:
            (actor === "p1") === (victim === "own-fatebound") ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(guoJiaBlessedScion, { zone: "inner-lineage" }),
          protectedObject = p.card(idleFatestone),
          targetObject =
            victim === "own-fatestone" || victim === "own-fatebound"
              ? protectedObject
              : victim === "enemy-fatestone"
                ? q.card(idleFatestone)
                : p.card(woodlandSquirrels, { zone: "field" });
        if (victim === "own-fatebound") {
          p.activate(transform);
          passEffectsStack(game);
          expect(game.state.objects[protectedObject.objectId]!.face).toBe("transformed");
          const wait = game.waitState();
          if (wait.kind === "opportunity" && wait.playerId !== q.id)
            game.player(wait.playerId).pass();
        }
        const targets = { "target-object": [targetObject.objectId] };
        if (kind === "card" || kind === "trigger") q.activate(action, { targets });
        else q.activateAbility(opponent, "guo-jia-opponent-a1", { targets });
        if (kind === "trigger") {
          expect(game.state.decision?.kind).toBe("announce-triggered-ability");
          answerDecision(game, "announce-triggered-ability", { targets });
        }
        const activation = game.state.stack.at(-1)!.id;
        const opportunity = game.waitState();
        if (opportunity.kind === "opportunity" && opportunity.playerId !== p.id)
          game.player(opportunity.playerId).pass();
        const before = game.state;
        if (victim !== "own-fatestone" && victim !== "own-fatebound") {
          expect(() =>
            p.activateAbility(source, "59ipqa91r2-a3", {
              targets: { "target-stack-item": [activation] },
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
        } else {
          p.activateAbility(source, "59ipqa91r2-a3", {
            targets: { "target-stack-item": [activation] },
          });
          expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
          game = restoreImbuedEntry(game);
          p = game.player(actor);
          q = game.player(q.id);
        }
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        expect(game.state.objects[targetObject.objectId]!.counters["named:test"] ?? 0).toBe(
          (victim === "own-fatestone" || victim === "own-fatebound" ? 0 : 1) +
            (kind === "trigger" ? 1 : 0),
        );
      });

/** @covers 59ipqa91r2-a2 */
for (const actor of ["p1", "p2"])
  for (const accept of [false, true])
    it(`${actor} ${accept ? "takes two quest counters" : "draws"} when Guo Jia enters`, () => {
      const champion = lineageTestChampion("Guo Jia", 0);
      const owner = {
        champion,
        lineage: [lineageTestChampion("Guo Jia", 1)],
        zones: {
          "material-deck": [guoJiaBlessedScion],
          memory: [woodlandSquirrels, woodlandSquirrels],
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      };
      const foe = { champion, zones: { "main-deck": [woodlandSquirrels, woodlandSquirrels] } };
      let game = GrandArchiveTestEngine.startFixture({
        phase: "materialize",
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const hero = p.card(champion),
        opposingHero = q.card(champion),
        deck = p.zone("main-deck").map((c) => c.objectId);
      p.materialize(guoJiaBlessedScion);
      passEffectsStack(game);
      expect(game.state.decision).toMatchObject({
        kind: "resolve-optional-effect",
        playerId: p.id,
      });
      expect(game.state.objects[hero.objectId]!.counters["named:quest"] ?? 0).toBe(0);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      answerDecision(game, "resolve-optional-effect", accept);
      passEffectsStack(game);
      expect(game.state.objects[hero.objectId]!.activeDefinitionId).toBe(
        guoJiaBlessedScion.canonicalId,
      );
      expect(game.state.objects[hero.objectId]!.counters["named:quest"] ?? 0).toBe(accept ? 2 : 0);
      expect(game.state.objects[opposingHero.objectId]!.counters["named:quest"] ?? 0).toBe(0);
      expect(p.zone("hand").map((c) => c.objectId)).toEqual(accept ? [] : [deck[0]]);
      expect(p.zone("main-deck").map((c) => c.objectId)).toEqual(accept ? deck : deck.slice(1));
    });

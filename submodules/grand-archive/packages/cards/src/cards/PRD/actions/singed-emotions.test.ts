import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { singedEmotions } from "./singed-emotions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
const level = entryConditionResponse("singed-level", {
  kind: "level-up",
  subject: { kind: "champion", player: "controller" },
});
/** @covers TieUdzJ2B2-a1 */
describe("Singed Emotions — delayed level-up damage", () => {
  for (const actor of ["p1", "p2"])
    for (const copies of [1, 2])
      for (const opposing of [false, true])
        for (const expired of [false, true])
          it(`${actor}: copies=${copies}, opposing=${opposing}, expired=${expired}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const starter = enableAllTestElements(lineageTestChampion("Spirit", 0));
            const first = lineageTestChampion("Successor", 1),
              second = lineageTestChampion("Successor", 2);
            const zones = () => ({
              hand: [level, level],
              "material-deck": [first, second],
              "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
            });
            let game = GrandArchiveTestEngine.startFixture({
              playerOne: {
                id: actor,
                champion: starter,
                zones: {
                  ...zones(),
                  hand: [
                    ...zones().hand,
                    ...Array.from({ length: copies }, () => singedEmotions),
                    ...Array.from({ length: copies * 2 }, () => woodlandSquirrels),
                  ],
                },
              },
              playerTwo: { id: other, champion: starter, zones: zones() },
            });
            const hero = game.player(actor).card(starter).objectId,
              foe = game.player(other).card(starter).objectId;
            for (let i = 0; i < copies; i++) {
              const p = game.player(actor),
                wait = game.waitState();
              if (wait.kind === "opportunity" && wait.playerId !== actor)
                game.player(wait.playerId).pass();
              p.activate(p.cards(singedEmotions, { zone: "hand" })[0]!, {
                reservePayment: p
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .slice(0, 2)
                  .map((ref) => ({ kind: "card", cardId: ref.objectId })),
              });
              passEffectsStack(game);
            }
            expect(game.player(actor).cards(singedEmotions, { zone: "graveyard" })).toHaveLength(
              copies,
            );
            expect(game.state.delayedTriggers).toHaveLength(copies);
            if (opposing || expired) advanceToMain(game, other);
            if (expired) {
              advanceToMain(game, actor);
              expect(game.state.delayedTriggers).toHaveLength(0);
            }
            for (let index = 0; index < 2; index++) {
              const p = game.player(opposing ? other : actor),
                wait = game.waitState();
              if (wait.kind === "opportunity" && wait.playerId !== p.id)
                game.player(wait.playerId).pass();
              p.activate(p.cards(level, { zone: "hand" })[0]!);
              for (let step = 0; step < 2; step++) {
                const opportunity = game.waitState();
                if (opportunity.kind !== "opportunity")
                  throw new Error(`Unexpected ${opportunity.kind}`);
                game.player(opportunity.playerId).pass();
              }
              const target = opposing ? foe : hero;
              expect(game.state.objects[target]!.activeDefinitionId).toBe(
                (index === 0 ? first : second).canonicalId,
              );
              expect(game.state.objects[target]!.damage).toBe(expired ? 0 : index * copies * 4);
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              if (game.state.decision?.kind === "order-triggered-abilities")
                answerDecision(
                  game,
                  "order-triggered-abilities",
                  [...game.state.decision.pendingTriggerIds].reverse(),
                );
              passEffectsStack(game);
              expect(game.state.objects[target]!.damage).toBe(
                expired ? 0 : (index + 1) * copies * 4,
              );
              expect(game.state.objects[opposing ? hero : foe]!.damage).toBe(0);
              expect(game.state.decision).toBeNull();
            }
          });
});

import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { dungeonGuide } from "./dungeon-guide.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { spiritOfWind } from "../../DOA/champions/spirit-of-wind.ts";
import { raiSpellcrafter } from "../../DOA/champions/rai-spellcrafter.ts";
import { lorraineWanderingWarrior } from "../../DEMO22/champions/lorraine-wandering-warrior.ts";
import { silvieSlimeSovereign } from "../../P24/champions/silvie-slime-sovereign.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

/** @covers em6eEh9q8y-a1 */
describe("Dungeon Guide — random payment and level-up", () => {
  for (const actor of ["p1", "p2"])
    for (const candidates of [0, 1, 2])
      for (const accept of [false, true])
        it(`${actor}: destinations=${candidates}, accept=${accept}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              id: actor,
              champion: spiritOfWind,
              zones: {
                hand: [dungeonGuide, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
                "material-deck": [
                  trainingSword,
                  silvieSlimeSovereign,
                  ...[raiSpellcrafter, lorraineWanderingWarrior].slice(0, candidates),
                ],
                "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
              },
            },
            playerTwo: {
              id: other,
              champion: spiritOfWind,
              zones: { memory: [woodlandSquirrels], "material-deck": [lorraineWanderingWarrior] },
            },
          });
          let p = game.player(actor);
          const hero = p.card(spiritOfWind).objectId;
          const opponentMemory = game.player(other).zone("memory");
          const material = p.zone("material-deck");
          p.activate(dungeonGuide, {
            reservePayment: p
              .cards(woodlandSquirrels, { zone: "hand" })
              .map((ref) => ({ kind: "card", cardId: ref.objectId })),
          });
          const memory = p.zone("memory");
          passEffectsStack(game);
          expect(game.state.decision).toMatchObject({
            kind: "resolve-optional-effect",
            playerId: actor,
          });
          const snapshot = JSON.parse(
            JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state)),
          );
          answerDecision(game, "resolve-optional-effect", accept);
          const banished = p.zone("banishment");
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(game.program, snapshot),
          );
          p = game.player(actor);
          answerDecision(game, "resolve-optional-effect", accept);
          expect(p.zone("banishment")).toEqual(banished);
          passEffectsStack(game);
          if (accept && candidates === 2) {
            expect(game.state.decision).toMatchObject({
              kind: "resolve-level-up",
              playerId: actor,
            });
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            p = game.player(actor);
            for (const id of [
              p.card(trainingSword).objectId,
              p.card(silvieSlimeSovereign).objectId,
              game.player(other).card(lorraineWanderingWarrior).objectId,
              hero,
            ]) {
              const before = game.state;
              expect(() => answerDecision(game, "resolve-level-up", id)).toThrow();
              expect(game.state).toEqual(before);
            }
            answerDecision(game, "resolve-level-up", p.card(raiSpellcrafter).objectId);
            passEffectsStack(game);
          }
          expect(p.zone("banishment")).toHaveLength(accept ? 2 : 0);
          expect(p.zone("memory")).toHaveLength(accept ? 1 : 3);
          expect(new Set([...p.zone("banishment"), ...p.zone("memory")])).toEqual(new Set(memory));
          expect(game.player(other).zone("memory")).toEqual(opponentMemory);
          expect(
            game.state.objects[hero]!.activeDefinitionId ?? game.state.objects[hero]!.definitionId,
          ).toBe(accept && candidates > 0 ? raiSpellcrafter.canonicalId : spiritOfWind.canonicalId);
          expect(p.zone("material-deck")).toHaveLength(
            material.length - (accept && candidates > 0 ? 1 : 0),
          );
          expect(game.state.objects[hero]!.counters.enlighten ?? 0).toBe(
            accept && candidates > 0 ? 2 : 0,
          );
          expect(game.state.decision).toBeNull();
        });
});

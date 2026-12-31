import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import {
  woodlandSquirrels,
  trainingSword,
  speedPotion,
  powercell,
  chasingShadows,
} from "../index.ts";
import { createClassBonusTestChampion } from "./class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";
import { advanceToRecollection } from "./aging-potion.ts";

export function provePhaseWitherTarget(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  own: boolean,
) {
  for (const actor of ["p1", "p2"])
    for (const ownPhase of [false, true])
      for (const target of [woodlandSquirrels, trainingSword, speedPotion, chasingShadows])
        it(`${actor}: own phase=${ownPhase}, target=${target.slug}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = createClassBonusTestChampion(card, false, "activation-discount");
          const firstOwn = own ? !ownPhase : ownPhase;
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: firstOwn ? "playerOne" : "playerTwo",
            playerOne: {
              id: actor,
              champion,
              zones: {
                field: [card, target, powercell],
                graveyard: [target],
                "main-deck": [woodlandSquirrels, woodlandSquirrels],
              },
            },
            playerTwo: {
              id: other,
              champion,
              zones: {
                field: [target, powercell],
                graveyard: [target],
                "main-deck": [woodlandSquirrels, woodlandSquirrels],
              },
            },
          });
          const controller = own ? actor : other;
          const chosen = game.player(controller).card(target, { zone: "field" }).objectId;
          const opposite = game
            .player(own ? other : actor)
            .card(target, { zone: "field" }).objectId;
          if (own) advanceToRecollection(game, ownPhase ? actor : other);
          else
            for (let step = 0; step < 16 && game.state.turn.phase !== "end"; step++) {
              const wait = game.waitState();
              if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
              game.player(wait.playerId).pass();
            }
          expect(game.state.turn.phase).toBe(own ? "recollection" : "end");
          expect(game.state.objects[chosen]!.counters.wither ?? 0).toBe(0);
          if (ownPhase) {
            expect(game.state.decision).toMatchObject({
              kind: "announce-triggered-ability",
              playerId: actor,
            });
            for (const ids of [
              [],
              [opposite],
              [game.player(controller).card(champion).objectId],
              [game.player(controller).card(powercell).objectId],
              [game.player(controller).card(target, { zone: "graveyard" }).objectId],
              [chosen, chosen],
            ]) {
              const before = game.state;
              expect(() =>
                answerDecision(game, "announce-triggered-ability", {
                  targets: { "target-1": ids },
                }),
              ).toThrow();
              expect(game.state).toEqual(before);
            }
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            answerDecision(game, "announce-triggered-ability", {
              targets: { "target-1": [chosen] },
            });
            expect(game.state.objects[chosen]!.counters.wither ?? 0).toBe(0);
            passEffectsStack(game);
          } else expect(game.state.decision).toBeNull();
          expect(game.state.objects[chosen]!.counters.wither ?? 0).toBe(
            ownPhase ? (own ? 1 : 2) : 0,
          );
          expect(game.state.objects[opposite]!.counters.wither ?? 0).toBe(0);
          expect(game.state.objects[chosen]!.zone).toBe("field");
        });
}

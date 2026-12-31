import { describe } from "vitest";
import { lesserBoonOfDistance } from "./lesser-boon-of-distance.ts";

import { proveClassLockedBoon } from "../../../testing/class-locked-boon.ts";
/** @covers l8PytM9CpG-a1 */
describe("Lesser Boon of Distance — Class Locked", () => {
  proveClassLockedBoon(lesserBoonOfDistance);
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { seasonedArcher } from "../../AMB/allies/seasoned-archer.ts";
import { greaterBoonOfHorses } from "./greater-boon-of-horses.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";

/** @covers l8PytM9CpG-a2 */
describe("Lesser Boon of Distance — resolution reward and activation limit", () => {
  const ids = ["player-one", "player-two", "player-three"];
  for (const actor of ids)
    for (const owner of ids)
      for (const ally of [false, true])
        for (const negated of [false, true])
          it(`${actor}: ${owner}'s ${ally ? "ally" : "champion"}, first negated=${negated}`, () => {
            const champion = createClassBonusTestChampion(
              lesserBoonOfDistance,
              true,
              "activation-discount",
            );
            // Synthetic fast negation isolates successful resolutions from activations.
            const annul = entryConditionResponse("distance-negate", {
              kind: "negate-matching-stack-items",
              candidates: {
                kind: "stack-item",
                itemTypes: ["ability"],
                abilityKinds: ["activated"],
              },
            });
            const player = (id: string): GrandArchivePantheonPlayerSetup => ({
              id,
              name: id,
              startingChampionDefinitionId: champion.canonicalId,
              mainDeck: [
                { definitionId: seasonedArcher.canonicalId, count: 30 },
                { definitionId: annul.canonicalId, count: 10 },
              ],
              materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
              pantheon: {
                lesserBoonDefinitionId: lesserBoonOfDistance.canonicalId,
                greaterBoonDefinitionId: greaterBoonOfHorses.canonicalId,
                barrierDefinitionId: pantheonBarrier.canonicalId,
              },
            });
            let game = GrandArchiveTestEngine.start(
              [
                champion,
                lesserBoonOfDistance,
                greaterBoonOfHorses,
                pantheonBarrier,
                seasonedArcher,
                annul,
              ],
              {
                mode: "pantheon",
                firstPlayerId: actor,
                randomSeed: 43,
                players: [player("player-one"), player("player-two"), player("player-three")],
              },
              { validateDeckConstruction: false, skipPregameForTests: true },
            );
            advanceToMain(game, actor);
            for (let turn = 0; game.player(actor).zone("hand").length < 12 && turn < 14; turn++)
              advanceToMain(game, actor, game.state.turn.number);
            expect(game.player(actor).zone("hand").length).toBeGreaterThanOrEqual(12);
            const negator = game.player(actor).cards(annul, { zone: "hand" })[0]!;
            expect(negator).toBeDefined();
            const pay = (id: string, count: number) =>
              game
                .player(id)
                .zone("hand")
                .filter((ref) => ref.objectId !== negator.objectId)
                .slice(0, count)
                .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
            if (ally) {
              advanceToMain(game, owner);
              const archer = game.player(owner).cards(seasonedArcher, { zone: "hand" })[0]!;
              const payment = game
                .player(owner)
                .zone("hand")
                .filter(
                  (ref) => ref.objectId !== archer.objectId && ref.objectId !== negator.objectId,
                )
                .slice(0, 2)
                .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
              game.player(owner).activate(archer, { reservePayment: payment });
              passEffectsStack(game);
              advanceToMain(game, actor);
            }
            const boon = game.player(actor).card(lesserBoonOfDistance, { zone: "pantheon" });
            const target = game
              .player(owner)
              .card(ally ? seasonedArcher : champion, { zone: "field" }).objectId;
            const activate = (targetIds = [target], cost = 2) =>
              game.player(actor).activateAbility(boon, "l8PytM9CpG-a2", {
                targets: { "target-ranger-unit": targetIds },
                reservePayment: pay(actor, cost),
              });
            const faceDown = game.state;
            expect(() => activate()).toThrow();
            expect(game.state).toEqual(faceDown);
            game.player(actor).execute({ move: "bestow-boon", cardId: boon.objectId });
            passEffectsStack(game);
            for (let use = 1; use <= 3; use++) {
              if (use > 1) advanceToMain(game, actor, game.state.turn.number);
              const before = game.state;
              for (const targets of [
                [],
                [target, target],
                [boon.objectId],
                [game.player(owner).card(pantheonBarrier).objectId],
              ]) {
                expect(() => activate(targets)).toThrow();
                expect(game.state).toEqual(before);
              }
              expect(() => activate([target], 1)).toThrow();
              expect(game.state).toEqual(before);
              const hand = game.player(actor).zone("hand").length;
              const memory = game.player(actor).zone("memory").length;
              const deck = game.player(actor).zone("main-deck");
              activate();
              expect(game.player(actor).zone("memory")).toHaveLength(memory + 2);
              if (negated && use === 1) game.player(actor).activate(negator);
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              passEffectsStack(game);
              expect(game.state.objects[target]!.states.has("distant")).toBe(
                !(negated && use === 1),
              );
              const draw = use === 3 && !negated ? 1 : 0;
              expect(game.player(actor).zone("memory")).toHaveLength(memory + 2 + draw);
              expect(game.player(actor).zone("hand")).toHaveLength(
                hand - 2 - (negated && use === 1 ? 1 : 0),
              );
              expect(game.player(actor).zone("main-deck")).toEqual(deck.slice(draw));
              if (draw) expect(game.player(actor).zone("memory")).toContainEqual(deck[0]);
            }
            advanceToMain(game, actor, game.state.turn.number);
            const exhausted = game.state;
            expect(() => activate()).toThrow();
            expect(game.state).toEqual(exhausted);
          });
});

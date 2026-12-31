import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "./class-bonus-test-champion.ts";
import { advanceToPhase, answerDecision, passEffectsStack } from "./decisions.ts";
import { advanceToRecollection } from "./aging-potion.ts";

export function proveEntryAgility(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  cost: number,
) {
  for (const actor of ["p1", "p2"])
    for (const copies of [1, 2])
      for (const extra of [0, 2])
        it(`${actor}: ${copies} entries, ${extra} initial memory`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = enableAllTestElements(
            createClassBonusTestChampion(card, false, "activation-discount"),
          );
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              id: actor,
              champion,
              zones: {
                hand: [
                  ...Array.from({ length: copies }, () => card),
                  ...Array.from({ length: cost * copies }, () => woodlandSquirrels),
                ],
                memory: Array.from({ length: extra }, () => woodlandSquirrels),
                "main-deck": [woodlandSquirrels, woodlandSquirrels],
              },
            },
            playerTwo: {
              id: other,
              champion,
              zones: { memory: [woodlandSquirrels], "main-deck": [woodlandSquirrels] },
            },
          });
          let p = game.player(actor);
          const foreign = game.player(other).card(woodlandSquirrels, { zone: "memory" }).objectId;
          for (let index = 0; index < copies; index++) {
            const wait = game.waitState();
            if (wait.kind === "opportunity" && wait.playerId !== actor)
              game.player(wait.playerId).pass();
            p.activate(p.cards(card, { zone: "hand" })[0]!, {
              reservePayment: p
                .cards(woodlandSquirrels, { zone: "hand" })
                .slice(0, cost)
                .map((ref) => ({ kind: "card", cardId: ref.objectId })),
            });
            passEffectsStack(game);
            expect(game.state.players[p.id]!.states.agility).toBe(true);
            expect(game.state.delayedTriggers).toHaveLength(index + 1);
          }
          const memory = p.zone("memory");
          for (let step = 0; step < 16 && game.state.turn.phase !== "end"; step++) {
            const wait = game.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            game.player(wait.playerId).pass();
          }
          expect(game.state.turn.phase).toBe("end");
          expect(p.zone("memory")).toEqual(memory);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          p = game.player(actor);
          if (game.state.decision?.kind === "order-triggered-abilities")
            answerDecision(
              game,
              "order-triggered-abilities",
              [...game.state.decision.pendingTriggerIds].reverse(),
            );
          for (let step = 0; step < 32; step++) {
            passEffectsStack(game);
            if (!game.state.decision) break;
            expect(game.state.decision).toMatchObject({
              kind: "resolve-effect-choice",
              playerId: actor,
            });
            const ids = p.zone("memory").map((ref) => ref.objectId);
            const required = Math.min(3, ids.length);
            for (const invalid of [[], [foreign], [ids[0]!, ids[0]!, ids[0]!]]) {
              const before = game.state;
              expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
              expect(game.state).toEqual(before);
            }
            answerDecision(game, "resolve-effect-choice", ids.slice(-required));
          }
          const returned = Math.min(memory.length, 3 * copies);
          expect(p.zone("hand")).toHaveLength(returned);
          expect(p.zone("memory")).toHaveLength(memory.length - returned);
          expect(new Set([...p.zone("hand"), ...p.zone("memory")])).toEqual(new Set(memory));
          expect(
            game
              .player(other)
              .zone("memory")
              .map((ref) => ref.objectId),
          ).toEqual([foreign]);
          advanceToRecollection(game, other);
          expect(game.state.players[p.id]!.states.agility).toBe(false);
          expect(game.state.delayedTriggers).toHaveLength(0);
          expect(p.zone("hand")).toHaveLength(returned);
        });
}

/** One Agility 3 grant after its source has resolved. Test the delayed return, including short memory. */
export function expectAgilityThree(game: GrandArchiveTestEngine, granted: boolean) {
  const player = game.player(game.state.turn.playerId);
  const memory = player.zone("memory"),
    hand = player.zone("hand");
  const count = granted ? Math.min(memory.length, 3) : 0;
  expect(Boolean(game.state.players[player.id]!.states.agility)).toBe(granted);
  expect(game.state.delayedTriggers).toHaveLength(Number(granted));
  advanceToPhase(game, player.id, "end");
  expect(player.zone("memory")).toEqual(memory);
  passEffectsStack(game);
  if (game.state.decision) {
    expect(granted).toBe(true);
    expect(() =>
      answerDecision(
        game,
        "resolve-effect-choice",
        memory.slice(1, count).map((c) => c.objectId),
      ),
    ).toThrow();
    answerDecision(
      game,
      "resolve-effect-choice",
      memory.slice(0, count).map((c) => c.objectId),
    );
    passEffectsStack(game);
  }
  expect(player.zone("memory")).toEqual(memory.slice(count));
  expect(new Set(player.zone("hand"))).toEqual(new Set([...hand, ...memory.slice(0, count)]));
  expect(game.state.delayedTriggers).toHaveLength(0);
}

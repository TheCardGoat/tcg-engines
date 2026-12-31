import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { foresightLens } from "./foresight-lens.ts";

/** @covers drnxdiltx3-a1 */
for (const actor of ["p1", "p2"])
  for (const initial of [false, true])
    for (const change of [false, true])
      for (const deckSize of [1, 6])
        it(`${actor}, distant=${initial}, changed=${change}, deck=${deckSize}`, () => {
          const champion = createClassBonusTestChampion(
            foresightLens,
            false,
            "activation-discount",
          );
          const state = (name: string, value: boolean) =>
            entryConditionResponse(name, {
              kind: "set-object-state",
              subject: { kind: "champion", player: "controller" },
              state: "distant",
              value,
            });
          const setup = state("lens-initial", initial),
            response = state("lens-response", !initial);
          const owner = {
            champion,
            zones: {
              field: [foresightLens],
              hand: [setup, response],
              "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
            },
          };
          const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
          const game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1"),
            source = p.card(foresightLens);
          p.activate(setup);
          passEffectsStack(game);
          const deck = p.zone("main-deck"),
            other = q.zone("main-deck");
          p.activateAbility(source, "drnxdiltx3-a1");
          expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
          if (change) {
            const wait = game.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            if (wait.playerId !== actor) game.player(wait.playerId).pass();
            p.activate(response);
          }
          passEffectsStack(game);
          const decision = game.state.decision;
          expect(decision?.kind).toBe("resolve-glimpse");
          if (decision?.kind !== "resolve-glimpse") throw new Error("Expected glimpse decision");
          const count = Math.min(deckSize, initial !== change ? 4 : 2);
          expect(decision.cardIds).toEqual(deck.slice(0, count).map((c) => c.objectId));
          const before = structuredClone(game.state);
          if (count > 1) {
            expect(() =>
              answerDecision(game, "resolve-glimpse", {
                kind: "reorder",
                top: [decision.cardIds[0], decision.cardIds[0]],
                bottom: [],
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          const first = decision.cardIds[0]!,
            remaining = decision.cardIds.slice(1);
          answerDecision(game, "resolve-glimpse", {
            kind: "reorder",
            top: remaining,
            bottom: [first],
          });
          passEffectsStack(game);
          expect(p.zone("main-deck").map((c) => c.objectId)).toEqual([
            ...remaining,
            ...deck.slice(count).map((c) => c.objectId),
            first,
          ]);
          expect(q.zone("main-deck")).toEqual(other);
        });

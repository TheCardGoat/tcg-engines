import { describe } from "vitest";
import { lunarSeer } from "./lunar-seer.ts";

import { proveStarcallingCard } from "../../../testing/starcalling-card.ts";
/** @covers qjt0ooffy4-a1 */
describe("lunarSeer Starcalling", () => proveStarcallingCard(lunarSeer, 1, "ally"));

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers qjt0ooffy4-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const rested of [false, true])
      for (const size of [0, 1, 2, 5])
        for (const mode of ["top", "bottom", "split"] as const)
          it(`${actor}: class=${bonus}, rested=${rested}, deck=${size}, ${mode}`, () => {
            const champion = enableAllTestElements(
              createClassBonusTestChampion(lunarSeer, bonus, "activation-discount"),
            );
            const rest = entryConditionResponse("lunar-seer-rest", {
              kind: "rest",
              subject: {
                kind: "each",
                collection: {
                  zones: ["field"],
                  player: "controller",
                  filter: { kind: "name", value: "Lunar Seer" },
                },
              },
            });
            const owner = {
              champion,
              zones: {
                field: [lunarSeer],
                hand: [lunarSeer, rest],
                "main-deck": Array.from({ length: size }, () => woodlandSquirrels),
              },
            };
            const foe = {
              champion,
              zones: { field: [lunarSeer], "main-deck": [woodlandSquirrels, woodlandSquirrels] },
            };
            let game = GrandArchiveTestEngine.startFixture({
              firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
              playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
              playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
            });
            const p = game.player(actor),
              q = game.player(actor === "p1" ? "p2" : "p1");
            const source = p.card(lunarSeer, { zone: "field" });
            if (rested) {
              p.activate(rest);
              passEffectsStack(game);
            }
            const deck = p.zone("main-deck"),
              otherDeck = q.zone("main-deck"),
              hand = p.zone("hand");
            const before = structuredClone(game.state);
            expect(() =>
              p.activateAbility(p.card(lunarSeer, { zone: "hand" }), "qjt0ooffy4-a2"),
            ).toThrow();
            expect(game.state).toEqual(before);
            if (!bonus || rested) {
              expect(() => p.activateAbility(source, "qjt0ooffy4-a2")).toThrow();
              expect(game.state).toEqual(before);
              return;
            }
            p.activateAbility(source, "qjt0ooffy4-a2");
            expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
            expect(p.zone("main-deck")).toEqual(deck);
            expect(game.state.decision).toBeNull();
            const paid = structuredClone(game.state);
            expect(() => p.activateAbility(source, "qjt0ooffy4-a2")).toThrow();
            expect(game.state).toEqual(paid);
            game = restoreImbuedEntry(game);
            passEffectsStack(game);
            if (size) {
              const decision = game.state.decision;
              if (decision?.kind !== "resolve-glimpse") throw Error("Expected Glimpse decision");
              const ids = deck.slice(0, 2).map((c) => c.objectId);
              expect(decision.playerId).toBe(p.id);
              expect(decision.cardIds).toEqual(ids);
              game = restoreImbuedEntry(game);
              for (const top of [
                ids.slice(1),
                [...ids, ids[0]!],
                [otherDeck[0]!.objectId, ...ids.slice(1)],
                [source.objectId, ...ids.slice(1)],
              ]) {
                const pending = structuredClone(game.state);
                expect(() =>
                  answerDecision(game, "resolve-glimpse", { kind: "reorder", top, bottom: [] }),
                ).toThrow();
                expect(game.state).toEqual(pending);
              }
              const looked = deck.slice(0, 2).reverse();
              const split = mode === "top" ? looked.length : mode === "bottom" ? 0 : 1;
              answerDecision(game, "resolve-glimpse", {
                kind: "reorder",
                top: looked.slice(0, split).map((c) => c.objectId),
                bottom: looked.slice(split).map((c) => c.objectId),
              });
              passEffectsStack(game);
              expect(game.player(actor).zone("main-deck")).toEqual([
                ...looked.slice(0, split),
                ...deck.slice(2),
                ...looked.slice(split),
              ]);
            } else expect(game.player(actor).zone("main-deck")).toEqual([]);
            expect(game.player(actor).zone("hand")).toEqual(hand);
            expect(game.player(q.id).zone("main-deck")).toEqual(otherDeck);
            expect(game.state.objects[q.card(lunarSeer).objectId]!.states.has("rested")).toBe(
              false,
            );
            expect(game.state.decision).toBeNull();
            expect(game.state.stack).toHaveLength(0);
          });

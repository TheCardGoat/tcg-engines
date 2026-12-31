import { describe } from "vitest";
import { corhaziOutlook } from "./corhazi-outlook.ts";

import { proveOnEnterCounter } from "../../../testing/on-enter-counter.ts";
/** @covers rw8qq1uwq8-a1 */
describe("corhaziOutlook — entry counters", () => {
  proveOnEnterCounter({
    card: corhaziOutlook,
    abilityId: "rw8qq1uwq8-a1",
    counter: "preparation",
    amount: 1,
    self: false,
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { baubleOfMending } from "../../DOA/items/bauble-of-mending.ts";

/** @covers rw8qq1uwq8-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const ownTurn of [false, true])
      for (const preparation of [0, 1, 2])
        for (const bottom of [false, true])
          it(`${actor}: class=${bonus}, own turn=${ownTurn}, preparation=${preparation}, bottom=${bottom}`, () => {
            const setup = entryConditionResponse(`outlook-prep-${preparation}`, {
              kind: "add-counter",
              subject: { kind: "champion", player: "controller" },
              counter: "preparation",
              amount: preparation,
            });
            const draw = entryConditionResponse("outlook-response", {
              kind: "draw",
              player: "controller",
              amount: 1,
            });
            const champion = createClassBonusTestChampion(
              corhaziOutlook,
              bonus,
              "activation-discount",
            );
            const owner = {
              champion,
              zones: {
                field: [corhaziOutlook],
                hand: [setup, draw],
                "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
              },
            };
            const foe = {
              champion,
              zones: {
                field: [baubleOfMending],
                hand: [draw, draw, draw],
                "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
              },
            };
            let game = GrandArchiveTestEngine.startFixture({
              firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
              playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
              playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
            });
            const p = game.player(actor),
              q = game.player(actor === "p1" ? "p2" : "p1");
            const hero = p.card(champion).objectId;
            p.activate(setup);
            passEffectsStack(game);
            if (!ownTurn) {
              advanceToMain(game, q.id);
              game.player(q.id).pass();
            }
            const before = structuredClone(game.state);
            if (!bonus || !ownTurn || preparation === 0) {
              expect(() =>
                game.player(actor).activateAbility(corhaziOutlook, "rw8qq1uwq8-a2"),
              ).toThrow();
              expect(game.state).toEqual(before);
              return;
            }
            game.player(actor).activateAbility(corhaziOutlook, "rw8qq1uwq8-a2");
            expect(game.state.objects[hero]?.counters.preparation).toBe(preparation - 1);
            game.player(actor).pass();
            // The opponent may respond before the prohibition resolves.
            const opponentDeck = [...game.state.zones[q.id]["main-deck"]];
            game.player(q.id).activate(game.player(q.id).cards(draw, { zone: "hand" })[0]!);
            passEffectsStack(game);
            expect(game.state.zones[q.id].hand).toContain(opponentDeck[0]);
            const deck = [...game.state.zones[p.id]["main-deck"]];
            expect(game.state.decision).toMatchObject({
              kind: "resolve-glimpse",
              playerId: p.id,
              cardIds: [deck[0]],
            });
            game = restoreImbuedEntry(game);
            const choosing = structuredClone(game.state);
            expect(() =>
              answerDecision(game, "resolve-glimpse", {
                kind: "reorder",
                top: [deck[1]!],
                bottom: [],
              }),
            ).toThrow();
            expect(game.state).toEqual(choosing);
            answerDecision(game, "resolve-glimpse", {
              kind: "reorder",
              top: bottom ? [] : [deck[0]!],
              bottom: bottom ? [deck[0]!] : [],
            });
            passEffectsStack(game);
            expect(game.state.zones[p.id]["main-deck"]).toEqual(
              bottom ? [...deck.slice(1), deck[0]] : deck,
            );
            game = restoreImbuedEntry(game);
            game.player(actor).pass();
            const forbidden = structuredClone(game.state);
            expect(() =>
              game.player(q.id).activate(game.player(q.id).cards(draw, { zone: "hand" })[0]!),
            ).toThrow();
            expect(game.state).toEqual(forbidden);
            // The restriction is on cards, not activated abilities.
            game
              .player(q.id)
              .activateAbility(baubleOfMending, "hLHpI5rHIK-a1", { targets: { "target-1": [] } });
            passEffectsStack(game);
            game.player(actor).activate(draw);
            passEffectsStack(game);
            advanceToMain(game, q.id);
            game.player(q.id).activate(game.player(q.id).cards(draw, { zone: "hand" })[0]!);
            passEffectsStack(game);
            expect(game.state.stack).toHaveLength(0);
            expect(game.state.decision).toBeNull();
          });

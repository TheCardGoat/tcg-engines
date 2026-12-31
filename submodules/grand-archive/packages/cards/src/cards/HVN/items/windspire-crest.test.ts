import { describe } from "vitest";
import { windspireCrest } from "./windspire-crest.ts";
import { proveBanishItemDraw } from "../../../testing/banish-item-draw.ts";
/** @covers lzfkc8ntn4-a2 */
describe("windspireCrest — banish to draw", () => {
  proveBanishItemDraw({
    card: windspireCrest,
    abilityId: "lzfkc8ntn4-a2",
    cost: 4,
    destination: "hand",
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers lzfkc8ntn4-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const glimmer of [0, 1, 2, 3])
      for (const rested of [false, true])
        it(`${actor}: Diao Chan=${bonus}, glimmer=${glimmer}, rested=${rested}`, () => {
          const champion = lineageTestChampion(bonus ? "Diao Chan" : "Other", 0);
          const setup = entryConditionResponse(`windspire-${glimmer}-${rested}`, {
            kind: "sequence",
            effects: [
              {
                kind: "add-counter",
                subject: { kind: "champion", player: "controller" },
                counter: { named: "glimmer" },
                amount: glimmer,
              },
              ...(rested
                ? [
                    {
                      kind: "rest" as const,
                      subject: {
                        kind: "each" as const,
                        collection: {
                          zones: ["field" as const],
                          player: "controller" as const,
                          filter: { kind: "type" as const, oneOf: ["ITEM" as const] },
                        },
                      },
                    },
                  ]
                : []),
            ],
          });
          const owner = {
            champion,
            zones: {
              field: [windspireCrest, giantTortoise, woodlandSquirrels],
              graveyard: [giantTortoise],
              hand: [setup, woodlandSquirrels, woodlandSquirrels],
            },
          };
          const foe = {
            champion: lineageTestChampion("Opponent", 0),
            zones: { field: [giantTortoise] },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(windspireCrest).objectId,
            hero = p.card(champion).objectId;
          const selected = p.card(giantTortoise, { zone: "field" }).objectId;
          const unselected = p.card(woodlandSquirrels, { zone: "field" }).objectId;
          const opponent = q.card(giantTortoise).objectId;
          const graveyard = p.card(giantTortoise, { zone: "graveyard" }).objectId;
          p.activate(setup);
          passEffectsStack(game);
          const payment = p
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          const before = structuredClone(game.state);
          expect(() =>
            p.activateAbility(windspireCrest, "lzfkc8ntn4-a1", {
              reservePayment: payment.slice(0, 1),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          if (!bonus || glimmer < 2 || rested) {
            expect(() =>
              p.activateAbility(windspireCrest, "lzfkc8ntn4-a1", { reservePayment: payment }),
            ).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(windspireCrest, "lzfkc8ntn4-a1", { reservePayment: payment });
          expect(game.state.objects[source]?.states.has("rested")).toBe(true);
          expect(game.state.objects[hero]?.counters["named:glimmer"] ?? 0).toBe(glimmer - 2);
          expect(game.state.zones[p.id].memory).toHaveLength(2);
          expect(game.state.objects[selected]?.counters.buff ?? 0).toBe(0);
          passEffectsStack(game);
          expect(game.state.decision).toMatchObject({
            kind: "resolve-effect-choice",
            playerId: p.id,
          });
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              serializeGrandArchiveMatchSnapshot(game.state),
            ),
          );
          for (const invalid of [
            [source],
            [hero],
            [opponent],
            [graveyard],
            [],
            [selected, unselected],
          ]) {
            const choosing = structuredClone(game.state);
            expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
            expect(game.state).toEqual(choosing);
          }
          answerDecision(game, "resolve-effect-choice", [selected]);
          passEffectsStack(game);
          expect(game.state.objects[selected]?.counters.buff).toBe(1);
          expect(game.state.objects[unselected]?.counters.buff ?? 0).toBe(0);
          expect(game.state.objects[opponent]?.counters.buff ?? 0).toBe(0);
          expect(game.state.objects[source]?.zone).toBe("field");
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });

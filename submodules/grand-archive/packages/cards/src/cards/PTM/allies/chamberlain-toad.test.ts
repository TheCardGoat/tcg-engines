import { describe } from "vitest";

import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { chamberlainToad } from "./chamberlain-toad.ts";

/** @covers vgu1C2Lw6e-a3 */
describe("Chamberlain Toad — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: chamberlainToad });
});

import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { advanceToRecollection } from "../../../testing/aging-potion.ts";

const restFixture: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "toad-rest-fixture",
  slug: "toad-rest-fixture",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      id: "toad-rest-fixture:face:default",
      catalogId: "toad-rest-fixture",
      name: "Test rest allies",
      cost: { kind: "none" },
      typeLine: { types: ["ITEM"], classes: ["TAMER"], subtypes: [], supertypes: [] },
      elements: ["NORM"],
      stats: {},
      rulesText: "Test rest allies.",
      abilities: [
        {
          id: "toad-rest-fixture-a1",
          kind: "activated",
          activation: "ability",
          text: "Rest your allies.",
          cost: { kind: "pay-reserve", amount: 0 },
          effect: {
            kind: "rest",
            subject: {
              kind: "each",
              collection: {
                zones: ["field"],
                player: "controller",
                filter: { kind: "type", oneOf: ["ALLY"] },
              },
            },
          },
        },
      ],
    },
  },
};

/** @covers vgu1C2Lw6e-a2 */
describe("Chamberlain Toad — recollection wake and temporary Taunt", () => {
  for (const actor of ["p1", "p2"])
    for (const matching of [false, true])
      for (const rested of [false, true])
        for (const timing of [
          "own-main",
          "opponent-main",
          "own-recollection",
          "opponent-recollection",
        ] as const)
          it(`${actor}: class=${matching}, rested=${rested}, ${timing}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const champion = createClassBonusTestChampion(
              chamberlainToad,
              matching,
              "activation-discount",
            );
            const deck = Array.from({ length: 16 }, () => woodlandSquirrels);
            let game = GrandArchiveTestEngine.startFixture({
              playerOne: {
                id: actor,
                champion,
                zones: {
                  field: [chamberlainToad, woodlandSquirrels, restFixture],
                  hand: [woodlandSquirrels, woodlandSquirrels],
                  "main-deck": deck,
                },
              },
              playerTwo: {
                id: other,
                champion,
                zones: { field: [woodlandSquirrels], "main-deck": deck },
              },
            });
            const turnPlayer = timing.startsWith("own") ? actor : other;
            if (timing.endsWith("recollection")) advanceToRecollection(game, turnPlayer);
            else advanceToMain(game, turnPlayer);
            const opportunity = () => {
              const wait = game.waitState();
              if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
              if (wait.playerId !== actor) game.player(wait.playerId).pass();
            };
            opportunity();
            if (rested) {
              game.player(actor).activateAbility(restFixture, "toad-rest-fixture-a1");
              passEffectsStack(game);
              opportunity();
            }
            const source = game.player(actor).card(chamberlainToad).objectId;
            const untouched = game
              .player(actor)
              .card(woodlandSquirrels, { zone: "field" }).objectId;
            expect(game.state.objects[source]!.states.has("rested")).toBe(rested);
            const reservePayment = game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
            const before = game.state;
            const enabled = matching && timing === "opponent-recollection";
            if (!enabled) {
              expect(() =>
                game
                  .player(actor)
                  .activateAbility(chamberlainToad, "vgu1C2Lw6e-a2", { reservePayment }),
              ).toThrow();
              expect(game.state).toEqual(before);
              return;
            }
            expect(() =>
              game.player(actor).activateAbility(chamberlainToad, "vgu1C2Lw6e-a2", {
                reservePayment: reservePayment.slice(1),
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            game
              .player(actor)
              .activateAbility(chamberlainToad, "vgu1C2Lw6e-a2", { reservePayment });
            for (const payment of reservePayment)
              expect(game.state.objects[payment.cardId]!.zone).toBe("memory");
            expect(game.state.objects[source]!.states.has("rested")).toBe(rested);
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            passEffectsStack(game);
            const taunt = (id: typeof source) =>
              grandArchiveObjectActiveKeywords(
                game.program,
                game.state,
                game.state.objects[id]!,
              ).some((keyword) => keyword.name === "taunt");
            expect(game.state.objects[source]!.states.has("rested")).toBe(false);
            expect(game.state.objects[untouched]!.states.has("rested")).toBe(rested);
            expect(taunt(source)).toBe(true);
            expect(taunt(untouched)).toBe(false);
            advanceToMain(game, other);
            const preAttack = game.state;
            expect(() =>
              game
                .player(other)
                .declareAttack(woodlandSquirrels, game.player(actor).card(champion)),
            ).toThrow();
            expect(game.state).toEqual(preAttack);
            game
              .player(other)
              .declareAttack(woodlandSquirrels, game.player(actor).card(chamberlainToad));
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(preAttack))),
              ),
            );
            advanceToRecollection(game, actor);
            expect(taunt(source)).toBe(false);
          });
});

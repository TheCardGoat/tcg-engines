import { describe, expect, it } from "vitest";

import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { fountSeraphim } from "./fount-seraphim.ts";

import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveCard, GrandArchiveAbilityDefinition } from "@tcg/grand-archive-types";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lesserBoonOfDistance } from "../../PP1/boons/lesser-boon-of-distance.ts";
import { greaterBoonOfDetachment } from "../../PP1/boons/greater-boon-of-detachment.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain } from "../../../testing/decisions.ts";
import { settleEntryReplacements } from "../../../testing/temporary-entry-replacement.ts";

import { stellarionShift } from "../../DTR/actions/stellarion-shift.ts";

/** @covers k4pjo6lVMO-a1 */
describe("Fount Seraphim — Imbue keyword", () => {
  proveImbueKeyword({
    card: fountSeraphim,
    cost: { kind: "reserve", amount: 3 },
    threshold: 2,
    requirement: "advanced",
  });
});

/** @covers k4pjo6lVMO-a3 */
const source = fountSeraphim;
for (const actor of ["p1", "p2", "p3"])
  for (const imbue of ["threshold", "shortfall", "declined"] as const)
    for (const removed of [false, true])
      it(`${actor}: entry effect with ${imbue}, removed=${removed}, expires next own turn`, () => {
        const base = enableAllTestElements(
          createClassBonusTestChampion(source, false, "activation-discount"),
        );
        const sourceName = requireSingleFace(source).name;
        const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
          ...base,
          layout: {
            kind: "single-faced",
            face: {
              ...requireSingleFace(base),
              abilities: [
                {
                  id: "entry-pantheon-setup-a1",
                  kind: "activated",
                  activation: "ability",
                  text: "Provide the actual Fount and its payment cards.",
                  cost: { kind: "pay-reserve", amount: 0 },
                  effect: {
                    kind: "sequence",
                    effects: [
                      {
                        kind: "generate",
                        card: source.canonicalId,
                        player: "controller",
                        destination: { zone: "hand" },
                      },
                      ...[
                        stellarionShift,
                        stellarionShift,
                        woodlandSquirrels,
                        woodlandSquirrels,
                      ].map((card) => ({
                        kind: "generate" as const,
                        card: card.canonicalId,
                        player: "controller" as const,
                        destination: { zone: "hand" as const },
                      })),
                    ],
                  },
                },
                {
                  id: "entry-pantheon-setup-a2",
                  kind: "activated",
                  activation: "ability",
                  text: "Generate an ally.",
                  cost: { kind: "pay-reserve", amount: 0 },
                  effect: {
                    kind: "generate",
                    card: woodlandSquirrels.canonicalId,
                    player: "controller",
                    destination: { zone: "field" },
                  },
                },
                {
                  id: "entry-pantheon-setup-a3",
                  kind: "activated",
                  activation: "ability",
                  text: "Destroy the replacement source.",
                  cost: { kind: "pay-reserve", amount: 0 },
                  effect: {
                    kind: "destroy",
                    subject: {
                      kind: "each",
                      collection: { zones: ["field"], filter: { kind: "name", value: sourceName } },
                    },
                  },
                },
              ],
            },
          },
        };
        const setup = (id: string): GrandArchivePantheonPlayerSetup => ({
          id,
          name: id,
          startingChampionDefinitionId: champion.canonicalId,
          mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 40 }],
          materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
          pantheon: {
            lesserBoonDefinitionId: lesserBoonOfDistance.canonicalId,
            greaterBoonDefinitionId: greaterBoonOfDetachment.canonicalId,
            barrierDefinitionId: pantheonBarrier.canonicalId,
          },
        });
        let game = GrandArchiveTestEngine.start(
          [
            champion,
            source,
            stellarionShift,
            woodlandSquirrels,
            lesserBoonOfDistance,
            greaterBoonOfDetachment,
            pantheonBarrier,
          ],
          {
            mode: "pantheon",
            randomSeed: 73,
            firstPlayerId: actor,
            players: [setup("p1"), setup("p2"), setup("p3")],
          },
          { validateDeckConstruction: false, skipPregameForTests: true },
        );
        advanceToMain(game, actor);
        const priority = (id: string) => {
          for (let i = 0; i < 3; i++) {
            const wait = game.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            if (wait.playerId === id) return;
            game.player(wait.playerId).pass();
          }
          throw new Error("Missing priority");
        };
        game.player(actor).activateAbility(champion, "entry-pantheon-setup-a1");
        settleEntryReplacements(game);
        const p = game.player(actor);
        const donors = p
          .cards(stellarionShift, { zone: "hand" })
          .slice(0, imbue === "shortfall" ? 1 : 2);
        const fillers = p.cards(woodlandSquirrels, { zone: "hand" }).slice(0, 3 - donors.length);
        const sourceId = p.card(source, { zone: "hand" }).objectId;
        p.activate(source, {
          revealForImbue: imbue !== "declined",
          reservePayment: [...donors, ...fillers].map(({ objectId }) => ({
            kind: "card" as const,
            cardId: objectId,
          })),
        });
        const restore = () => {
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
        };
        restore();
        settleEntryReplacements(game);
        expect(game.state.objects[sourceId]!.zone).toBe("field");
        if (removed) {
          priority(actor);
          game.player(actor).activateAbility(champion, "entry-pantheon-setup-a3");
          settleEntryReplacements(game);
          expect(game.state.objects[sourceId]!.zone).toBe("graveyard");
          restore();
        }
        const order = [...game.state.turnOrder];
        const start = order.indexOf(p.id);
        for (let round = 0; round < 4; round++) {
          if (round) advanceToMain(game, order[(start + round) % 3]!, game.state.turn.number);
          for (const entrant of order) {
            priority(entrant);
            const before = new Set(
              game
                .player(entrant)
                .cards(woodlandSquirrels, { zone: "field" })
                .map((c) => c.objectId),
            );
            game.player(entrant).activateAbility(champion, "entry-pantheon-setup-a2");
            restore();
            settleEntryReplacements(game);
            const added = game
              .player(entrant)
              .cards(woodlandSquirrels, { zone: "field" })
              .filter((c) => !before.has(c.objectId));
            expect(added).toHaveLength(1);
            expect(game.state.objects[added[0]!.objectId]!.states.has("rested")).toBe(
              imbue === "threshold" && entrant !== actor && round < 3,
            );
          }
        }
      });

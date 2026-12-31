import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { coiledFatestone } from "./coiled-fatestone.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers ulh4lplwqe-a1 */
describe("Coiled Fatestone — random discard and fire-only replacement draws", () => {
  for (const actor of ["p1", "p2"])
    for (const pattern of [
      [],
      [false],
      [true],
      [false, false],
      [true, true],
      [false, true, false, true],
    ])
      for (const seed of [1, 2, 3, 4])
        it(`${actor}: hand=${pattern.join(",")}, seed=${seed}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = createClassBonusTestChampion(
            coiledFatestone,
            false,
            "activation-discount",
          );
          const game = GrandArchiveTestEngine.startFixture({
            randomSeed: seed,
            playerOne: {
              id: actor,
              champion,
              zones: {
                hand: [
                  coiledFatestone,
                  woodlandSquirrels,
                  woodlandSquirrels,
                  ...pattern.map((fire) => (fire ? fireball : woodlandSquirrels)),
                ],
                "main-deck": Array.from({ length: 4 }, () => woodlandSquirrels),
                graveyard: [fireball],
              },
            },
            playerTwo: {
              id: other,
              champion,
              zones: { hand: [fireball, fireball], "main-deck": [woodlandSquirrels] },
            },
          });
          const p = game.player(actor);
          const payment = p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 2)
            .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
          p.activate(coiledFatestone, { reservePayment: payment });
          // Resolve the card, but retain its real On Enter trigger before any random discard.
          for (
            let step = 0;
            step < 4 && game.state.objects[p.card(coiledFatestone).objectId]!.zone !== "field";
            step++
          ) {
            const wait = game.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            game.player(wait.playerId).pass();
          }
          expect(
            game.state.stack.some(
              (item) => item.kind === "triggered-ability" && item.ability.id === "ulh4lplwqe-a1",
            ),
          ).toBe(true);
          const remaining = p.zone("hand").map((card) => card.objectId);
          expect(remaining).toHaveLength(pattern.length);
          const opposingHand = game.player(other).zone("hand");
          const preexistingGraveyard = p.zone("graveyard");
          const restored = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          passEffectsStack(game);
          passEffectsStack(restored);
          expect(game.state.decision).toBeFalsy();
          expect(game.state.stack).toHaveLength(0);
          expect(serializeGrandArchiveMatchSnapshot(restored.state)).toEqual(
            serializeGrandArchiveMatchSnapshot(game.state),
          );
          const discarded = remaining.filter((id) => game.state.objects[id]!.zone === "graveyard");
          expect(discarded).toHaveLength(Math.min(2, pattern.length));
          const fireDiscarded = discarded.filter(
            (id) => game.state.objects[id]!.definitionId === fireball.canonicalId,
          ).length;
          expect(p.zone("hand")).toHaveLength(pattern.length - discarded.length + fireDiscarded);
          expect(p.zone("main-deck")).toHaveLength(4 - fireDiscarded);
          expect(p.zone("graveyard")).toHaveLength(preexistingGraveyard.length + discarded.length);
          expect(game.player(other).zone("hand")).toEqual(opposingHand);
          expect(game.player(other).zone("main-deck")).toHaveLength(1);
          for (const cost of payment) expect(game.state.objects[cost.cardId]!.zone).toBe("memory");
        });
});

import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";

/** @covers ulh4lplwqe-a2 */
describe("Coiled Fatestone — champion damage and transformation threshold", () => {
  for (const actor of ["p1", "p2"])
    for (const bonus of [false, true])
      for (const initial of [0, 1, 2, 4])
        it(`${actor}: Guo Jia=${bonus}, initial age=${initial}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const base = createClassBonusTestChampion(coiledFatestone, false, "activation-discount");
          const champion = {
            ...base,
            layout: {
              kind: "single-faced" as const,
              face: {
                ...requireSingleFace(base),
                lineageName: bonus ? "Guo Jia" : "Test Champion",
              },
            },
          };
          const setup = entryConditionResponse(`coiled-age-${initial}`, {
            kind: "add-counter",
            subject: {
              kind: "each",
              collection: {
                zones: ["field"],
                player: "controller",
                filter: { kind: "type", oneOf: ["ITEM"] },
              },
            },
            counter: { named: "age" },
            amount: initial,
          });
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              id: actor,
              champion,
              zones: {
                field: [coiledFatestone],
                hand: [setup, woodlandSquirrels, woodlandSquirrels],
              },
            },
            playerTwo: { id: other, champion, zones: { field: [coiledFatestone] } },
          });
          const source = game.player(actor).card(coiledFatestone).objectId;
          const opposite = game.player(other).card(coiledFatestone).objectId;
          game.player(actor).activate(setup);
          passEffectsStack(game);
          const freshPayment = () =>
            game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 1)
              .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
          const payment = freshPayment();
          const activate = (pay = freshPayment()) =>
            game
              .player(actor)
              .activateAbility(coiledFatestone, "ulh4lplwqe-a2", { reservePayment: pay });
          const before = game.state;
          expect(() => activate([])).toThrow();
          expect(game.state).toEqual(before);
          if (!bonus) {
            expect(() => activate()).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          activate();
          expect(game.state.objects[source]!.states.has("rested")).toBe(true);
          expect(game.state.objects[source]!.face).toBe("default");
          expect(game.state.objects[source]!.counters["named:age"] ?? 0).toBe(initial);
          expect(game.state.objects[payment[0]!.cardId]!.zone).toBe("memory");
          for (const who of [actor, other])
            expect(game.markedDamage(game.player(who).card(champion).objectId)).toBe(0);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          passEffectsStack(game);
          for (const who of [actor, other])
            expect(game.markedDamage(game.player(who).card(champion).objectId)).toBe(1);
          expect(game.state.objects[source]!.face).toBe(initial >= 2 ? "transformed" : "default");
          expect(game.state.objects[source]!.counters["named:age"] ?? 0).toBe(
            initial >= 2 ? 0 : initial + 1,
          );
          expect(game.state.objects[source]!.states.has("rested")).toBe(true);
          expect(game.state.objects[opposite]!.face).toBe("default");
          expect(game.state.objects[opposite]!.counters["named:age"] ?? 0).toBe(0);
          expect(freshPayment()).toHaveLength(1);
          expect(game.waitState()).toMatchObject({ kind: "opportunity", playerId: actor });
          const after = game.state;
          expect(() => activate()).toThrow();
          expect(game.state).toEqual(after);
        });
});

import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";

/** @covers emszllu6dm-a1 */
describe("Serpentine Judicator — recovery prohibition follows the active face and field presence", () => {
  for (const actor of ["p1", "p2"])
    for (const transformed of [false, true])
      for (const own of [false, true])
        for (const removal of ["none", "before", "response"] as const)
          it(`${actor}: transformed=${transformed}, recover own=${own}, removal=${removal}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const base = createClassBonusTestChampion(
              coiledFatestone,
              false,
              "activation-discount",
            );
            const champion = {
              ...base,
              layout: {
                kind: "single-faced" as const,
                face: { ...requireSingleFace(base), lineageName: "Guo Jia" },
              },
            };
            const setup = entryConditionResponse("judicator-setup", {
              kind: "sequence",
              effects: [
                {
                  kind: "deal-damage",
                  source: { kind: "source" },
                  recipient: {
                    kind: "each",
                    collection: { zones: ["field"], filter: { kind: "type", oneOf: ["CHAMPION"] } },
                  },
                  amount: 6,
                },
                {
                  kind: "add-counter",
                  subject: {
                    kind: "each",
                    collection: {
                      zones: ["field"],
                      filter: { kind: "name", value: "Coiled Fatestone" },
                    },
                  },
                  counter: { named: "age" },
                  amount: 2,
                },
              ],
            });
            const remove = entryConditionResponse("judicator-remove", {
              kind: "destroy",
              subject: {
                kind: "each",
                collection: {
                  zones: ["field"],
                  filter: {
                    kind: "any",
                    filters: [
                      { kind: "name", value: "Coiled Fatestone" },
                      { kind: "name", value: "Serpentine Judicator" },
                    ],
                  },
                },
              },
            });
            let game = GrandArchiveTestEngine.startFixture({
              playerOne: {
                id: actor,
                champion,
                zones: {
                  field: [coiledFatestone, potionOfHealing],
                  hand: [setup, remove, woodlandSquirrels],
                },
              },
              playerTwo: { id: other, champion, zones: { field: [potionOfHealing] } },
            });
            const source = game.player(actor).card(coiledFatestone).objectId;
            game.player(actor).activate(setup);
            passEffectsStack(game);
            if (transformed) {
              game.player(actor).activateAbility(coiledFatestone, "ulh4lplwqe-a2", {
                reservePayment: [
                  { kind: "card", cardId: game.player(actor).card(woodlandSquirrels).objectId },
                ],
              });
              passEffectsStack(game);
            }
            expect(game.state.objects[source]!.face).toBe(transformed ? "transformed" : "default");
            const damage = transformed ? 7 : 6;
            for (const who of [actor, other])
              expect(game.markedDamage(game.player(who).card(champion).objectId)).toBe(damage);
            if (removal === "before") {
              game.player(actor).activate(remove);
              passEffectsStack(game);
              expect(game.state.objects[source]!.zone).toBe("graveyard");
            }
            const recovering = own ? actor : other;
            if (!own) game.player(actor).pass();
            expect(game.waitState()).toMatchObject({ kind: "opportunity", playerId: recovering });
            const potion = game.player(recovering).card(potionOfHealing).objectId;
            game.player(recovering).activateAbility(potionOfHealing, "qtb31x97n2-a2");
            expect(game.state.objects[potion]!.zone).toBe("graveyard");
            expect(game.markedDamage(game.player(recovering).card(champion).objectId)).toBe(damage);
            if (removal === "response") {
              const wait = game.waitState();
              if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
              if (wait.playerId !== actor) game.player(wait.playerId).pass();
              game.player(actor).activate(remove);
              for (let step = 0; step < 8 && game.state.stack.length > 1; step++) {
                const next = game.waitState();
                if (next.kind !== "opportunity") throw new Error(`Unexpected ${next.kind}`);
                game.player(next.playerId).pass();
              }
              expect(game.state.objects[source]!.zone).toBe("graveyard");
              expect(game.state.stack).toHaveLength(1);
              expect(game.markedDamage(game.player(recovering).card(champion).objectId)).toBe(
                damage,
              );
            }
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            passEffectsStack(game);
            const prohibited = transformed && !own && removal === "none";
            expect(game.markedDamage(game.player(recovering).card(champion).objectId)).toBe(
              prohibited ? damage : damage - 5,
            );
            expect(
              game.markedDamage(game.player(own ? other : actor).card(champion).objectId),
            ).toBe(damage);
            expect(game.state.decision).toBeFalsy();
            expect(game.state.stack).toHaveLength(0);
          });
});

import type { GrandArchiveCard, GrandArchiveAbilityDefinition } from "@tcg/grand-archive-types";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import { lesserBoonOfDistance } from "../../PP1/boons/lesser-boon-of-distance.ts";
import { greaterBoonOfDetachment } from "../../PP1/boons/greater-boon-of-detachment.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";
import { advanceToMain } from "../../../testing/decisions.ts";

it.each(["p1", "p2", "p3"])(
  "Serpentine Judicator prevents both Pantheon opponents recovering: controller %s",
  (actor) => {
    const base = createClassBonusTestChampion(coiledFatestone, false, "activation-discount");
    const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
      ...base,
      layout: {
        kind: "single-faced",
        face: {
          ...requireSingleFace(base),
          abilities: [
            {
              id: "judicator-pantheon-setup-a1",
              kind: "activated",
              activation: "ability",
              cost: { kind: "pay-reserve", amount: 0 },
              text: "Synthetic setup for the actual transformed card.",
              effect: {
                kind: "sequence",
                effects: [
                  {
                    kind: "generate",
                    card: coiledFatestone.canonicalId,
                    player: "controller",
                    destination: { zone: "field" },
                  },
                  {
                    kind: "transform",
                    subject: {
                      kind: "each",
                      collection: {
                        zones: ["field"],
                        filter: { kind: "name", value: "Coiled Fatestone" },
                      },
                    },
                  },
                  {
                    kind: "destroy",
                    subject: {
                      kind: "each",
                      collection: {
                        zones: ["field"],
                        filter: { kind: "subtype", oneOf: ["BARRIER"] },
                      },
                    },
                  },
                  {
                    kind: "deal-damage",
                    source: { kind: "source" },
                    recipient: {
                      kind: "each",
                      collection: {
                        zones: ["field"],
                        filter: { kind: "type", oneOf: ["CHAMPION"] },
                      },
                    },
                    amount: 6,
                  },
                  {
                    kind: "for-each-player",
                    players: "each-player",
                    bindEachAs: "healing-player",
                    effect: {
                      kind: "generate",
                      card: potionOfHealing.canonicalId,
                      player: { binding: "healing-player" },
                      destination: { zone: "field" },
                    },
                  },
                ],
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
        coiledFatestone,
        potionOfHealing,
        woodlandSquirrels,
        lesserBoonOfDistance,
        greaterBoonOfDetachment,
        pantheonBarrier,
      ],
      {
        mode: "pantheon",
        randomSeed: 47,
        firstPlayerId: actor,
        players: [setup("p1"), setup("p2"), setup("p3")],
      },
      { validateDeckConstruction: false, skipPregameForTests: true },
    );
    advanceToMain(game, actor);
    game.player(actor).activateAbility(champion, "judicator-pantheon-setup-a1");
    passEffectsStack(game);
    expect(game.state.objects[game.player(actor).card(coiledFatestone).objectId]!.face).toBe(
      "transformed",
    );
    game = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    for (const player of ["p1", "p2", "p3"])
      expect(game.markedDamage(game.player(player).card(champion).objectId)).toBe(6);
    for (const recovering of ["p1", "p2", "p3"]) {
      for (let step = 0; step < 6; step++) {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
        if (wait.playerId === recovering) break;
        game.player(wait.playerId).pass();
      }
      expect(game.waitState()).toMatchObject({ kind: "opportunity", playerId: recovering });
      game.player(recovering).activateAbility(potionOfHealing, "qtb31x97n2-a2");
      passEffectsStack(game);
      expect(game.markedDamage(game.player(recovering).card(champion).objectId)).toBe(
        recovering === actor ? 1 : 6,
      );
    }
  },
);

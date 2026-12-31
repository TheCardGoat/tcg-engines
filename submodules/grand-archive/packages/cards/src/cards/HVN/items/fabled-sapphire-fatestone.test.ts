import { describe } from "vitest";

import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { fabledSapphireFatestone } from "./fabled-sapphire-fatestone.ts";

/** @covers vzmnt0orxj-a1 */
describe("Fabled Sapphire Fatestone — printed keywords (vzmnt0orxj-a1)", () => {
  proveKeywordGroup({
    card: fabledSapphireFatestone,
    keywords: [{ name: "immortality" }, { name: "spellshroud" }],
  });
});

import { proveFatestoneTransform } from "../../../testing/fatestone-transform.ts";

/** @covers fhi78gfkli-a1 */
describe("Fatestone — transformed keywords", () => {
  proveFatestoneTransform({
    card: fabledSapphireFatestone,
    counters: 9,
    keywords: [{ name: "spellshroud" }, { name: "taunt" }],
  });
});

import { proveFatestoneTransformPayment } from "../../../testing/fatestone-transform.ts";
/** @covers vzmnt0orxj-a4 */
describe("fabledSapphireFatestone transform payment", () =>
  proveFatestoneTransformPayment(fabledSapphireFatestone, 9));

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToRecollection } from "../../../testing/aging-potion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { sinkIntoOblivion } from "../../P22/actions/sink-into-oblivion.ts";

/** @covers vzmnt0orxj-a2 */
describe("Fabled Sapphire Fatestone — recollection mills each player", () => {
  for (const owner of ["p1", "p2"])
    for (const matching of [false, true])
      for (const ownTurn of [false, true])
        for (const [ownCount, otherCount] of [
          [0, 0],
          [0, 2],
          [2, 0],
          [2, 2],
        ])
          it(`${owner}, Guo Jia=${matching}, own turn=${ownTurn}, decks=${ownCount}/${otherCount}`, () => {
            const turn = ownTurn ? owner : owner === "p1" ? "p2" : "p1";
            const player = (id: string) => ({
              id,
              champion: lineageTestChampion((id === owner) === matching ? "Guo Jia" : "Other", 0),
              preserveMainDeckOrder: true,
              zones: {
                field: id === owner ? [fabledSapphireFatestone] : [],
                memory: [reclaim],
                "main-deck": Array.from(
                  { length: id === owner ? ownCount! : otherCount! },
                  () => woodlandSquirrels,
                ),
              },
            });
            const game = GrandArchiveTestEngine.startFixture({
              firstPlayer: turn === "p1" ? "playerTwo" : "playerOne",
              playerOne: player("p1"),
              playerTwo: player("p2"),
            });
            const p = game.player(owner),
              q = game.player(owner === "p1" ? "p2" : "p1"),
              decks = { own: [...p.zone("main-deck")], other: [...q.zone("main-deck")] };
            advanceToRecollection(game, turn);
            const enabled = matching && ownTurn;
            expect(game.state.stack).toHaveLength(enabled ? 1 : 0);
            if (enabled)
              expect(game.state.stack[0]).toMatchObject({
                kind: "triggered-ability",
                ability: { id: "vzmnt0orxj-a2" },
                controllerId: owner,
              });
            const copy = restoreImbuedEntry(game);
            for (const current of [game, copy]) {
              if (enabled) {
                resolveEntryTop(current);
                expect(current.state.stack).toHaveLength(ownCount! > 0 ? 1 : 0);
                if (ownCount! > 0)
                  expect(current.state.stack[0]).toMatchObject({
                    kind: "triggered-ability",
                    ability: { id: "vzmnt0orxj-a3" },
                  });
              }
              passEffectsStack(current);
              for (const [id, deck] of [
                [p.id, decks.own],
                [q.id, decks.other],
              ] as const) {
                expect(current.player(id).zone("graveyard")).toEqual(
                  enabled ? deck.slice(0, 1) : [],
                );
                expect(current.player(id).zone("main-deck")).toEqual(
                  enabled ? deck.slice(1) : deck,
                );
              }
              const hero = current
                .player(owner)
                .zone("field")
                .find((ref) => ref.definitionId !== fabledSapphireFatestone.canonicalId)!;
              expect(current.state.objects[hero.objectId]?.counters["named:quest"] ?? 0).toBe(
                enabled && ownCount! > 0 ? 1 : 0,
              );
              expect(current.state.stack).toHaveLength(0);
              expect(current.state.decision).toBeNull();
            }
            expect(copy.state).toEqual(game.state);
          });
});

/** @covers vzmnt0orxj-a3 */
describe("Fabled Sapphire Fatestone — one quest per own-deck mill event", () => {
  for (const owner of ["p1", "p2"])
    for (const matching of [false, true])
      for (const ownTarget of [false, true])
        for (const count of [0, 1, 4])
          it(`${owner}, Guo Jia=${matching}, own target=${ownTarget}, cards=${count}`, () => {
            const hero = enableAllTestElements(
              lineageTestChampion(matching ? "Guo Jia" : "Other", 0),
            );
            const target = ownTarget ? owner : owner === "p1" ? "p2" : "p1";
            const player = (id: string) => ({
              id,
              champion:
                id === owner ? hero : lineageTestChampion(matching ? "Other" : "Guo Jia", 0),
              zones: {
                field: id === owner ? [fabledSapphireFatestone] : [],
                hand:
                  id === owner
                    ? [
                        sinkIntoOblivion,
                        sinkIntoOblivion,
                        ...Array.from({ length: 6 }, () => woodlandSquirrels),
                      ]
                    : [],
                "main-deck": Array.from({ length: id === target ? count : 5 }, () => reclaim),
              },
            });
            const game = GrandArchiveTestEngine.startFixture({
              firstPlayer: owner === "p1" ? "playerOne" : "playerTwo",
              playerOne: player("p1"),
              playerTwo: player("p2"),
            });
            const p = game.player(owner),
              heroId = p.card(hero).objectId;
            let expected = 0;
            for (let activation = 0; activation < 2; activation++) {
              const available = game.player(target).zone("main-deck").length;
              p.activate(p.cards(sinkIntoOblivion, { zone: "hand" })[0]!, {
                targets: { "target-player": [game.player(target).id] },
                reservePayment: p
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .slice(0, 3)
                  .map((ref) => ({ kind: "card", cardId: ref.objectId })),
              });
              resolveEntryTop(game);
              const triggers = matching && ownTarget && available > 0 ? 1 : 0;
              expect(game.state.decision).toBeNull();
              expect(game.state.stack).toHaveLength(triggers);
              if (triggers)
                expect(game.state.stack[0]).toMatchObject({
                  kind: "triggered-ability",
                  ability: { id: "vzmnt0orxj-a3" },
                });
              expected += triggers;
              const copy = restoreImbuedEntry(game);
              for (const current of [game, copy]) {
                passEffectsStack(current);
                expect(current.state.objects[heroId]?.counters["named:quest"] ?? 0).toBe(expected);
                expect(current.player(target).zone("main-deck")).toHaveLength(
                  Math.max(0, available - 3),
                );
                expect(current.state.stack).toHaveLength(0);
                expect(current.state.decision).toBeNull();
              }
              expect(copy.state).toEqual(game.state);
            }
          });
});

import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { advanceToMain } from "../../../testing/decisions.ts";

/** @covers fhi78gfkli-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const water of [0, 1, 3])
      for (const response of [false, true])
        it(`${actor}: Genbu life bonus Guo Jia=${bonus}, water=${water}, response mill=${response}`, () => {
          const transform = entryConditionResponse("genbu-transform", {
            kind: "transform",
            subject: {
              kind: "each",
              collection: {
                zones: ["field"],
                player: "controller",
                filter: { kind: "type", oneOf: ["ITEM"] },
              },
            },
          });
          const mill = entryConditionResponse("genbu-mill", {
            kind: "mill",
            player: "controller",
            amount: 1,
          });
          const clear = entryConditionResponse("genbu-clear", {
            kind: "banish-object",
            subject: {
              kind: "each",
              collection: {
                zones: ["graveyard"],
                player: "controller",
                filter: { kind: "element", oneOf: ["WATER"] },
              },
            },
          });
          const owner = {
            preserveMainDeckOrder: true,
            champion: lineageTestChampion(bonus ? "Guo Jia" : "Other", 0),
            zones: {
              field: [fabledSapphireFatestone],
              hand: [transform, mill, clear, ...Array.from({ length: 9 }, () => woodlandSquirrels)],
              graveyard: [...Array.from({ length: water }, () => sinkIntoOblivion), reclaim],
              "main-deck": [
                sinkIntoOblivion,
                ...Array.from({ length: 5 }, () => woodlandSquirrels),
              ],
            },
          };
          const foe = {
            champion: lineageTestChampion("Opponent", 0),
            zones: {
              graveyard: [sinkIntoOblivion],
              "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(fabledSapphireFatestone).objectId;
          const payment = () =>
            game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 3)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          const activate = () =>
            game.player(actor).activateAbility(fabledSapphireFatestone, "fhi78gfkli-a2", {
              reservePayment: payment(),
            });
          const beforeFace = structuredClone(game.state);
          expect(activate).toThrow();
          expect(game.state).toEqual(beforeFace);
          p.activate(transform);
          passEffectsStack(game);
          const life = () =>
            deriveGrandArchiveNumericProperty(game.state.objects[source]!, "life", {
              program: game.program,
              state: game.state,
              controllerId: p.id,
              bindings: {},
            });
          expect(life()).toBe(9);
          const before = structuredClone(game.state);
          expect(() =>
            p.activateAbility(fabledSapphireFatestone, "fhi78gfkli-a2", {
              reservePayment: payment().slice(0, 2),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          if (!bonus) {
            expect(activate).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          activate();
          expect(game.state.zones[p.id].memory).toHaveLength(3);
          expect(life()).toBe(9);
          const paid = structuredClone(game.state);
          expect(activate).toThrow();
          expect(game.state).toEqual(paid);
          if (response) p.activate(mill);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          expect(life()).toBe(9 + water + Number(response));
          game.player(actor).activate(clear);
          passEffectsStack(game);
          expect(life()).toBe(9 + water + Number(response));
          game = restoreImbuedEntry(game);
          const used = structuredClone(game.state);
          expect(activate).toThrow();
          expect(game.state).toEqual(used);
          advanceToMain(game, q.id);
          expect(life()).toBe(9);
          // The allowance renews on the next turn, including an opponent's turn.
          game.player(q.id).pass();
          activate();
          passEffectsStack(game);
          expect(life()).toBe(9);
          expect(game.state.zones[q.id].graveyard).toHaveLength(1);
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });

import { compileGrandArchiveAbilities } from "../../../../scripts/compile-card-abilities.ts";
it("keeps Genbu's resolved X in compiler output", () => {
  if (fabledSapphireFatestone.layout.kind !== "double-faced")
    throw new Error("Expected double-faced card");
  const face = fabledSapphireFatestone.layout.flipFace;
  const compiled = compileGrandArchiveAbilities({
    canonicalId: face.catalogId,
    name: face.name,
    rulesText: face.rulesText,
    types: face.typeLine.types,
  });
  expect(compiled.unparsedParagraphs).toBe(0);
  expect(compiled.abilities).toEqual(face.abilities);
});

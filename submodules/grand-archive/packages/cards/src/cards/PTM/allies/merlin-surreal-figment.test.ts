import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { merlinSurrealFigment } from "./merlin-surreal-figment.ts";
import { fracturedMemories } from "../../P25/masteries/fractured-memories.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";

/** @covers P8RBSywC30-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const sheen of [-1, 23, 24, 25])
      for (const recipient of [
        "own-champion",
        "opponent-champion",
        "own-ally",
        "opponent-ally",
        "self",
      ])
        it(`${actor}: CRUX=${bonus}, mastery sheen=${sheen}, target=${recipient}`, () => {
          const base = lineageTestChampion("Other", 0);
          const champion = {
            ...base,
            layout: {
              kind: "single-faced" as const,
              face: {
                ...requireSingleFace(base),
                elements: bonus ? (["CRUX"] as const) : (["WIND"] as const),
              },
            },
          };
          const foeChampion = lineageTestChampion("Opponent", 0);
          const setup = entryConditionResponse(`figment-${sheen}`, {
            kind: "sequence",
            effects: [
              {
                kind: "rest",
                subject: {
                  kind: "each",
                  collection: {
                    zones: ["field"],
                    player: "each-player",
                    filter: { kind: "type", oneOf: ["CHAMPION"] },
                  },
                },
              },
              ...(sheen < 0
                ? []
                : [
                    {
                      kind: "gain-mastery" as const,
                      player: "controller" as const,
                      mastery: "Fractured Memories",
                    },
                    {
                      kind: "add-counter" as const,
                      subject: {
                        kind: "mastery" as const,
                        player: "controller" as const,
                        name: "Fractured Memories",
                      },
                      counter: { named: "sheen" },
                      amount: sheen,
                    },
                  ]),
            ],
          });
          const owner = {
            champion,
            zones: {
              field: [merlinSurrealFigment, giantTortoise],
              hand: [setup],
              graveyard: [giantTortoise],
            },
          };
          const foe = { champion: foeChampion, zones: { field: [giantTortoise] } };
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [fracturedMemories],
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(merlinSurrealFigment).objectId;
          const hero = p.card(champion).objectId,
            enemyHero = q.card(foeChampion).objectId;
          const units = [
            hero,
            enemyHero,
            p.card(giantTortoise, { zone: "field" }).objectId,
            q.card(giantTortoise).objectId,
            source,
          ];
          const target =
            units[
              ["own-champion", "opponent-champion", "own-ally", "opponent-ally", "self"].indexOf(
                recipient,
              )
            ]!;
          p.activate(setup);
          passEffectsStack(game);
          const before = structuredClone(game.state);
          for (const invalid of [
            [],
            [p.id],
            [p.card(giantTortoise, { zone: "graveyard" }).objectId],
            [hero, enemyHero],
          ]) {
            expect(() =>
              p.activateAbility(merlinSurrealFigment, "P8RBSywC30-a2", {
                targets: { "target-1": invalid },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          if (!bonus || sheen < 24) {
            expect(() =>
              p.activateAbility(merlinSurrealFigment, "P8RBSywC30-a2", {
                targets: { "target-1": [target] },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(merlinSurrealFigment, "P8RBSywC30-a2", {
            targets: { "target-1": [target] },
          });
          expect(game.state.objects[source]?.zone).toBe("graveyard");
          expect(game.state.objects[hero]?.states.has("rested")).toBe(true);
          for (const id of units)
            expect(game.state.objects[id]?.counters["named:sheen"] ?? 0).toBe(0);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          for (const id of units)
            expect(game.state.objects[id]?.counters["named:sheen"] ?? 0).toBe(
              id === target && recipient !== "self" ? 2 : 0,
            );
          expect(game.state.objects[hero]?.states.has("rested")).toBe(recipient === "self");
          expect(game.state.objects[enemyHero]?.states.has("rested")).toBe(true);
          expect(game.state.objects[source]?.zone).toBe("graveyard");
          expect(game.state.players[p.id]?.mastery?.counters["named:sheen"]).toBe(sheen);
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });

import { answerDecision } from "../../../testing/decisions.ts";
/** @covers P8RBSywC30-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const recipient of ["own-champion", "opponent-champion", "own-ally", "opponent-ally"])
      it(`${actor}: attack trigger Merlin=${bonus}, target=${recipient}`, () => {
        const champion = lineageTestChampion(bonus ? "Merlin" : "Other", 0);
        const foeChampion = lineageTestChampion("Opponent", 0);
        const owner = { champion, zones: { field: [merlinSurrealFigment, giantTortoise] } };
        const foe = { champion: foeChampion, zones: { field: [giantTortoise] } };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const units = [
          p.card(champion).objectId,
          q.card(foeChampion).objectId,
          p.card(giantTortoise).objectId,
          q.card(giantTortoise).objectId,
        ];
        const target =
          units[
            ["own-champion", "opponent-champion", "own-ally", "opponent-ally"].indexOf(recipient)
          ]!;
        p.declareAttack(p.card(merlinSurrealFigment), q.card(foeChampion));
        if (bonus) {
          expect(game.state.decision?.kind).toBe("announce-triggered-ability");
          for (const invalid of [[], [p.id], units.slice(0, 2)]) {
            const before = structuredClone(game.state);
            expect(() =>
              answerDecision(game, "announce-triggered-ability", {
                targets: { "target-1": invalid },
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          answerDecision(game, "announce-triggered-ability", { targets: { "target-1": [target] } });
          for (const id of units)
            expect(game.state.objects[id]?.counters["named:sheen"] ?? 0).toBe(0);
        }
        game = restoreImbuedEntry(game);
        passEffectsStack(game);
        for (const id of units)
          expect(game.state.objects[id]?.counters["named:sheen"] ?? 0).toBe(
            bonus && id === target ? 1 : 0,
          );
        game.resolveCombatWithoutRetaliation();
        expect(game.markedDamage(q.card(foeChampion).objectId)).toBe(2);
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.decision).toBeNull();
      });

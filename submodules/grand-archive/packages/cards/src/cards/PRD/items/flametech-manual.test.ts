import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { flametechManual } from "./flametech-manual.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers WZJxZMBAir-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const own of [false, true])
      for (const expired of [false, true])
        it(`${actor}: class=${bonus}, own target=${own}, expired empower=${expired}`, () => {
          const champion = enableAllTestElements(
            createClassBonusTestChampion(flametechManual, bonus, "activation-discount"),
          );
          const owner = {
            champion,
            zones: {
              field: [flametechManual, flametechManual, woodlandSquirrels],
              graveyard: [fireball, fireball, fireball, fireball, woodlandSquirrels],
              hand: [
                fireball,
                fireball,
                fireball,
                fireball,
                ...Array.from({ length: 16 }, () => woodlandSquirrels),
              ],
              "main-deck": Array.from({ length: 20 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              graveyard: [fireball],
              "main-deck": Array.from({ length: 20 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.cards(flametechManual, { zone: "field" })[0]!,
            independent = p.cards(flametechManual, { zone: "field" })[1]!;
          const target = (own ? p : q).card(champion).objectId;
          const costs = p.cards(fireball, { zone: "graveyard" });
          const activate = (ids: (typeof target)[], targets?: (typeof target)[]) =>
            game.player(actor).activateAbility(source, "WZJxZMBAir-a1", {
              costSelections: [ids],
              ...(targets ? { targets: { "target-1": targets } } : {}),
            });
          const before = structuredClone(game.state);
          if (!bonus) {
            expect(() => activate([costs[0]!.objectId], [target])).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          for (const ids of [
            [],
            [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
            [q.card(fireball, { zone: "graveyard" }).objectId],
            [p.cards(fireball, { zone: "hand" })[0]!.objectId],
            [costs[0]!.objectId, costs[1]!.objectId],
          ]) {
            expect(() => activate(ids, [target])).toThrow();
            expect(game.state).toEqual(before);
          }
          for (const ids of [
            [],
            [source.objectId],
            [p.card(woodlandSquirrels, { zone: "field" }).objectId],
            [p.card(champion).objectId, q.card(champion).objectId],
          ]) {
            expect(() => activate([costs[0]!.objectId], ids)).toThrow();
            expect(game.state).toEqual(before);
          }
          activate([costs[0]!.objectId], [target]);
          expect(game.state.objects[costs[0]!.objectId]?.zone).toBe("banishment");
          expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(true);
          expect(game.markedDamage(target)).toBe(0);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          expect(game.markedDamage(target)).toBe(2);
          const rested = structuredClone(game.state);
          expect(() => activate([costs[1]!.objectId])).toThrow();
          expect(game.state).toEqual(rested);
          const spellTarget = q.card(champion).objectId;
          let damage = game.markedDamage(spellTarget);
          const testEmpower = () => {
            if (expired) advanceToMain(game, p.id, game.state.turn.number);
            game = restoreImbuedEntry(game);
            for (let i = 0; i < 2; i++) {
              const player = game.player(actor);
              player.activate(player.cards(fireball, { zone: "hand" })[0]!, {
                reservePayment: player
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .slice(0, 2)
                  .map((c) => ({ kind: "card", cardId: c.objectId })),
                targets: { "target-1": [spellTarget] },
              });
              game = restoreImbuedEntry(game);
              passEffectsStack(game);
              damage += i === 0 && !expired ? 3 : 1;
              expect(game.markedDamage(spellTarget)).toBe(damage);
            }
          };
          for (const stage of [1, 2]) {
            advanceToMain(game, p.id, game.state.turn.number);
            const memory = game.state.zones[p.id].memory.length;
            const top = game.player(actor).zone("main-deck")[0]!.objectId;
            activate([costs[stage]!.objectId]);
            expect(game.state.objects[source.objectId]?.zone).toBe("field");
            expect(game.state.objects[costs[stage]!.objectId]?.zone).toBe("banishment");
            expect(game.state.zones[p.id].memory).toHaveLength(memory);
            game = restoreImbuedEntry(game);
            passEffectsStack(game);
            expect(game.state.objects[source.objectId]?.zone).toBe(
              stage === 2 ? "banishment" : "field",
            );
            expect(game.state.zones[p.id].memory).toHaveLength(memory + (stage === 2 ? 1 : 0));
            expect(game.state.objects[top]?.zone).toBe(stage === 2 ? "memory" : "main-deck");
            testEmpower();
          }
          const old = game.markedDamage(target);
          game.player(actor).activateAbility(independent, "WZJxZMBAir-a1", {
            costSelections: [[costs[3]!.objectId]],
            targets: { "target-1": [target] },
          });
          passEffectsStack(game);
          expect(game.markedDamage(target)).toBe(old + 2);
          expect(game.state.objects[independent.objectId]?.zone).toBe("field");
          expect(game.state.stack).toHaveLength(0);
        });

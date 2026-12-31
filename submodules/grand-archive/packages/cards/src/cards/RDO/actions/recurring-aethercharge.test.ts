import { describe } from "vitest";
import { recurringAethercharge } from "./recurring-aethercharge.ts";
import { proveOptionalAetherwingLoad } from "../../../testing/optional-aetherwing-load.ts";

/** @covers MG8QoeZBXY-a1 */
describe("recurring-aethercharge — optional Aetherwing loading", () => {
  proveOptionalAetherwingLoad(recurringAethercharge);
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { resonantAether } from "../../DTR/actions/resonant-aether.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers MG8QoeZBXY-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const hostIndex of [-1, 0, 1])
      for (const preload of hostIndex < 0 ? [false] : [false, true])
        it(`${actor}: class=${bonus}, host=${hostIndex}, preloaded=${preload}`, () => {
          const champion = enableAllTestElements(
            createClassBonusTestChampion(recurringAethercharge, bonus, "activation-discount"),
          );
          const owner = {
            champion,
            zones: {
              field: [
                trainingSword,
                woodlandSquirrels,
                ...(hostIndex < 0 ? [] : [trivariateDream, trivariateDream]),
              ],
              graveyard: [recurringAethercharge, trivariateDream],
              hand: [
                recurringAethercharge,
                resonantAether,
                ...Array.from({ length: 10 }, () => woodlandSquirrels),
              ],
            },
          };
          const foe = { champion, zones: { field: [trivariateDream] } };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(recurringAethercharge, { zone: "graveyard" }),
            host = p.cards(trivariateDream, { zone: "field" })[hostIndex],
            loaded = p.card(resonantAether);
          const pay = (n: number) =>
            game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          if (preload) {
            p.activate(loaded, { reservePayment: pay(1) });
            passEffectsStack(game);
            answerDecision(game, "resolve-effect-choice", [host!.objectId]);
            passEffectsStack(game);
          }
          const activate = (n: number) =>
            game.player(actor).activateAbility(source, "MG8QoeZBXY-a2", { reservePayment: pay(n) });
          const before = structuredClone(game.state);
          if (!bonus) {
            expect(() => activate(3)).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          for (const n of [0, 2, 4]) {
            expect(() => activate(n)).toThrow();
            expect(game.state).toEqual(before);
          }
          expect(() =>
            p.activateAbility(p.card(recurringAethercharge, { zone: "hand" }), "MG8QoeZBXY-a2", {
              reservePayment: pay(3),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          const memory = game.state.zones[p.id].memory.length;
          activate(3);
          expect(game.state.zones[p.id].memory).toHaveLength(memory + 3);
          expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          if (!host) {
            expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
            expect(game.state.decision).toBeNull();
            expect(game.state.stack).toHaveLength(0);
            return;
          }
          expect(game.state.decision?.kind).toBe("resolve-effect-choice");
          game = restoreImbuedEntry(game);
          const choosing = structuredClone(game.state);
          for (const ids of [
            [],
            [q.card(trivariateDream).objectId],
            [p.card(trainingSword).objectId],
            [p.card(woodlandSquirrels, { zone: "field" }).objectId],
            [p.card(trivariateDream, { zone: "graveyard" }).objectId],
            [host.objectId, host.objectId],
          ]) {
            expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
            expect(game.state).toEqual(choosing);
          }
          answerDecision(game, "resolve-effect-choice", [host.objectId]);
          passEffectsStack(game);
          expect(game.state.objects[source.objectId]?.zone).toBe("loaded");
          expect(game.state.objects[source.objectId]?.hostId).toBe(host.objectId);
          if (preload) expect(game.state.objects[loaded.objectId]?.hostId).toBe(host.objectId);
          const complete = structuredClone(game.state);
          expect(() => activate(3)).toThrow();
          expect(game.state).toEqual(complete);
          game = restoreImbuedEntry(game);
          game
            .player(actor)
            .declareAttack(p.card(champion), q.card(champion), { weaponIds: [host.objectId] });
          expect(game.state.objects[source.objectId]?.zone).toBe("intent");
          game.resolveCombatWithoutRetaliation();
          expect(game.markedDamage(q.card(champion).objectId)).toBe(2 + Number(preload));
          expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
          game = restoreImbuedEntry(game);
          activate(3);
          passEffectsStack(game);
          answerDecision(game, "resolve-effect-choice", [host.objectId]);
          passEffectsStack(game);
          expect(game.state.objects[source.objectId]?.zone).toBe("loaded");
          expect(game.state.objects[source.objectId]?.hostId).toBe(host.objectId);
          expect(game.state.stack).toHaveLength(0);
        });

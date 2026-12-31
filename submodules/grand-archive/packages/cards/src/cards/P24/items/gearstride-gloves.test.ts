import { describe } from "vitest";
import { gearstrideGloves } from "./gearstride-gloves.ts";

import { proveOnEnterCounter } from "../../../testing/on-enter-counter.ts";
/** @covers lcb6jhxctx-a1 */
describe("gearstrideGloves — entry counters", () => {
  proveOnEnterCounter({
    card: gearstrideGloves,
    abilityId: "lcb6jhxctx-a1",
    counter: "preparation",
    amount: 1,
    self: false,
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  grantTestChampionLevel,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { cryForHelp } from "../../DOA/actions/cry-for-help.ts";
import { idleThoughts } from "../../DOA/actions/idle-thoughts.ts";

/** @covers lcb6jhxctx-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const level of [1, 2, 3])
      for (const expired of [false, true])
        it(`${actor}: class=${bonus}, level=${level}, expired=${expired}`, () => {
          const champion = enableAllTestElements(
            grantTestChampionLevel(
              createClassBonusTestChampion(gearstrideGloves, bonus, "activation-discount"),
              level,
            ),
          );
          const owner = {
            champion,
            zones: {
              field: [gearstrideGloves],
              hand: [
                cryForHelp,
                cryForHelp,
                idleThoughts,
                ...Array.from({ length: 5 }, () => woodlandSquirrels),
              ],
              "main-deck": Array.from({ length: 10 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              hand: [cryForHelp, woodlandSquirrels],
              "main-deck": Array.from({ length: 10 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(gearstrideGloves).objectId;
          const before = structuredClone(game.state);
          if (!bonus || level < 2) {
            expect(() => p.activateAbility(gearstrideGloves, "lcb6jhxctx-a2")).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(gearstrideGloves, "lcb6jhxctx-a2");
          expect(game.state.objects[source]?.zone).toBe("banishment");
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          const payment = (id: string) => [
            {
              kind: "card" as const,
              cardId: game.player(id).cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId,
            },
          ];
          game.player(actor).pass();
          const opposing = structuredClone(game.state);
          expect(() => game.player(q.id).activate(cryForHelp, { reservePayment: [] })).toThrow();
          expect(game.state).toEqual(opposing);
          game.player(q.id).activate(cryForHelp, { reservePayment: payment(q.id) });
          passEffectsStack(game);
          // A paid non-Reaction must neither receive nor consume the discount.
          const nonreaction = structuredClone(game.state);
          expect(() => game.player(actor).activate(idleThoughts, { reservePayment: [] })).toThrow();
          expect(game.state).toEqual(nonreaction);
          game.player(actor).activate(idleThoughts, { reservePayment: payment(actor) });
          passEffectsStack(game);
          answerDecision(
            game,
            "resolve-effect-choice",
            game.state.zones[p.id]["main-deck"].slice(0, 4),
          );
          passEffectsStack(game);
          if (expired) advanceToMain(game, p.id, game.state.turn.number);
          game = restoreImbuedEntry(game);
          const first = game.player(actor).cards(cryForHelp, { zone: "hand" })[0]!;
          if (expired) {
            const old = structuredClone(game.state);
            expect(() => game.player(actor).activate(first, { reservePayment: [] })).toThrow();
            expect(game.state).toEqual(old);
          }
          const memory = game.state.zones[p.id].memory.length;
          game.player(actor).activate(first, { reservePayment: expired ? payment(actor) : [] });
          expect(game.state.zones[p.id].memory).toHaveLength(memory + Number(expired));
          passEffectsStack(game);
          game = restoreImbuedEntry(game);
          const second = game.player(actor).cards(cryForHelp, { zone: "hand" })[0]!;
          const used = structuredClone(game.state);
          expect(() => game.player(actor).activate(second, { reservePayment: [] })).toThrow();
          expect(game.state).toEqual(used);
          game.player(actor).activate(second, { reservePayment: payment(actor) });
          passEffectsStack(game);
          expect(game.state.objects[source]?.zone).toBe("banishment");
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });

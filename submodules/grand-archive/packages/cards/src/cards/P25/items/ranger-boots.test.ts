import { describe } from "vitest";

import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { rangerBoots } from "./ranger-boots.ts";

/** @covers fbs9qzo3f6-a2 */
describe("Ranger Boots — entry draw", () => {
  proveOnEnterDraw({
    card: rangerBoots,
    abilityId: "fbs9qzo3f6-a2",
    cost: { kind: "memory", amount: 1 },
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { reposition } from "../../ALC/actions/reposition.ts";

/** @covers fbs9qzo3f6-a3 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const opposingTurn of [false, true])
      for (const already of [false, true])
        it(`${actor}: class=${bonus}, opposing turn=${opposingTurn}, already distant=${already}`, () => {
          const champion = createClassBonusTestChampion(rangerBoots, bonus, "activation-discount");
          const owner = {
            champion,
            zones: {
              "material-deck": [rangerBoots],
              memory: [woodlandSquirrels],
              hand: [reposition, woodlandSquirrels],
              "main-deck": Array.from({ length: 10 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: { "main-deck": Array.from({ length: 10 }, () => woodlandSquirrels) },
          };
          let game = GrandArchiveTestEngine.startFixture({
            phase: "materialize",
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(rangerBoots, { zone: "material-deck" });
          const hero = p.card(champion).objectId,
            other = q.card(champion).objectId;
          p.materialize(source);
          passEffectsStack(game);
          advanceToMain(game, p.id);
          expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(true);
          const before = structuredClone(game.state);
          expect(() => p.activateAbility(source, "fbs9qzo3f6-a3")).toThrow();
          expect(game.state).toEqual(before);
          advanceToMain(game, q.id);
          advanceToMain(game, p.id, game.state.turn.number);
          expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(false);
          if (opposingTurn) advanceToMain(game, q.id, game.state.turn.number);
          const getPriority = () => {
            const wait = game.waitState();
            if (wait.kind === "opportunity" && wait.playerId !== p.id)
              game.player(wait.playerId).pass();
          };
          getPriority();
          if (already) {
            p.activate(reposition, {
              reservePayment: [
                { kind: "card", cardId: p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
              ],
              targets: { "target-1": [hero] },
            });
            passEffectsStack(game);
            getPriority();
          }
          const ready = structuredClone(game.state);
          if (!bonus) {
            expect(() => p.activateAbility(source, "fbs9qzo3f6-a3")).toThrow();
            expect(game.state).toEqual(ready);
            return;
          }
          p.activateAbility(source, "fbs9qzo3f6-a3");
          expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
          expect(game.state.objects[hero]?.states.has("distant")).toBe(already);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          expect(game.state.objects[hero]?.states.has("distant")).toBe(true);
          expect(game.state.objects[other]?.states.has("distant")).toBe(false);
          game = restoreImbuedEntry(game);
          if (opposingTurn) {
            advanceToMain(game, p.id, game.state.turn.number);
            expect(game.state.objects[hero]?.states.has("distant")).toBe(true);
          }
          advanceToMain(game, q.id, game.state.turn.number);
          expect(game.state.objects[hero]?.states.has("distant")).toBe(false);
          expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
          expect(game.state.stack).toHaveLength(0);
        });

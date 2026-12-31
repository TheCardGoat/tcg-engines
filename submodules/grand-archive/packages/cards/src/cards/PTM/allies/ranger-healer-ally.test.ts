import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { rangerHealerAlly } from "./ranger-healer-ally.ts";

/** @covers jetWcli3ZL-a1 */
for (const actor of ["p1", "p2"])
  for (const distant of [false, true])
    for (const change of [false, true])
      for (const damage of [0, 2, 5])
        it(`${actor}: distant=${distant}, change=${change}, damage=${damage}`, () => {
          const champion = createClassBonusTestChampion(
            rangerHealerAlly,
            false,
            "activation-discount",
          );
          const nurses = {
            kind: "each" as const,
            collection: {
              zones: ["field" as const],
              player: "controller" as const,
              filter: { kind: "name" as const, value: "Balmshot Nurse" },
            },
          };
          const setup = entryConditionResponse(`nurse-${distant}-${damage}`, {
            kind: "sequence",
            effects: [
              {
                kind: "deal-damage",
                source: { kind: "source" },
                recipient: { kind: "champion", player: "controller" },
                amount: damage,
              },
              { kind: "set-object-state", subject: nurses, state: "distant", value: distant },
            ],
          });
          const close = entryConditionResponse("nurse-close", {
            kind: "set-object-state",
            subject: nurses,
            state: "distant",
            value: false,
          });
          const owner = {
            champion,
            zones: {
              field: [rangerHealerAlly],
              hand: [setup, close],
              "main-deck": [woodlandSquirrels],
            },
          };
          const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
          const game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1"),
            source = p.card(rangerHealerAlly),
            hero = p.card(champion);
          p.activate(setup);
          passEffectsStack(game);
          expect(game.markedDamage(hero.objectId)).toBe(damage);
          const before = structuredClone(game.state);
          if (!distant) {
            expect(() => p.activateAbility(source, "jetWcli3ZL-a1")).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(source, "jetWcli3ZL-a1");
          expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
          if (change) {
            const w = game.waitState();
            if (w.kind !== "opportunity") throw new Error(`Unexpected ${w.kind}`);
            if (w.playerId !== actor) game.player(w.playerId).pass();
            p.activate(close);
          }
          passEffectsStack(game);
          expect(game.markedDamage(hero.objectId)).toBe(Math.max(0, damage - 3));
          expect(game.markedDamage(q.card(champion).objectId)).toBe(0);
          expect(game.state.objects[source.objectId]!.states.has("distant")).toBe(!change);
        });

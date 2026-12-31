import { expect, it } from "vitest";
import type { GrandArchiveSubject } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { enthrallingChime } from "./enthralling-chime.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { kraalStonescaleTyrant } from "../../FTC/allies/kraal-stonescale-tyrant.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
function allies(own: boolean): GrandArchiveSubject {
  return {
    kind: "each",
    collection: {
      zones: ["field"],
      player: own ? "controller" : "opponent",
      filter: { kind: "type", oneOf: ["ALLY"] },
    },
  };
}
/** @covers mhc5a9jpi6-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const own of [false, true])
      for (const counters of [2, 3, 4])
        for (const shroud of [false, true])
          it(`${actor}: bonus=${bonus}, own=${own}, wither=${counters}, spellshroud=${shroud}`, () => {
            const targetCard = shroud ? kraalStonescaleTyrant : giantTortoise;
            const setup = entryConditionResponse(`chime-${own}-${counters}`, {
              kind: "add-counter",
              subject: allies(own),
              counter: "wither",
              amount: counters,
            });
            const champion = lineageTestChampion(bonus ? "Diao Chan" : "Other", 0);
            const owner = {
              champion,
              zones: {
                field: [enthrallingChime, ...(own ? [targetCard] : [])],
                hand: [setup, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
              },
            };
            const foe = {
              champion: lineageTestChampion("Opponent", 0),
              zones: { field: own ? [] : [targetCard] },
            };
            let game = GrandArchiveTestEngine.startFixture({
              firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
              playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
              playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
            });
            const p = game.player(actor),
              q = game.player(actor === "p1" ? "p2" : "p1");
            const source = p.card(enthrallingChime).objectId;
            const target = (own ? p : q).card(targetCard).objectId;
            const originalOwner = game.state.objects[target]!.ownerId;
            p.activate(setup);
            passEffectsStack(game);
            const payment = p
              .cards(woodlandSquirrels, { zone: "hand" })
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
            const before = structuredClone(game.state);
            expect(() =>
              p.activateAbility(enthrallingChime, "mhc5a9jpi6-a1", {
                targets: { "target-ally": [target] },
                reservePayment: payment.slice(0, 2),
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            if (!bonus || counters < 3 || shroud) {
              expect(() =>
                p.activateAbility(enthrallingChime, "mhc5a9jpi6-a1", {
                  targets: { "target-ally": [target] },
                  reservePayment: payment,
                }),
              ).toThrow();
              expect(game.state).toEqual(before);
              return;
            }
            for (const invalid of [source, p.card(champion).objectId]) {
              expect(() =>
                p.activateAbility(enthrallingChime, "mhc5a9jpi6-a1", {
                  targets: { "target-ally": [invalid] },
                  reservePayment: payment,
                }),
              ).toThrow();
              expect(game.state).toEqual(before);
            }
            p.activateAbility(enthrallingChime, "mhc5a9jpi6-a1", {
              targets: { "target-ally": [target] },
              reservePayment: payment,
            });
            expect(game.state.objects[source]?.zone).toBe("banishment");
            expect(game.state.objects[target]?.controllerId).toBe(own ? p.id : q.id);
            expect(game.state.zones[p.id].memory).toHaveLength(3);
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                serializeGrandArchiveMatchSnapshot(game.state),
              ),
            );
            passEffectsStack(game);
            expect(game.state.objects[target]).toMatchObject({
              controllerId: p.id,
              ownerId: originalOwner,
              zone: "field",
            });
            expect(game.state.objects[target]?.counters.wither).toBe(counters);
            const view = game.player(actor).view();
            for (const player of view.players) {
              const field = player.zones.field;
              if (field.visibility !== "visible") throw new Error("Field must be public");
              if (player.id === p.id) expect(field.objects.map((c) => c.id)).toContain(target);
              else expect(field.objects.map((c) => c.id)).not.toContain(target);
            }
            expect(game.state.objects[source]?.zone).toBe("banishment");
            expect(game.state.stack).toHaveLength(0);
            expect(game.state.decision).toBeNull();
          });

for (const actor of ["p1", "p2"])
  for (const mode of ["remove-counter", "bounce", "spellshroud"])
    it(`${actor}: rechecks target legality after ${mode}`, () => {
      const setup = entryConditionResponse("chime-setup", {
        kind: "add-counter",
        subject: allies(false),
        counter: "wither",
        amount: 3,
      });
      const response = entryConditionResponse(
        `chime-${mode}`,
        mode === "remove-counter"
          ? { kind: "remove-counter", subject: allies(false), counter: "wither", amount: 1 }
          : mode === "bounce"
            ? { kind: "move", subject: allies(false), from: "field", destination: { zone: "hand" } }
            : {
                kind: "continuous",
                subjects: allies(false),
                affectedSet: "locked",
                duration: { kind: "this-turn" },
                layer: { layer: "D", modifies: "ability" },
                change: { kind: "grant-keyword", keyword: { name: "spellshroud" } },
              },
      );
      const owner = {
        champion: lineageTestChampion("Diao Chan", 0),
        zones: {
          field: [enthrallingChime],
          hand: [setup, response, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
        },
      };
      const foe = {
        champion: lineageTestChampion("Opponent", 0),
        zones: { field: [giantTortoise] },
      };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(enthrallingChime).objectId,
        target = q.card(giantTortoise).objectId;
      p.activate(setup);
      passEffectsStack(game);
      p.activateAbility(enthrallingChime, "mhc5a9jpi6-a1", {
        targets: { "target-ally": [target] },
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      p.activate(response);
      passEffectsStack(game);
      expect(game.state.objects[target]).toMatchObject({
        controllerId: q.id,
        ownerId: q.id,
        zone: mode === "bounce" ? "hand" : "field",
      });
      expect(game.state.objects[source]?.zone).toBe("banishment");
      expect(game.state.zones[p.id].memory).toHaveLength(3);
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.decision).toBeNull();
    });

import { describe } from "vitest";

import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { staffOfBlossomingWill } from "./staff-of-blossoming-will.ts";

/** @covers 4moumzcx9z-a1 */
describe("Staff of Blossoming Will — entry draw", () => {
  proveOnEnterDraw({
    card: staffOfBlossomingWill,
    abilityId: "4moumzcx9z-a1",
    cost: { kind: "memory", amount: 1 },
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { flowerbud } from "../../HVN/tokens/flowerbud.ts";

/** @covers 4moumzcx9z-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const recipient of ["own", "opponent"])
      it(`${actor}: Flowerbud recipient=${recipient}, Diao Chan=${bonus}`, () => {
        const owner = {
          champion: lineageTestChampion(bonus ? "Diao Chan" : "Other", 0),
          zones: { field: [staffOfBlossomingWill], hand: [woodlandSquirrels, woodlandSquirrels] },
        };
        const foe = { champion: lineageTestChampion("Opponent", 0) };
        let game = GrandArchiveTestEngine.startFixture({
          definitions: [flowerbud],
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const target = recipient === "own" ? p.id : q.id;
        const source = p.card(staffOfBlossomingWill).objectId;
        const payment = () =>
          game
            .player(actor)
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 1)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(staffOfBlossomingWill, "4moumzcx9z-a2", {
            targets: { "target-opponent": [target] },
            reservePayment: [],
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        for (const invalid of [[], [p.id, q.id], [source]]) {
          expect(() =>
            p.activateAbility(staffOfBlossomingWill, "4moumzcx9z-a2", {
              targets: { "target-opponent": invalid },
              reservePayment: payment(),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        if (!bonus) {
          expect(() =>
            p.activateAbility(staffOfBlossomingWill, "4moumzcx9z-a2", {
              targets: { "target-opponent": [target] },
              reservePayment: payment(),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        const paidId = payment()[0]!.cardId;
        p.activateAbility(staffOfBlossomingWill, "4moumzcx9z-a2", {
          targets: { "target-opponent": [target] },
          reservePayment: payment(),
        });
        expect(game.state.zones[p.id].memory).toEqual([paidId]);
        expect(game.state.objects[source]?.states.has("rested")).toBe(true);
        expect(
          Object.values(game.state.objects).filter((o) => o.definitionId === flowerbud.canonicalId),
        ).toHaveLength(0);
        const paid = structuredClone(game.state);
        expect(() =>
          p.activateAbility(staffOfBlossomingWill, "4moumzcx9z-a2", {
            targets: { "target-opponent": [target] },
            reservePayment: payment(),
          }),
        ).toThrow();
        expect(game.state).toEqual(paid);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            serializeGrandArchiveMatchSnapshot(game.state),
          ),
        );
        passEffectsStack(game);
        const tokens = Object.values(game.state.objects).filter(
          (o) => o.definitionId === flowerbud.canonicalId,
        );
        expect(tokens).toHaveLength(1);
        expect(tokens[0]).toMatchObject({ ownerId: target, controllerId: target, zone: "field" });
        expect(tokens[0]?.states.has("rested")).toBe(false);
        expect(game.state.objects[source]?.states.has("rested")).toBe(true);
        expect(game.state.zones[q.id].memory).toHaveLength(0);
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.decision).toBeNull();
      });

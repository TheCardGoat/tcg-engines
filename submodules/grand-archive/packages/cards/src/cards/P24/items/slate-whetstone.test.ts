import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { crescentGlaive } from "../../AMB/weapons/crescent-glaive.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { slateWhetstone } from "./slate-whetstone.ts";

/** @covers a8a0v4njrt-a1 */
for (const actor of ["p1", "p2"])
  for (const kind of ["none", "polearm"] as const)
    for (const deckSize of [0, 1, 3])
      it(`${actor}: target=${kind}, deck=${deckSize}`, () => {
        const champion = createClassBonusTestChampion(slateWhetstone, false, "activation-discount");
        const owner = {
          champion,
          zones: {
            field: [slateWhetstone, crescentGlaive, trainingSword, woodlandSquirrels],
            "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: {
            field: [trainingSword, crescentGlaive],
            "main-deck": Array.from({ length: 4 }, () => woodlandSquirrels),
          },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          source = p.card(slateWhetstone),
          polearm = p.card(crescentGlaive),
          sword = p.card(trainingSword),
          target = kind === "none" ? undefined : polearm,
          top = p.zone("main-deck")[0];
        const power = (id: typeof polearm.objectId) =>
          deriveGrandArchiveNumericProperty(game.state.objects[id]!, "power", {
            program: game.program,
            state: game.state,
            controllerId: game.player(actor).id,
            bindings: {},
          });
        const before = structuredClone(game.state);
        for (const ids of [
          [q.card(crescentGlaive).objectId],
          [sword.objectId],
          [p.card(woodlandSquirrels, { zone: "field" }).objectId],
          [polearm.objectId, sword.objectId],
        ]) {
          expect(() =>
            p.activateAbility(source, "a8a0v4njrt-a1", { targets: { "target-1": ids } }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activateAbility(source, "a8a0v4njrt-a1", {
          targets: { "target-1": target ? [target.objectId] : [] },
        });
        expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
        expect(power(polearm.objectId)).toBe(1);
        expect(power(sword.objectId)).toBe(1);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(power(polearm.objectId)).toBe(kind === "polearm" ? 2 : 1);
        expect(power(sword.objectId)).toBe(1);
        expect(power(q.card(trainingSword).objectId)).toBe(1);
        expect(game.state.players[p.id]!.lost).toBe(deckSize === 0);
        if (top) expect(game.state.objects[top.objectId]!.zone).toBe("hand");
        if (deckSize === 3) {
          advanceToMain(game, actor, game.state.turn.number);
          expect(power(polearm.objectId)).toBe(1);
          expect(power(sword.objectId)).toBe(1);
        }
      });

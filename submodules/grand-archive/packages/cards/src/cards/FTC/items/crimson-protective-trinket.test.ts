import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { crimsonProtectiveTrinket } from "./crimson-protective-trinket.ts";

/** @covers 96659ytyj2-a1 */
for (const actor of ["p1", "p2"])
  for (const size of [0, 1, 2, 5])
    for (const seed of [7, 23])
      it(`${actor}: reveals up to two of ${size} opposing memory cards at seed ${seed}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(crimsonProtectiveTrinket, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: { field: [crimsonProtectiveTrinket], memory: [favorableWinds] },
        };
        const foe = {
          champion,
          zones: {
            memory: [
              favorableWinds,
              woodlandSquirrels,
              favorableWinds,
              woodlandSquirrels,
              favorableWinds,
            ].slice(0, size),
          },
        };
        let game = GrandArchiveTestEngine.startFixture({
          randomSeed: seed,
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(crimsonProtectiveTrinket),
          initialMemory = q.zone("memory").map((c) => c.objectId),
          wind = q.cards(favorableWinds, { zone: "memory" }).map((c) => c.objectId),
          ownMemory = p.zone("memory").map((c) => c.objectId);
        const before = game.state;
        expect(() =>
          p.activateAbility(source, "96659ytyj2-a1", { targets: { "target-opponent": [p.id] } }),
        ).toThrow();
        expect(game.state).toEqual(before);
        p.activateAbility(source, "96659ytyj2-a1", { targets: { "target-opponent": [q.id] } });
        expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        const history = game.state.eventHistory.length;
        const randomBefore = game.state.random;
        passEffectsStack(game);
        if (size > 2) expect(game.state.random).not.toEqual(randomBefore);
        const revealed = game.state.eventHistory
          .slice(history)
          .filter((e) => e.type === "card-revealed")
          .map((e) => e.objectId);
        expect(revealed).toHaveLength(Math.min(2, size));
        expect(new Set(revealed).size).toBe(revealed.length);
        expect(revealed.every((id) => initialMemory.includes(id))).toBe(true);
        const banished = revealed.filter((id) => wind.includes(id));
        expect(new Set(q.zone("banishment").map((c) => c.objectId))).toEqual(new Set(banished));
        expect(new Set(q.zone("memory").map((c) => c.objectId))).toEqual(
          new Set(initialMemory.filter((id) => !banished.includes(id))),
        );
        expect(p.zone("memory").map((c) => c.objectId)).toEqual(ownMemory);
      });

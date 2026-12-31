import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { shadebloodCoating } from "./shadeblood-coating.ts";

/** @covers nd8dy77ikm-a1 */
for (const actor of ["p1", "p2"])
  for (const count of [0, 1, 2, 3])
    it(`${actor}: grants preparation on hit to ${count} chosen units this turn`, () => {
      const base = enableAllTestElements(
        createClassBonusTestChampion(shadebloodCoating, false, "activation-discount"),
      );
      const champion = {
        ...base,
        layout: {
          kind: "single-faced" as const,
          face: { ...requireSingleFace(base), stats: { level: 0, life: 20, power: 1 } },
        },
      };
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [shadebloodCoating, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
          "main-deck": deck,
        },
      };
      const foe = { champion, zones: { field: [woodlandSquirrels], "main-deck": deck } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(shadebloodCoating),
        hero = p.card(champion),
        enemy = q.card(champion),
        allies = p.cards(woodlandSquirrels, { zone: "field" });
      const targets = [hero, allies[0]!, allies[1]!],
        before = structuredClone(game.state);
      for (const ids of [
        [q.card(woodlandSquirrels, { zone: "field" }).objectId],
        [source.objectId],
        [hero.objectId, hero.objectId],
        [hero.objectId, ...allies.map((c) => c.objectId)],
      ]) {
        expect(() =>
          p.activateAbility(source, "nd8dy77ikm-a1", { targets: { "target-1": ids } }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      p.activateAbility(source, "nd8dy77ikm-a1", {
        targets: { "target-1": targets.slice(0, count).map((c) => c.objectId) },
      });
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      const attackers = [...targets, allies[2]!];
      for (const [index, unit] of attackers.entries()) {
        p.declareAttack(unit, enemy);
        game.resolveCombatWithoutRetaliation();
        passEffectsStack(game);
        expect(game.state.objects[hero.objectId]!.counters.preparation ?? 0).toBe(
          Math.min(index + 1, count),
        );
        expect(game.state.objects[enemy.objectId]!.counters.preparation ?? 0).toBe(0);
      }
      advanceToMain(game, actor, game.state.turn.number);
      p.declareAttack(allies[0]!, enemy);
      game.resolveCombatWithoutRetaliation();
      passEffectsStack(game);
      expect(game.state.objects[hero.objectId]!.counters.preparation ?? 0).toBe(count);
    });

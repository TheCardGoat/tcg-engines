import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { safeguardAmulet } from "./safeguard-amulet.ts";

/** @covers yj2rJBREH8-a1 */
for (const actor of ["p1", "p2"])
  for (const expired of [false, true])
    it(`${actor}: prevents four from each non-combat damage event; expired=${expired}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(safeguardAmulet, false, "activation-discount"),
      );
      const hit = (name: string, n: number, other = false, unpreventable = false) =>
        entryConditionResponse(name, {
          kind: "deal-damage",
          source: { kind: "source" },
          recipient: { kind: "champion", player: other ? "controller" : "opponent" },
          amount: n,
          ...(unpreventable ? { preventable: false as const } : {}),
        });
      const one = hit("safeguard-one", 1),
        four = hit("safeguard-four", 4),
        six = hit("safeguard-six", 6),
        other = hit("safeguard-other", 2, true),
        unavoidable = hit("safeguard-unavoidable", 1, false, true);
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = { champion, zones: { field: [safeguardAmulet], "main-deck": deck } };
      const foe = {
        champion,
        zones: {
          field: [woodlandSquirrels],
          hand: [one, four, six, other, unavoidable],
          "main-deck": deck,
        },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: (actor === "p1") === expired ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(safeguardAmulet),
        hero = p.card(champion),
        enemy = q.card(champion);
      if (!expired) q.pass();
      p.activateAbility(source, "yj2rJBREH8-a1");
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      if (expired) advanceToMain(game, q.id, game.state.turn.number);
      for (const [card, damage] of [
        [unavoidable, 1],
        [other, 0],
        [one, 1],
        [four, 4],
        [six, 6],
      ] as const) {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
        if (wait.playerId !== q.id) game.player(wait.playerId).pass();
        const previous = game.markedDamage(hero.objectId);
        q.activate(card);
        passEffectsStack(game);
        const expected =
          card === other
            ? 0
            : card === unavoidable
              ? 1
              : expired
                ? damage
                : Math.max(0, damage - 4);
        expect(game.markedDamage(hero.objectId) - previous).toBe(expected);
      }
      expect(game.markedDamage(enemy.objectId)).toBe(2);
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
      if (wait.playerId !== q.id) game.player(wait.playerId).pass();
      const prior = game.markedDamage(hero.objectId);
      q.declareAttack(q.card(woodlandSquirrels, { zone: "field" }), hero);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(hero.objectId) - prior).toBe(1);
    });

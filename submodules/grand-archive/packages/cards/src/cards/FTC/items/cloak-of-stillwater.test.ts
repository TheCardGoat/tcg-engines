import { describe } from "vitest";
import { cloakOfStillwater } from "./cloak-of-stillwater.ts";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
/** @covers 2ha4dk88zq-a1 */
describe("cloakOfStillwater — Class Bonus entry draw", () => {
  proveOnEnterDraw({
    card: cloakOfStillwater,
    abilityId: "2ha4dk88zq-a1",
    cost: { kind: "memory", amount: 1 },
    destination: "hand",
    classBonus: true,
  });
});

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
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";

/** @covers 2ha4dk88zq-a2 */
for (const actor of ["p1", "p2"])
  for (const expired of [false, true])
    it(`${actor}: banishes own Floating Memory and prevents three damage, expired=${expired}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(cloakOfStillwater, false, "activation-discount"),
      );
      const hit = entryConditionResponse("cloak-hit", {
        kind: "deal-damage",
        source: { kind: "source" },
        recipient: { kind: "champion", player: "controller" },
        amount: 2,
      });
      const enemyHit = entryConditionResponse("cloak-enemy-hit", {
        kind: "deal-damage",
        source: { kind: "source" },
        recipient: { kind: "champion", player: "opponent" },
        amount: 2,
      });
      const unavoidable = entryConditionResponse("cloak-unavoidable", {
        kind: "deal-damage",
        source: { kind: "source" },
        recipient: { kind: "champion", player: "controller" },
        amount: 1,
        preventable: false,
      });
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [cloakOfStillwater],
          graveyard: [favorableWinds, woodlandSquirrels],
          hand: [favorableWinds, hit, hit, enemyHit, unavoidable],
          "main-deck": deck,
        },
      };
      const foe = { champion, zones: { graveyard: [favorableWinds], "main-deck": deck } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(cloakOfStillwater),
        hero = p.card(champion),
        enemy = q.card(champion),
        payment = p.card(favorableWinds, { zone: "graveyard" });
      const before = structuredClone(game.state);
      for (const ids of [
        [],
        [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
        [p.card(favorableWinds, { zone: "hand" }).objectId],
        [q.card(favorableWinds, { zone: "graveyard" }).objectId],
      ]) {
        expect(() =>
          p.activateAbility(source, "2ha4dk88zq-a2", { costSelections: [ids] }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      p.activateAbility(source, "2ha4dk88zq-a2", { costSelections: [[payment.objectId]] });
      expect(game.state.objects[payment.objectId]!.zone).toBe("banishment");
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      if (expired) advanceToMain(game, actor, game.state.turn.number);
      p.activate(unavoidable);
      passEffectsStack(game);
      expect(game.markedDamage(hero.objectId)).toBe(1);
      p.activate(enemyHit);
      passEffectsStack(game);
      expect(game.markedDamage(enemy.objectId)).toBe(2);
      p.activate(p.cards(hit, { zone: "hand" })[0]!);
      passEffectsStack(game);
      expect(game.markedDamage(hero.objectId)).toBe(expired ? 3 : 1);
      p.activate(p.card(hit, { zone: "hand" }));
      passEffectsStack(game);
      expect(game.markedDamage(hero.objectId)).toBe(expired ? 5 : 2);
    });

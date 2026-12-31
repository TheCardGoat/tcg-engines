import { describe } from "vitest";
import { anointedPurifier } from "./anointed-purifier.ts";

import { proveSelfEntryCounters } from "../../../testing/self-entry-counters.ts";

/** @covers mt1I9kfowQ-a1 */
describe("anointedPurifier — entry counters", () => {
  proveSelfEntryCounters(anointedPurifier, "buff", 2);
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { gloriousPresence } from "../../HVN/phantasias/glorious-presence.ts";

/** @covers mt1I9kfowQ-a2 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    it(`${actor}: spend entry counters to destroy a ${own ? "friendly" : "opposing"} phantasia`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(anointedPurifier, false, "activation-discount"),
      );
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [gloriousPresence, woodlandSquirrels],
          hand: [anointedPurifier, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
          "main-deck": deck,
        },
      };
      const foe = { champion, zones: { field: [gloriousPresence], "main-deck": deck } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(anointedPurifier),
        target = (own ? p : q).card(gloriousPresence),
        other = (own ? q : p).card(gloriousPresence);
      p.activate(source, {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.counters.buff).toBe(2);
      const before = structuredClone(game.state);
      for (const id of [
        p.card(champion).objectId,
        p.card(woodlandSquirrels, { zone: "field" }).objectId,
      ]) {
        expect(() =>
          p.activateAbility(source, "mt1I9kfowQ-a2", { targets: { "target-1": [id] } }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      p.activateAbility(source, "mt1I9kfowQ-a2", { targets: { "target-1": [target.objectId] } });
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      expect(game.state.objects[source.objectId]!.counters.buff ?? 0).toBe(0);
      expect(game.state.objects[target.objectId]!.zone).toBe("field");
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      expect(game.state.objects[target.objectId]!.zone).toBe("graveyard");
      expect(game.state.objects[other.objectId]!.zone).toBe("field");
      advanceToMain(game, actor, game.state.turn.number);
      const noCounters = structuredClone(game.state);
      expect(() =>
        p.activateAbility(source, "mt1I9kfowQ-a2", { targets: { "target-1": [other.objectId] } }),
      ).toThrow();
      expect(game.state).toEqual(noCounters);
    });

import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { glacialGuidance } from "../../DOA/actions/glacial-guidance.ts";
import { throneSentinel } from "../../MRC/allies/throne-sentinel.ts";
import { powerchargedShield } from "./powercharged-shield.ts";

/** @covers rrii17fzcy-a1 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    it(`${actor}: grants Vigor only to a ${own ? "friendly" : "opposing"} unit with Taunt`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(powerchargedShield, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [powerchargedShield, throneSentinel, woodlandSquirrels],
          hand: [glacialGuidance, woodlandSquirrels],
        },
      };
      const foe = { champion, zones: { field: [throneSentinel, woodlandSquirrels] } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: (actor === "p1") === own ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(powerchargedShield),
        target = (own ? p : q).card(throneSentinel);
      if (!own) q.pass();
      p.activate(glacialGuidance, {
        reservePayment: [
          { kind: "card", cardId: p.card(woodlandSquirrels, { zone: "hand" }).objectId },
        ],
        targets: { "target-1": [target.objectId] },
      });
      passEffectsStack(game);
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
      if (wait.playerId !== p.id) game.player(wait.playerId).pass();
      const before = structuredClone(game.state);
      for (const id of [
        p.card(champion).objectId,
        p.card(woodlandSquirrels, { zone: "field" }).objectId,
        source.objectId,
      ]) {
        expect(() =>
          p.activateAbility(source, "rrii17fzcy-a1", { targets: { "target-1": [id] } }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      p.activateAbility(source, "rrii17fzcy-a1", { targets: { "target-1": [target.objectId] } });
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      const vigor = () =>
        grandArchiveObjectActiveKeywords(
          game.program,
          game.state,
          game.state.objects[target.objectId]!,
        ).some((k) => k.name === "vigor");
      expect(vigor()).toBe(true);
      expect(game.state.objects[target.objectId]!.states.has("rested")).toBe(true);
      for (let step = 0; step < 40 && game.state.turn.phase !== "end"; step++) {
        const current = game.waitState();
        if (current.kind !== "opportunity") throw new Error(`Unexpected ${current.kind}`);
        game.player(current.playerId).pass();
      }
      expect(game.state.turn.phase).toBe("end");
      passEffectsStack(game);
      expect(game.state.objects[target.objectId]!.states.has("rested")).toBe(false);
    });

import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";

for (const actor of ["p1", "p2"])
  it(`${actor}: the ability fizzles if its target loses Taunt in response`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(powerchargedShield, false, "activation-discount"),
    );
    const remove = entryConditionResponse("powercharged-remove-taunt", {
      kind: "continuous",
      subjects: {
        kind: "each",
        collection: { zones: ["field"], filter: { kind: "name", value: "Throne Sentinel" } },
      },
      affectedSet: "locked",
      duration: { kind: "this-turn" },
      layer: { layer: "D", modifies: "ability" },
      change: { kind: "remove-keyword", keyword: { name: "taunt" } },
    });
    const owner = { champion, zones: { field: [powerchargedShield, throneSentinel] } };
    const foe = { champion, zones: { hand: [remove] } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(powerchargedShield),
      target = p.card(throneSentinel);
    p.activateAbility(source, "rrii17fzcy-a1", { targets: { "target-1": [target.objectId] } });
    p.pass();
    q.activate(remove);
    passEffectsStack(game);
    const keywords = grandArchiveObjectActiveKeywords(
      game.program,
      game.state,
      game.state.objects[target.objectId]!,
    );
    expect(keywords.some((k) => k.name === "taunt")).toBe(false);
    expect(keywords.some((k) => k.name === "vigor")).toBe(false);
    expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
  });

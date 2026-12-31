import { describe } from "vitest";

import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { throneSentinel } from "./throne-sentinel.ts";

/** @covers RP37sLrsxr-a1 */
describe("Throne Sentinel — printed keywords", () => {
  proveKeywordGroup({
    card: throneSentinel,
    keywords: [
      {
        name: "hindered",
      },
      {
        name: "taunt",
      },
    ],
  });
});

import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { cosmicBolt } from "../../SP4/actions/cosmic-bolt.ts";

/** @covers RP37sLrsxr-a3 */
for (const actor of ["p1", "p2"])
  it(`${actor}: grants spellshroud only to its champion through this turn`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(throneSentinel, false, "activation-discount"),
    );
    const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        field: [throneSentinel],
        hand: [cosmicBolt, cosmicBolt, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
        "main-deck": deck,
      },
    };
    const foe = { champion, zones: { "main-deck": deck } };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    const source = p.card(throneSentinel),
      own = p.card(champion),
      enemy = q.card(champion);
    const pay = (n: number) =>
      game
        .player(actor)
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, n)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const shroud = (id: typeof own.objectId) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, game.state.objects[id]!).some(
        (k) => k.name === "spellshroud",
      );
    const bolt = (id: typeof own.objectId) =>
      game.player(actor).activate(game.player(actor).cards(cosmicBolt, { zone: "hand" })[0]!, {
        targets: { "target-1": [id] },
        reservePayment: pay(3),
      });
    const before = structuredClone(game.state);
    expect(() => p.activateAbility(source, "RP37sLrsxr-a3", { reservePayment: pay(1) })).toThrow();
    expect(game.state).toEqual(before);
    p.activateAbility(source, "RP37sLrsxr-a3", { reservePayment: pay(2) });
    expect(shroud(own.objectId)).toBe(false);
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
    game = restoreImbuedEntry(game);
    p = game.player(actor);
    q = game.player(q.id);
    passEffectsStack(game);
    expect(shroud(own.objectId)).toBe(true);
    expect(shroud(enemy.objectId)).toBe(false);
    const protectedState = structuredClone(game.state);
    expect(() => bolt(own.objectId)).toThrow();
    expect(game.state).toEqual(protectedState);
    bolt(enemy.objectId);
    passEffectsStack(game);
    expect(game.markedDamage(enemy.objectId)).toBe(4);
    advanceToMain(game, actor, game.state.turn.number);
    expect(shroud(own.objectId)).toBe(false);
    bolt(own.objectId);
    passEffectsStack(game);
    expect(game.markedDamage(own.objectId)).toBe(6);
  });

import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { babySlime } from "../../RDO/tokens/baby-slime.ts";
import { powercell } from "../tokens/powercell.ts";

/** @covers RP37sLrsxr-a2 */
for (const actor of ["p1", "p2"])
  for (const cells of [0, 1, 2])
    it(`${actor}: buffs own token allies and wakes with ${cells + 1} tokens`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(throneSentinel, false, "activation-discount"),
      );
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [babySlime, woodlandSquirrels, ...Array.from({ length: cells }, () => powercell)],
          hand: [throneSentinel, woodlandSquirrels, woodlandSquirrels],
          "main-deck": deck,
        },
      };
      const foe = {
        champion,
        zones: { field: [babySlime, powercell, powercell], "main-deck": deck },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(throneSentinel),
        own = p.card(babySlime),
        other = q.card(babySlime),
        nonToken = p.card(woodlandSquirrels, { zone: "field" });
      const power = (id: typeof own.objectId) =>
        deriveGrandArchiveNumericProperty(game.state.objects[id]!, "power", {
          program: game.program,
          state: game.state,
          controllerId: game.player(actor).id,
          bindings: {},
        });
      p.activate(source, {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      p.pass();
      q.pass();
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      expect(power(own.objectId)).toBe(1);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      expect(power(own.objectId)).toBe(2);
      expect(power(other.objectId)).toBe(1);
      expect(power(nonToken.objectId)).toBe(1);
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(cells < 2);
      advanceToMain(game, actor, game.state.turn.number);
      expect(power(own.objectId)).toBe(1);
    });

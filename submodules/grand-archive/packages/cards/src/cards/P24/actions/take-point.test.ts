import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { takePoint } from "./take-point.ts";

/** @covers 098kmoi0a5-a2 */
describe("Take Point — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: takePoint });
});

/** @covers 098kmoi0a5-a1 */
for (const actor of ["p1", "p2"])
  it(`${actor}'s champion draws attacks until the start of their next turn`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(takePoint, false, "activation-discount"),
    );
    const owner = {
      champion,
      zones: {
        field: [woodlandSquirrels],
        hand: [takePoint, woodlandSquirrels, woodlandSquirrels],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    };
    const foe = {
      champion,
      zones: {
        field: [woodlandSquirrels],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    const ally = p.card(woodlandSquirrels, { zone: "field" }),
      attacker = q.card(woodlandSquirrels, { zone: "field" });
    p.activate(takePoint, {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    game = restoreImbuedEntry(game);
    p = game.player(actor);
    q = game.player(q.id);
    passEffectsStack(game);
    advanceToMain(game, q.id);
    const before = game.state;
    expect(() => q.declareAttack(attacker, ally)).toThrow();
    expect(game.state).toEqual(before);
    advanceToMain(game, p.id, game.state.turn.number);
    advanceToMain(game, q.id, game.state.turn.number);
    q.declareAttack(attacker, ally);
    expect(game.state.combat?.targetIds).toContain(ally.objectId);
  });

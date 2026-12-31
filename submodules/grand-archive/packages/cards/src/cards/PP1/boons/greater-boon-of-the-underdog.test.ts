import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { gloriousPresence } from "../../HVN/phantasias/glorious-presence.ts";
import { describe, it, expect } from "vitest";
import { greaterBoonOfTheUnderdog } from "./greater-boon-of-the-underdog.ts";
import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";

/** @covers nETOkMHYwv-a1 @covers nETOkMHYwv-a3 */
describe("Greater Boon of the Underdog — Level Locked", () => {
  proveLevelLockedBoon({
    card: greaterBoonOfTheUnderdog,
    threshold: 2,
    allyTarget: true,
    drawOnGain: 2,
    buffOnGain: 2,
  });
});

/** @covers nETOkMHYwv-a2 */
for (const unique of [true, false])
  it(`checks the original main deck after the Unique card leaves play, unique=${unique}`, () => {
    const { game, p, object, bestow, command, answer } = pantheon(greaterBoonOfTheUnderdog, {
      level: 2,
      reserve: 3,
      zones: { field: copies(1), graveyard: [unique ? gloriousPresence : woodlandSquirrels] },
    });
    const ally = p.card(woodlandSquirrels, { zone: "field" });
    if (unique) {
      const before = game.state;
      expect(p.tryExecute(command(3)).ok).toBe(false);
      expect(game.state).toEqual(before);
      return;
    }
    bestow(3);
    answer([ally.objectId]);
    expect(object(ally).counters.buff).toBe(2);
  });

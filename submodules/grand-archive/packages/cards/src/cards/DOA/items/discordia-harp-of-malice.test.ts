import { describe, expect, it } from "vitest";
import { woodlandSquirrels } from "../allies/woodland-squirrels.ts";
import { songOfNurturing } from "../actions/song-of-nurturing.ts";
import { reduceToAsh } from "../../P24/actions/reduce-to-ash.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { advanceToMain, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { proveHarmonyMelodyTrigger } from "../../../testing/harmony-melody-trigger.ts";
import { discordiaHarpOfMalice } from "./discordia-harp-of-malice.ts";

/** @covers 5LoOprBJay-a1 */
describe("Discordia, Harp of Malice \u2014 resolution", () => {
  proveHarmonyMelodyTrigger(discordiaHarpOfMalice, "music");
});

function discordiaGame(songs: number, destroy = false) {
  const handles = cardScenario(discordiaHarpOfMalice, {
    matching: false,
    level: 5,
    reserve: songs * 2 + (destroy ? 3 : 0),
    zones: {
      field: [discordiaHarpOfMalice],
      hand: [...copies(songs, songOfNurturing), ...(destroy ? [reduceToAsh] : [])],
      "main-deck": [woodlandSquirrels],
    },
    opponent: { field: [woodlandSquirrels], "main-deck": [woodlandSquirrels] },
  });
  const { p, q, pay } = handles;
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  const item = p.card(discordiaHarpOfMalice);
  const sing = () =>
    p.activate(p.cards(songOfNurturing, { zone: "hand" })[0]!, { reservePayment: pay(2) });
  const transfer = (target = foe) =>
    p.activateAbility(item, "5LoOprBJay-a2", {
      targets: { "target-champion": [target.objectId] },
    });
  return { ...handles, hero, foe, item, sing, transfer };
}

/** @covers 5LoOprBJay-a2 */
describe("Discordia's temporary level transfer and next-end banishment", () => {
  for (const count of [0, 2])
    for (const self of [false, true])
      it(`transfers ${count} levels from ${self ? "own" : "opposing"} champion`, () => {
        const { game, p, q, item, sing, transfer, hero, foe, stat, object } = discordiaGame(count);
        for (let n = 0; n < count; n++) {
          sing();
          passEffectsStack(game);
        }
        expect(object(item).counters["named:music"] ?? 0).toBe(count);
        const before = game.state;
        expect(() => transfer(q.card(woodlandSquirrels))).toThrow();
        expect(game.state).toEqual(before);
        transfer(self ? hero : foe);
        expect(object(item).states.has("rested")).toBe(true);
        expect(stat(hero, "level")).toBe(5);
        expect(stat(foe, "level")).toBe(5);
        passEffectsStack(game);
        expect(stat(hero, "level")).toBe(self ? 5 : 5 + count);
        expect(stat(foe, "level")).toBe(self ? 5 : 5 - count);
        expect(() => transfer()).toThrow();
        advanceToPhase(game, p.id, "end");
        passEffectsStack(game);
        expect(object(item).zone).toBe("banishment");
        const restored = resumeScenario(game);
        expect(restored.stat(hero, "level")).toBe(self ? 5 : 5 + count);
        expect(restored.stat(foe, "level")).toBe(self ? 5 : 5 - count);
        advanceToMain(restored.game, q.id);
        expect(restored.stat(hero, "level")).toBe(5);
        expect(restored.stat(foe, "level")).toBe(5);
      });

  it("counts a response song once and ignores songs after resolution", () => {
    const { game, item, object, transfer, sing, stat, hero, foe } = discordiaGame(2);
    transfer();
    sing();
    passEffectsStack(game);
    expect(stat(hero, "level")).toBe(6);
    expect(stat(foe, "level")).toBe(4);
    sing();
    passEffectsStack(game);
    expect(object(item).counters["named:music"]).toBe(2);
    expect(stat(hero, "level")).toBe(6);
    expect(stat(foe, "level")).toBe(4);
  });

  it("uses the last known counters if Discordia leaves before resolution", () => {
    const { game, p, q, item, object, pay, transfer, sing, hero, foe } = discordiaGame(1, true);
    sing();
    passEffectsStack(game);
    transfer();
    p.activate(reduceToAsh, { targets: { "target-1": [item.objectId] }, reservePayment: pay(3) });
    passEffectsStack(game);
    expect(object(item).zone).toBe("banishment");
    const restored = resumeScenario(game);
    expect(restored.stat(hero, "level")).toBe(6);
    expect(restored.stat(foe, "level")).toBe(4);
    advanceToMain(restored.game, q.id);
    expect(restored.object(item).zone).toBe("banishment");
    expect(restored.stat(hero, "level")).toBe(5);
    expect(restored.stat(foe, "level")).toBe(5);
  });
});

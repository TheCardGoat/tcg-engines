import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { palvorSword } from "./palvor-sword.ts";
import { it, expect } from "vitest";

/** @covers wU3OvTrjEt-a1 */
// Palvor Sword, Index rulings of 2025-12-04.
for (const branch of [
  "own",
  "opposing",
  "level zero",
  "leaves early",
  "loses abilities",
  "moved card",
  "empty",
])
  it(`holds only the chosen graveyard until this Sword leaves the field, ${branch}`, () => {
    const weapon = {
      kind: "each",
      collection: { zones: ["field"], filter: { kind: "type", oneOf: ["WEAPON"] } },
    } as const;
    const remove = entryConditionResponse("remove-weapon", {
      kind: "banish-object",
      subject: weapon,
    });
    const blank = entryConditionResponse("blank-weapon", {
      kind: "continuous",
      subjects: weapon,
      affectedSet: "locked",
      duration: { kind: "this-turn" },
      layer: { layer: "D", modifies: "ability" },
      change: { kind: "remove-abilities" },
    });
    const move = entryConditionResponse("recover-blitz", {
      kind: "move",
      subject: {
        kind: "each",
        collection: { zones: ["banishment"], filter: { kind: "name", value: "Blitz Mage" } },
      },
      from: "banishment",
      destination: { zone: "hand" },
    });
    const cards = [giantTortoise, blitzMage];
    const { game, p, q, object } = cardScenario(palvorSword, {
      phase: "materialize",
      level: branch === "level zero" ? 0 : 1,
      zones: {
        "material-deck": [palvorSword],
        memory: copies(1),
        hand: [remove, blank, move],
        graveyard: cards,
        "main-deck": copies(4),
      },
      opponent: { graveyard: branch === "empty" ? [] : cards },
    });
    const target = branch === "own" ? p : q,
      other = target === p ? q : p,
      old = target.zone("graveyard"),
      unaffected = other.zone("graveyard"),
      sword = p.card(palvorSword),
      before = old.map((c) => object(c).incarnation);
    p.materialize(palvorSword);
    passEffectsStack(game);
    if (branch !== "level zero") {
      answerDecision(game, "announce-triggered-ability", {
        targets: { "target-player": [target.id] },
      });
      if (branch === "leaves early") p.activate(remove);
      passEffectsStack(game);
    }
    expect(game.state.delayedTriggers).toHaveLength(0);
    if (branch === "level zero" || branch === "leaves early") {
      expect(target.zone("graveyard")).toEqual(old);
      expect(old.map((c) => object(c).incarnation)).toEqual(before);
      return;
    }
    expect(target.zone("graveyard")).toHaveLength(0);
    expect(other.zone("graveyard")).toEqual(unaffected);
    for (const card of old)
      expect(object(card)).toMatchObject({ zone: "banishment", facing: "face-down" });
    advanceToMain(game, p.id);
    if (branch === "loses abilities") {
      p.activate(blank);
      passEffectsStack(game);
    }
    if (branch === "moved card") {
      p.activate(move);
      passEffectsStack(game);
      expect(object(old[1]!).zone).toBe("hand");
    }
    const restored = resumeScenario(game);
    restored.p.activate(remove);
    for (let steps = 0; steps < 6 && restored.object(sword).zone === "field"; steps++) {
      const wait = restored.game.waitState();
      if (wait.kind !== "opportunity") throw new Error(wait.kind);
      restored.game.player(wait.playerId).pass();
    }
    expect(restored.object(sword).zone).toBe("banishment");
    expect(restored.game.state.stack).toHaveLength(0);
    for (const [i, card] of old.entries()) {
      if (branch === "moved card" && i === 1) {
        expect(restored.object(card).zone).toBe("hand");
        continue;
      }
      expect(restored.object(card)).toMatchObject({
        zone: "graveyard",
        facing: "face-up",
        incarnation: before[i]! + 2,
      });
    }
  });

import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { gloamspireHeadhunter } from "../../P24/allies/gloamspire-headhunter.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { engineeredSlime } from "../../MRC/allies/engineered-slime.ts";
import { powercellScenario } from "../../../testing/powercell-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { trainedBirdroid } from "./trained-birdroid.ts";
import { it, expect } from "vitest";

/** @covers 84lj40Kyhv-a2 */
for (const branch of ["another", "self", "opposing", "no class"])
  it(`checks the Powercell ability's actual target, ${branch}`, () => {
    const { game, q, stat, source, other, enemy, generate, spend } = powercellScenario(
      trainedBirdroid,
      { matching: branch !== "no class" },
    );
    const target = branch === "self" ? source : branch === "opposing" ? enemy : other;
    const base = stat(target, "power")!;
    generate();
    expect(stat(source, "power")).toBe(2);
    spend(target);
    expect(stat(source, "power")).toBe(2);
    passEffectsStack(game);
    expect(stat(target, "power")).toBe(base + 2);
    expect(stat(source, "power")).toBe(branch === "another" ? 3 : branch === "self" ? 4 : 2);
    advanceToMain(game, q.id);
    expect(stat(source, "power")).toBe(2);
  });

/** @covers 84lj40Kyhv-a1 */
for (const self of [true, false])
  it(`lets only friendly Automatons attack a unit with Stealth, self=${self}`, () => {
    const { game, p, q, object } = cardScenario(trainedBirdroid, {
      level: 2,
      zones: { field: [trainedBirdroid, engineeredSlime, giantTortoise] },
      opponent: { field: [gloamspireHeadhunter, engineeredSlime] },
    });
    const bird = p.card(trainedBirdroid),
      robot = p.card(engineeredSlime),
      turtle = p.card(giantTortoise),
      enemy = q.card(gloamspireHeadhunter);
    const sight = (ref: typeof bird) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
        (k) => k.name === "true-sight",
      );
    expect([bird, robot, turtle, q.card(engineeredSlime)].map(sight)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(() => p.declareAttack(turtle, enemy)).toThrow();
    p.declareAttack(self ? bird : robot, enemy);
    game.resolveCombatWithoutRetaliation();
    expect(object(enemy).zone).toBe("graveyard");
  });

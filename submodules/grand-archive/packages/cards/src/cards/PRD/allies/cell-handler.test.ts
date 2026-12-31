import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { engineeredSlime } from "../../MRC/allies/engineered-slime.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { cellHandler } from "./cell-handler.ts";
import { it, expect } from "vitest";

/** @covers pk9xycwz9g-a1 */
for (const choice of ["none", "Automaton", "Animal", "Beast", "no class"])
  it(`removes Pride and reduces power for this turn, summoning only for an Automaton, ${choice}`, () => {
    const { game, p, q, object, stat, pay } = cardScenario(cellHandler, {
      matching: choice !== "no class",
      reserve: 2,
      definitions: [powercell],
      zones: { hand: [cellHandler], field: [engineeredSlime, grayWolf, giantTortoise, blitzMage] },
      opponent: { field: [engineeredSlime], "main-deck": copies(2) },
    });
    const robot = p.card(engineeredSlime),
      beast = p.card(grayWolf),
      animal = p.card(giantTortoise);
    const chosen =
      choice === "Automaton"
        ? robot
        : choice === "Beast"
          ? beast
          : choice === "Animal"
            ? animal
            : undefined;
    const pride = (ref: typeof robot) =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
        (k) => k.name === "pride",
      );
    p.activate(cellHandler, { reservePayment: pay(2) });
    passEffectsStack(game);
    if (choice !== "no class") {
      announceTrigger(game, chosen ? [chosen] : [], [
        [p.card(blitzMage)],
        [q.card(engineeredSlime)],
        [robot, beast],
      ]);
      passEffectsStack(game);
    }
    expect([robot, beast, animal].map((c) => stat(c, "power"))).toEqual([
      2 - Number(chosen === robot),
      2 - Number(chosen === beast),
      1 - Number(chosen === animal),
    ]);
    expect([robot, beast].map(pride)).toEqual([chosen !== robot, chosen !== beast]);
    expect(p.cards(powercell)).toHaveLength(Number(chosen === robot));
    if (chosen === robot) expect(object(p.card(powercell)).states.has("rested")).toBe(true);
    advanceToMain(game, q.id);
    expect([robot, beast].map(pride)).toEqual([true, true]);
    expect([robot, beast, animal].map((c) => stat(c, "power"))).toEqual([2, 2, 1]);
  });

import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { powercell } from "../tokens/powercell.ts";
import { alchemicalScripture } from "./alchemical-scripture.ts";
import { it, expect } from "vitest";

/** @covers h9v2214upu-a1 */
for (const count of [3, 4, 5])
  it(`draws into memory for four or more friendly tokens, tokens=${count}`, () => {
    const setup = entryConditionResponse("cells", {
      kind: "summon",
      object: "Powercell",
      controller: "controller",
      amount: count,
    });
    const { game, p, object } = cardScenario(alchemicalScripture, {
      definitions: [powercell],
      zones: { field: [alchemicalScripture], hand: [setup], "main-deck": copies(3) },
      opponent: { field: [powercell] },
    });
    const top = p.zone("main-deck")[0]!;
    p.activate(setup);
    passEffectsStack(game);
    expect(p.cards(powercell)).toHaveLength(count);
    advanceToPhase(game, p.id, "end");
    expect(object(top).zone).toBe("main-deck");
    passEffectsStack(game);
    expect(object(top).zone).toBe(count >= 4 ? "memory" : "main-deck");
    expect(p.zone("memory")).toHaveLength(Number(count >= 4));
  });

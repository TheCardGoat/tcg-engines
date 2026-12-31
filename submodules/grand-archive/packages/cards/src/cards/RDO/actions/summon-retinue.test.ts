import { omenScenario } from "../../../testing/omen-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { vacuousServant } from "../../DTR/tokens/vacuous-servant.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { summonRetinue } from "./summon-retinue.ts";
import { it, expect } from "vitest";

/** @covers 7qg90wqPHs-a1 */
for (const n of [0, 2, 3, 4])
  it(`summons two rested servants and wakes both only at three or more omens, omens=${n}`, () => {
    const { game, p, object, activateFor } = omenScenario(summonRetinue, copies(n, giantTortoise), {
      reserve: 5,
      zones: { hand: [summonRetinue] },
      opponent: { banishment: [giantTortoise] },
      definitions: [vacuousServant],
    });
    activateFor(summonRetinue, 4);
    passEffectsStack(game);
    const summoned = p.cards(vacuousServant, { zone: "field" });
    expect(summoned).toHaveLength(2);
    for (const token of summoned) expect(object(token).states.has("rested")).toBe(n < 3);
  });

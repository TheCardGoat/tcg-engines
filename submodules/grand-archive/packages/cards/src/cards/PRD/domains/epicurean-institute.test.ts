import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { lumberingSteed } from "../../AMB/allies/lumbering-steed.ts";
import { elysianTestSubject } from "../tokens/elysian-test-subject.ts";
import { epicureanInstitute } from "./epicurean-institute.ts";
import { it, expect } from "vitest";

/** @covers axxaUOWHA3-a2 */
/** @covers axxaUOWHA3-a3 */
for (const destroyed of [true, false])
  it(`draws for upkeep sacrifice and summons a Test Subject on destruction, destroyed by attack=${destroyed}`, () => {
    const { p, q, game, object } = cardScenario(epicureanInstitute, {
      definitions: [elysianTestSubject],
      firstPlayer: "playerTwo",
      zones: { field: [epicureanInstitute], "main-deck": copies(4) },
      opponent: { field: [lumberingSteed], "main-deck": copies(4) },
    });
    const source = p.card(epicureanInstitute),
      top = p.zone("main-deck")[0]!;
    if (destroyed) {
      q.declareAttack(q.card(lumberingSteed), source);
      game.resolveCombatWithoutRetaliation();
      passEffectsStack(game);
    } else {
      advanceToPhase(game, p.id, "recollection");
      passEffectsStack(game);
    }
    expect(object(source).zone).toBe("graveyard");
    expect(object(top).zone).toBe(destroyed ? "main-deck" : "hand");
    const token = p.card(elysianTestSubject, { zone: "field" });
    expect(object(token)).toMatchObject({ controllerId: p.id, isToken: true });
  });

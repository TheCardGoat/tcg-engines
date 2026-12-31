import { damageScenario } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { anotherRound } from "./another-round.ts";
import { it, expect } from "vitest";

/** @covers 94KW6YRrtC-a1 */
for (const own of [0, 1, 2])
  for (const opposing of [0, 2])
    for (const damage of [0, 3, 12])
      it(`counts all graveyards but excludes the resolving copy, ours=${own}, theirs=${opposing}, damage=${damage}`, () => {
        const { game, p, object, activateFor } = damageScenario(anotherRound, damage, {
          reserve: 3,
          zones: {
            hand: [anotherRound],
            graveyard: [...copies(own, anotherRound), giantTortoise],
            "main-deck": [anotherRound, ...copies(5)],
          },
          opponent: {
            graveyard: [...copies(opposing, anotherRound), giantTortoise],
            memory: [anotherRound],
          },
        });
        const hero = p.zone("field")[0]!,
          spell = p.card(anotherRound, { zone: "hand" }),
          top = p.zone("main-deck")[0]!;
        activateFor(spell, 2);
        passEffectsStack(game);
        expect(object(spell).zone).toBe("graveyard");
        expect(object(hero).damage).toBe(Math.max(0, damage - 1 - 2 * (own + opposing)));
        expect(object(top).zone).toBe("memory");
      });

import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { arimaGaiasWings } from "../../DOA/allies/arima-gaias-wings.ts";
import { coronationCeremony } from "./coronation-ceremony.ts";
import { it, expect } from "vitest";

/** @covers y4PZCiE26a-a1 */
/** @covers y4PZCiE26a-a2 */
for (const kind of ["unique", "ordinary", "champion"])
  it(`discounts a unique ally and prevents Spells targeting the unit until end of turn, target=${kind}`, () => {
    const { game, p, q, object, pay, activateFor } = cardScenario(coronationCeremony, {
      reserve: 7,
      zones: { hand: [coronationCeremony, nascentBlast] },
      opponent: { field: [arimaGaiasWings, giantTortoise], "main-deck": copies(2) },
    });
    const target =
      kind === "unique"
        ? q.card(arimaGaiasWings)
        : kind === "ordinary"
          ? q.card(giantTortoise)
          : q.zone("field")[0]!;
    const targets = { "target-1": [target.objectId] };
    activateFor(coronationCeremony, kind === "unique" ? 1 : 3, { targets });
    passEffectsStack(game);
    const protectedUnit = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(target)).some(
        (k) => k.name === "spellshroud",
      );
    expect(protectedUnit()).toBe(true);
    const before = game.state;
    expect(() => p.activate(nascentBlast, { targets, reservePayment: pay(3) })).toThrow();
    expect(game.state).toEqual(before);
    advanceToMain(game, q.id);
    expect(protectedUnit()).toBe(false);
  });

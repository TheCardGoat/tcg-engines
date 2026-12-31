import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { revitalizingCleanse } from "../../DOA/actions/revitalizing-cleanse.ts";
import { fledgling } from "../tokens/fledgling.ts";
import { felicitousFlock } from "./felicitous-flock.ts";
import { it, expect } from "vitest";

/** @covers it9jbu4axg-a2 */
for (const matching of [true, false])
  it(`gives the summoned Fledgling a buff and temporary Intercept, matching=${matching}`, () => {
    const { p, game, object, pay } = cardScenario(felicitousFlock, {
      matching,
      reserve: 5,
      definitions: [fledgling],
      zones: { memory: [felicitousFlock], hand: [revitalizingCleanse], "main-deck": copies(6) },
      opponent: { "main-deck": copies(6) },
    });
    const flock = p.card(felicitousFlock);
    p.activate(revitalizingCleanse, { reservePayment: pay(5) });
    passEffectsStack(game);
    expect(object(flock).zone).toBe("memory");
    const tokens = p.cards(fledgling, { zone: "field" });
    expect(tokens).toHaveLength(Number(matching));
    if (!matching) return;
    const token = tokens[0]!;
    const intercept = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(token)).some(
        (k) => k.name === "intercept",
      );
    expect(intercept()).toBe(true);
    expect(object(token).counters.buff).toBe(1);
    advanceToMain(game, p.id, game.state.turn.number);
    expect(intercept()).toBe(false);
    expect(object(token).counters.buff).toBe(1);
  });

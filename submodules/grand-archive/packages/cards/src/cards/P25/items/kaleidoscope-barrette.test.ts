import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { fractalOfInsight } from "../../PRD/phantasias/fractal-of-insight.ts";
import { describe, it, expect } from "vitest";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { kaleidoscopeBarrette } from "./kaleidoscope-barrette.ts";

/** @covers qktid6zlyt-a1 */
describe("Kaleidoscope Barrette — entry draw", () => {
  proveOnEnterDraw({
    card: kaleidoscopeBarrette,
    abilityId: "qktid6zlyt-a1",
    cost: { kind: "memory", amount: 1 },
  });
});

/** @covers qktid6zlyt-a2 */
for (const n of [0, 3, 4, 5])
  it(`empowers once per friendly Phantasia and preserves the top card at four, count=${n}`, () => {
    const { game, p, object } = cardScenario(kaleidoscopeBarrette, {
      firstPlayer: "playerTwo",
      zones: {
        field: [kaleidoscopeBarrette, ...copies(n, fractalOfInsight)],
        "main-deck": copies(6),
      },
      opponent: { field: copies(4, fractalOfInsight), "main-deck": copies(3) },
    });
    const deck = p.zone("main-deck"),
      top = deck[0]!;
    advanceToPhase(game, p.id, "recollection");
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(n);
    expect(object(top).zone).toBe(n >= 4 ? "material-deck" : "main-deck");
    expect(object(top).states.has("preserved")).toBe(n >= 4);
    expect(p.zone("main-deck")).toEqual(deck.slice(Number(n >= 4)));
  });

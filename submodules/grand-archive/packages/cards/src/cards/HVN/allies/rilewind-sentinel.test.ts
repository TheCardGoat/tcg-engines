import { advanceToMain } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassFoster } from "../../../testing/class-foster.ts";
import { rilewindSentinel } from "./rilewind-sentinel.ts";

/** @covers y1utsihaxv-a1 */
describe("rilewind-sentinel — Class Bonus Foster", () => proveClassFoster(rilewindSentinel));

/** @covers y1utsihaxv-a2 */
for (const matching of [true, false])
  it(`grants Vigor only to its controller's allies when fostered, matching=${matching}`, () => {
    const { p, q, game, object } = cardScenario(rilewindSentinel, {
      matching,
      firstPlayer: "playerTwo",
      zones: { field: [rilewindSentinel, giantTortoise], "main-deck": copies(5) },
      opponent: { field: [giantTortoise], "main-deck": copies(5) },
    });
    const allies = [
      p.card(rilewindSentinel),
      p.card(giantTortoise),
      p.zone("field")[0]!,
      q.card(giantTortoise),
    ];
    const vigor = () =>
      allies.map((ref) =>
        grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
          (k) => k.name === "vigor",
        ),
      );
    expect(vigor()).toEqual([false, false, false, false]);
    advanceToMain(game, p.id);
    expect(vigor()).toEqual([matching, matching, false, false]);
  });

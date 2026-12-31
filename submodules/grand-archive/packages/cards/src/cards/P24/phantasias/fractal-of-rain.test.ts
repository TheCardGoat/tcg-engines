import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import {
  answerDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { fractalOfRain } from "./fractal-of-rain.ts";

/** @covers 3zb9p4lgdl-a1 */
describe("Fractal of Rain — Imbue keyword", () => {
  proveImbueKeyword({
    card: fractalOfRain,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "source-elements",
  });
});

/** @covers 3zb9p4lgdl-a2 */
for (const imbue of [true, false])
  for (const self of [true, false])
    it(`mills only the targeted player at our recollection, imbue=${imbue}, own deck=${self}`, () => {
      const { game, p, q, imbued, object } = playImbueEntry(
        fractalOfRain,
        giantTortoise,
        2,
        2,
        imbue,
        { zones: { "main-deck": copies(6) }, opponent: { "main-deck": copies(6) } },
      );
      expect(Boolean(imbued)).toBe(imbue);
      advanceToMain(game, q.id);
      expect(q.zone("graveyard")).toHaveLength(0);
      expect(p.zone("graveyard")).toHaveLength(0);
      const player = self ? p : q,
        other = self ? q : p,
        top = player.zone("main-deck")[0]!,
        next = player.zone("main-deck")[1]!;
      advanceToPhase(game, p.id, "recollection");
      passEffectsStack(game);
      const choose = (players: string[]) =>
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-player": players },
        });
      if (imbue) {
        expect(() => choose([p.id, q.id])).toThrow();
        choose([player.id]);
        passEffectsStack(game);
      } else {
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
      }
      expect(object(top).zone).toBe(imbue ? "graveyard" : "main-deck");
      expect(object(next).zone).toBe("main-deck");
      expect(other.zone("graveyard")).toHaveLength(0);
    });

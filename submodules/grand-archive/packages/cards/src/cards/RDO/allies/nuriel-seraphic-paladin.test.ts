import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { nurielSeraphicPaladin } from "./nuriel-seraphic-paladin.ts";

/** @covers b9lli2PE7I-a1 */
describe("Nuriel, Seraphic Paladin — Imbue keyword", () => {
  proveImbueKeyword({
    card: nurielSeraphicPaladin,
    cost: { kind: "reserve", amount: 4 },
    threshold: 3,
    requirement: "advanced",
  });
});

/** @covers b9lli2PE7I-a2 */
/** @covers b9lli2PE7I-a3 */
for (const reveal of [false, true])
  for (const amount of [2, 3, 4])
    it(`grants both counters on entry and one new Bulwark on the controller's level up, advanced=${amount}, reveal=${reveal}`, () => {
      const next = lineageTestChampion("Other", 1);
      const { game, p, q, object, stat, source, imbued } = playImbueEntry(
        nurielSeraphicPaladin,
        stormSlime,
        4,
        amount,
        reveal,
        {
          zones: { "material-deck": [next], "main-deck": copies(4) },
          opponent: { memory: copies(1), "material-deck": [next], "main-deck": copies(4) },
        },
      );
      const n = Number(amount >= 3 && reveal);
      expect(imbued).toBe(Boolean(n));
      const counters = () => [
        object(source).counters.bulwark ?? 0,
        object(source).counters.buff ?? 0,
      ];
      expect(counters()).toEqual([n, n]);
      expect(stat(source, "life")).toBe(2 + n);
      advanceToPhase(game, q.id, "materialize");
      q.materialize(next);
      passEffectsStack(game);
      expect(counters()).toEqual([n, n]);
      advanceToPhase(game, p.id, "materialize", game.state.turn.number);
      p.materialize(next);
      passEffectsStack(game);
      expect(counters()).toEqual([2 * n, n]);
      expect(object(p.zone("field")[0]!).activeDefinitionId).toBe(next.canonicalId);
    });

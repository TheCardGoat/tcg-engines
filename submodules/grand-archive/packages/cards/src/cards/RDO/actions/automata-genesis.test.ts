import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, resumeScenario } from "../../../testing/card-scenario.ts";
import { memoriteShardwing } from "../../PTM/tokens/memorite-shardwing.ts";
import { flowerbud } from "../../HVN/tokens/flowerbud.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { titanMkIi } from "../tokens/titan-mk-ii.ts";
import { describe, it, expect } from "vitest";
import { automataGenesis } from "./automata-genesis.ts";
import { proveSummonAction } from "../../../testing/summon-action.ts";

/** @covers 0L0AUYTwqU-a1 */
describe("automataGenesis", () => {
  proveSummonAction({ card: automataGenesis, cost: 12, tokens: [{ card: titanMkIi, count: 3 }] });
});

/** @covers 0L0AUYTwqU-a2 */
for (const bonus of [true, false])
  for (const extra of [true, false])
    it(`counts all tokens after summoning, buffs every friendly token ally without targets, Tonoris=${bonus}, extra=${extra}`, () => {
      const { game, p, q, activateFor } = cardScenario(automataGenesis, {
        name: bonus ? "Tonoris" : "Other",
        reserve: 13,
        definitions: [titanMkIi],
        zones: {
          hand: [automataGenesis],
          field: [giantTortoise, ...(extra ? [flowerbud, memoriteShardwing] : [])],
        },
        opponent: { field: [titanMkIi] },
      });
      activateFor(automataGenesis, 12);
      const resumed = resumeScenario(game);
      passEffectsStack(resumed.game);
      const titans = resumed.p.cards(titanMkIi, { zone: "field" });
      expect(titans).toHaveLength(3);
      const expected = bonus ? (extra ? 5 : 3) : 0;
      for (const token of [...titans, ...resumed.p.cards(memoriteShardwing)])
        expect(resumed.object(token).counters.buff ?? 0).toBe(expected);
      for (const other of [p.card(giantTortoise), q.card(titanMkIi), ...p.cards(flowerbud)])
        expect(resumed.object(other).counters.buff ?? 0).toBe(0);
    });

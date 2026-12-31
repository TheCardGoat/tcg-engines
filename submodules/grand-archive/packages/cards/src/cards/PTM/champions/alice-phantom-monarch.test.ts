import { baubleOfScarcity } from "../../DTR/items/bauble-of-scarcity.ts";
import { oneiricKey } from "../items/oneiric-key.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { miasmicFog } from "../../RDO/phantasias/miasmic-fog.ts";
import { maledictumVitae } from "../../SP4/actions/maledictum-vitae.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { alicePhantomMonarch } from "./alice-phantom-monarch.ts";

/** @covers emqOANitoD-a1 */
describe("Alice, Phantom Monarch — Lineage restriction", () => {
  proveChampionLineage({
    card: alicePhantomMonarch,
    lineageName: "Alice",
    level: 2,
    memoryCost: 2,
  });
});

/** @covers emqOANitoD-a2 */
for (const inherited of [true, false])
  for (const own of [true, false])
    it(`checks the Curse host when the advanced card is played, inherited=${inherited}, own=${own}`, () => {
      const { game, p, q, pay, object } = cardScenario(alicePhantomMonarch, {
        reserve: 4,
        champion: lineageTestChampion("Alice", 0),
        lineage: [
          lineageTestChampion("Alice", 1),
          alicePhantomMonarch,
          ...(inherited ? [enableAllTestElements(lineageTestChampion("Alice", 3))] : []),
        ],
        zones: { hand: [maledictumVitae, miasmicFog, woodlandSquirrels] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
      passEffectsStack(game);
      expect(object(hero).damage).toBe(0);
      p.activate(maledictumVitae, {
        targets: { "target-champion": [(own ? hero : foe).objectId] },
        reservePayment: pay(2),
      });
      passEffectsStack(game);
      expect(object(hero).damage).toBe(own ? 3 : 7);
      p.activate(miasmicFog, { reservePayment: pay(2) });
      passEffectsStack(game);
      expect(object(hero).damage).toBe(own ? 3 : 14);
    });

for (const advanced of [true, false])
  it(`counts only advanced materialization once, advanced=${advanced}`, () => {
    const item = advanced ? baubleOfScarcity : oneiricKey;
    const { game, p, object } = cardScenario(alicePhantomMonarch, {
      phase: "materialize",
      champion: lineageTestChampion("Alice", 0),
      lineage: [lineageTestChampion("Alice", 1), alicePhantomMonarch],
      zones: { "material-deck": [item] },
    });
    const hero = p.zone("field")[0]!;
    p.execute({ move: "materialize", cardId: p.card(item).objectId });
    passEffectsStack(game);
    expect(object(hero).damage).toBe(advanced ? 7 : 0);
    expect(object(p.card(item)).zone).toBe("field");
  });

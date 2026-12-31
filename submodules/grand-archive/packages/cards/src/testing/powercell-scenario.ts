import { expect } from "vitest";
import type { GrandArchiveTestCardDefinition } from "@tcg/grand-archive-engine/testing";
import { powercell } from "../cards/MRC/tokens/powercell.ts";
import { productionCrawldroid } from "../cards/PRD/allies/production-crawldroid.ts";
import { cardScenario, copies } from "./card-scenario.ts";
import { entryConditionResponse } from "./entry-condition-response.ts";
import { passEffectsStack } from "./decisions.ts";

export function powercellScenario(
  card: GrandArchiveTestCardDefinition,
  {
    matching = true,
    count = 1,
    hand = [],
  }: {
    matching?: boolean;
    count?: number;
    hand?: readonly GrandArchiveTestCardDefinition[];
  } = {},
) {
  const summon = entryConditionResponse("powercell-supply", {
    kind: "summon",
    controller: "controller",
    object: "Powercell",
    amount: count,
  });
  const result = cardScenario(card, {
    reserve: count,
    definitions: [powercell],
    matching,
    zones: { field: [card, productionCrawldroid], hand: [summon, ...hand], "main-deck": copies(4) },
    opponent: { field: [productionCrawldroid, powercell], "main-deck": copies(3) },
  });
  const { p, q, game, object, pay } = result;
  const source = p.card(card),
    other = p.card(productionCrawldroid),
    enemy = q.card(productionCrawldroid);
  const generate = () => {
    p.activate(summon);
    passEffectsStack(game);
    const cells = p.cards(powercell, { zone: "field" });
    expect(cells).toHaveLength(count);
    for (const cell of cells) expect(object(cell).isToken).toBe(true);
  };
  const spend = (target = other) => {
    const cell = p.cards(powercell, { zone: "field" })[0]!;
    p.activateAbility(cell, "qzzadf9q1v-a1", {
      reservePayment: pay(1),
      targets: { "target-1": [target.objectId] },
    });
  };
  return { ...result, source, other, enemy, generate, spend };
}

import { it } from "vitest";

export function provePowercellStats(
  card: GrandArchiveTestCardDefinition,
  {
    minimum,
    power,
    life,
    lifeBonus = 0,
    levelBonus = 0,
    classBonus = false,
  }: {
    minimum: number;
    power: number;
    life: number;
    lifeBonus?: number;
    levelBonus?: number;
    classBonus?: boolean;
  },
) {
  for (const matching of classBonus ? [true, false] : [true])
    it(`rechecks the threshold of ${minimum} friendly Powercells on each sacrifice, matching=${matching}`, () => {
      const count = minimum + 1;
      const { p, game, stat, source, generate, spend } = powercellScenario(card, {
        matching,
        count,
      });
      const hero = p.zone("field")[0]!;
      const check = (remaining: number) => {
        const enabled = matching && remaining >= minimum;
        expect(stat(source, "power")).toBe(power + Number(enabled));
        expect(stat(source, "life")).toBe(life + (enabled ? lifeBonus : 0));
        expect(stat(hero, "level")).toBe(enabled ? levelBonus : 0);
      };
      check(0);
      generate();
      check(count);
      for (let remaining = count - 1; remaining >= 0; remaining--) {
        spend();
        check(remaining);
        passEffectsStack(game);
        check(remaining);
      }
    });
}

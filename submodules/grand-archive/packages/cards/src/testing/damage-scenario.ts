import { expect } from "vitest";
import { cardScenario } from "./card-scenario.ts";
import { passEffectsStack } from "./decisions.ts";
import { entryConditionResponse } from "./entry-condition-response.ts";

/** Apply damage through the normal effects stack before testing a threshold. */
export function damageScenario(
  card: Parameters<typeof cardScenario>[0],
  damage: number,
  options: NonNullable<Parameters<typeof cardScenario>[1]> = {},
) {
  const hit = entryConditionResponse("threshold", {
    kind: "deal-damage",
    recipient: { kind: "champion", player: "controller" },
    source: { kind: "source" },
    amount: damage,
  });
  const result = cardScenario(card, {
    life: 60,
    ...options,
    zones: { ...options.zones, hand: [...(options.zones?.hand ?? []), hit] },
  });
  const { p, game, object } = result;
  p.activate(hit);
  passEffectsStack(game);
  expect(object(p.zone("field")[0]!).damage).toBe(damage);
  return result;
}

import type { GrandArchiveCardInstanceRef } from "@tcg/grand-archive-engine/testing";
import { flickeringCinder } from "../cards/DTR/actions/flickering-cinder.ts";
import { aeneanScorchingComet } from "../cards/PRD/actions/aenean-scorching-comet.ts";
import { aeneanSparkAlight } from "../cards/PRD/actions/aenean-spark-alight.ts";

/** Each probe is a separate activation. Use a level-zero champion to deal the base damage. */
const hits = { 1: flickeringCinder, 2: aeneanScorchingComet, unpreventable: aeneanSparkAlight };
type Hit = keyof typeof hits;
export function damageSpells(...amounts: Hit[]) {
  return amounts.map((n) => hits[n]);
}
export function dealSpellDamage(
  { p, pay, game }: ReturnType<typeof cardScenario>,
  target: GrandArchiveCardInstanceRef,
  amount: Hit,
) {
  const card = p.cards(hits[amount], { zone: "hand" })[0];
  if (!card) throw new Error("Missing spell for the requested damage");
  p.activate(card, {
    reservePayment: pay(amount === 1 ? 1 : 2),
    targets: { "target-1": [target.objectId] },
  });
  passEffectsStack(game);
}

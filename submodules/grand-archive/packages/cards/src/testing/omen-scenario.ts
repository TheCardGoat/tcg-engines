import type { GrandArchiveTestCardDefinition as Card } from "@tcg/grand-archive-engine/testing";
import { expect } from "vitest";
import { cardScenario } from "./card-scenario.ts";
import { entryConditionResponse } from "./entry-condition-response.ts";
import { passEffectsStack } from "./decisions.ts";

/** Each marked card counts once, even with multiple counters. Both players can have omens. */
export function omenScenario(
  card: Card,
  banished: readonly Card[],
  options: NonNullable<Parameters<typeof cardScenario>[1]> & { marked?: boolean } = {},
) {
  const { zones = {}, marked = true, name = "Ciel", ...rest } = options;
  const setup = entryConditionResponse("designate-omens", {
    kind: "add-counter",
    counter: "omen",
    amount: marked ? 2 : 0,
    subject: { kind: "each", collection: { zones: ["banishment"], player: "each-player" } },
  });
  const scene = cardScenario(card, {
    name,
    ...rest,
    zones: { ...zones, banishment: banished, hand: [setup, ...(zones.hand ?? [])] },
  });
  const { p, q, game, object } = scene;
  if (rest.firstPlayer === "playerTwo") q.pass();
  p.activate(setup);
  passEffectsStack(game);
  const own = p.zone("banishment");
  expect(own).toHaveLength(banished.length);
  for (const entry of own) expect(object(entry).counters.omen ?? 0).toBe(marked ? 2 : 0);
  return { ...scene, omens: own, hero: p.zone("field")[0]!, foe: q.zone("field")[0]! };
}

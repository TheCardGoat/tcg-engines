import { describe, expect, test, vi } from "vite-plus/test";

vi.mock("../../../animation", async () => {
  const actual = await vi.importActual<typeof import("../../../animation")>("../../../animation");
  return { ...actual, SoundPlayer: () => null };
});

import { listScenarios, P1, P2 } from "../../../engine/fixtures/scenarios";
import {
  assertCurrentCardQaCatalog,
  CURRENT_CARD_QA_EXCLUDED_SET_CODES,
  currentCardQaCards,
  currentCardQaCases,
} from "../../../engine/fixtures/scenarios/current-card-qa";

describe("current-card QA cases", () => {
  test("map every current non-alpha, non-spoiler card to authored scenario cases", () => {
    assertCurrentCardQaCatalog();

    const scenarios = new Map(listScenarios().map((scenario) => [scenario.id, scenario]));
    const seen = new Map<string, string>();
    for (const entry of currentCardQaCases) {
      const cardKey = qaCardKey(entry.card);
      expect(
        CURRENT_CARD_QA_EXCLUDED_SET_CODES.includes(
          entry.card.set.code as (typeof CURRENT_CARD_QA_EXCLUDED_SET_CODES)[number],
        ),
        `${cardKey} uses an excluded set`,
      ).toBe(false);
      expect(seen.get(cardKey), `${cardKey} is mapped more than once`).toBeUndefined();
      expect(
        entry.scenarioIds.length,
        `${cardKey} has at least one authored scenario`,
      ).toBeGreaterThan(0);
      for (const scenarioId of entry.scenarioIds) {
        const scenario = scenarios.get(scenarioId);
        if (!scenario) throw new Error(`${cardKey} references missing scenario ${scenarioId}`);
        const engine = scenario.build();
        // Confirm the exact printing before projection hides face-down Legends.
        const cards = [
          ...engine.getCardsInZone("hand", P1),
          ...engine.getCardsInZone("resolving", P1),
          ...[P1, P2].flatMap((side) => [
            ...engine.getCardsInZone("field", side),
            ...engine.getCardsInZone("legendArea", side),
          ]),
        ];
        expect(
          cards.some((card) => card.definitionId === entry.card.id),
          `${scenarioId} must contain ${cardKey} in play or in the player's hand`,
        ).toBe(true);
      }
      seen.set(cardKey, entry.note);
    }

    expect([...seen.keys()].sort()).toEqual(currentCardQaCards.map(qaCardKey).sort());
  });
});

function qaCardKey(card: { set: { code: string }; slug: string }): string {
  return `${card.set.code}:${card.slug}`;
}

import type { Domain } from "@tcg/riftbound-types";
import type { FixtureCard } from "./test-engine.ts";

/** Stable catalog references for explicit test resource payments. */
export const testRunes: Readonly<Record<Domain, string>> = Object.freeze({
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
});

const domains: readonly Domain[] = ["fury", "calm", "mind", "body", "chaos", "order"];

/** Arrange ready runes only. Payments still require explicit public player actions. */
export function runeBoard(
  count: number,
  selectedDomains: readonly Domain[] = domains,
): FixtureCard[] {
  if (!Number.isSafeInteger(count) || count < 0)
    throw new Error("Rune count must be a nonnegative safe integer");
  if (new Set(selectedDomains).size !== selectedDomains.length)
    throw new Error("Rune domains must be unique");
  return selectedDomains.flatMap((domain) =>
    Array.from({ length: count }, () => ({ cardId: testRunes[domain] })),
  );
}

export function garenTestDeck(battlefields: string[]) {
  return {
    legend: "ogs-023-024",
    champion: "ogs-007-024",
    battlefields,
    main: Array.from({ length: 13 }, (_, i) => Array<string>(3).fill(`ogn-${127 + i}-298`)).flat(),
    runes: [...Array<string>(6).fill("ogn-126-298"), ...Array<string>(6).fill("ogn-214-298")],
  };
}

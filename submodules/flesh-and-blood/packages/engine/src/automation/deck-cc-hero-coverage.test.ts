import { describe, expect, it } from "vitest";
import { fleshAndBloodDeckCardLibrary } from "../../../cards/src/deck-library.ts";
import { listAdultCcLegalHeroPrintings } from "./adult-cc-heroes.ts";
import { getFabDeck, listFabDecks } from "./deck-catalog.ts";
import { reviewFabPracticeDecks, validateFabDeckTextFixture } from "./validate-text-deck.ts";

describe("adult Classic Constructed hero coverage", () => {
  it("gives every adult CC-legal hero printing a validator-clean CC list", () => {
    const heroes = listAdultCcLegalHeroPrintings(fleshAndBloodDeckCardLibrary);
    expect(heroes.length).toBeGreaterThan(0);
    const ccLists = listFabDecks({ format: "classic-constructed" });
    const missing: string[] = [];
    const illegal: string[] = [];

    for (const hero of heroes) {
      const fixtures = ccLists.filter((deck) => deck.hero === hero.name);
      if (fixtures.length === 0) {
        missing.push(hero.name);
        continue;
      }
      const accepted = fixtures.filter((fixture) => {
        const result = validateFabDeckTextFixture(fleshAndBloodDeckCardLibrary, fixture);
        return result.unresolved.length === 0 && result.valid;
      });
      if (accepted.length === 0) {
        illegal.push(
          `${hero.name}: ${fixtures
            .map((fixture) => {
              const result = validateFabDeckTextFixture(fleshAndBloodDeckCardLibrary, fixture);
              return `${fixture.id} unresolved=${result.unresolved.join("|") || "none"} issues=${result.issues
                .map((issue) => issue.code)
                .join("|")}`;
            })
            .join("; ")}`,
        );
      }
    }

    expect(missing, "adult CC-legal heroes without a CC list").toEqual([]);
    expect(illegal, "CC lists rejected by the shipped validator").toEqual([]);
  });

  it("separates historical format exclusions from broken practice decks", () => {
    const decks = reviewFabPracticeDecks(fleshAndBloodDeckCardLibrary);
    expect(decks.map(({ deck }) => deck.id)).toEqual(listFabDecks().map((deck) => deck.id));
    expect(decks.filter((row) => !row.valid && !row.historical)).toEqual([]);
    const current = decks.filter(({ valid }) => valid).map(({ deck }) => deck);
    expect(current.filter(({ format }) => format === "classic-constructed").length).toBeGreaterThan(
      1,
    );
    expect(current.some(({ format }) => format === "silver-age")).toBe(true);
    const jarl = decks.find(({ deck }) => deck.id === "cc-edinburgh-5th-jarl");
    expect(jarl?.historical).toBe(true);
    expect(jarl?.issues.some(({ message }) => message.includes("Ripple Away"))).toBe(true);
  });

  it("seats a two-handed weapon on Bravo coverage so empty-hand turns can still attack", () => {
    const bravo = getFabDeck("cc-coverage-bravo-showstopper");
    expect(bravo?.arena ?? "").toMatch(/Anothos/);
  });

  it("uses the shipped validator as the legality oracle, not fixture presence", () => {
    const remembrance = getFabDeck("cc-konrad-weiss-oscilio");
    const hamburg = getFabDeck("cc-hamburg-2nd-oscilio");
    const forked = getFabDeck("cc-coverage-oscilio-forked-continuum");
    if (!remembrance || !hamburg || !forked) throw new Error("expected Oscilio catalog lists");
    const banned = validateFabDeckTextFixture(fleshAndBloodDeckCardLibrary, remembrance);
    // Constella Intelligence reached Living Legend. Keep the tournament
    // fixture intact and distinguish the legal Forked Continuum printing.
    const retired = validateFabDeckTextFixture(fleshAndBloodDeckCardLibrary, hamburg);
    expect(retired.unresolved).toEqual([]);
    expect(retired.valid).toBe(false);
    expect(
      retired.issues.some(
        (issue) => issue.code === "format_legal" && issue.message.includes(hamburg.hero),
      ),
    ).toBe(true);
    const legal = validateFabDeckTextFixture(fleshAndBloodDeckCardLibrary, forked);
    expect(banned.valid).toBe(false);
    expect(banned.issues.some((issue) => issue.code === "format_legal")).toBe(true);
    expect(legal.unresolved).toEqual([]);
    expect(legal.valid).toBe(true);
  });
});

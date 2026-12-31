import { webcrypto } from "node:crypto";
import { fleshAndBloodStructuredCardsByCanonicalId } from "@tcg/flesh-and-blood-cards";
import { fleshAndBloodCatalogIdentityProjection } from "@tcg/flesh-and-blood-cards/catalog";
import { fabPresentationCatalog } from "@tcg/flesh-and-blood-cards/presentation-catalog";
import type { FabCardDefinitionInput } from "@tcg/flesh-and-blood-engine/simulator";
import { FIXTURE_BOARD_CARD_DEFINITIONS } from "./engine-scenarios/fixture-cards";
import { allHeroSpecialCardDefinitions } from "./hero-special-ui/visualCards";
import { isFabFixtureArtPlaceholder } from "./fixture-art-placeholders";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { definitionsForFabMatchPresentation } from "./cardArt";
import { FAB_ENGINE_SCENARIOS } from "./engineScenarios";
import {
  fixturePresentationCanonicalId,
  fixturePresentationDefinitions,
} from "./fixture-presentation";
import { FabPresentationRegistry } from "./presentation-registry";

beforeEach(() => vi.stubGlobal("crypto", webcrypto));
afterEach(() => vi.unstubAllGlobals());

// Source printing catalogs explicitly contain no image pairs for these cards.
// Keep this list exact: new gaps AND repaired entries fail the audit, so the
// documented debt cannot grow silently or outlive its repair.
const KNOWN_SOURCE_GAPS: ReadonlySet<string> = new Set([
  "98CqQctT9798DjgnBQ6Fg", // Rise to the Challenge, red
]);

// These stand-ins reproduce board positions, not card abilities. A reference
// must still select the right named card, pitch and printed numbers.
it("pins board and hero fixtures to the correct printed card", () => {
  const fixtures: readonly FabCardDefinitionInput[] = [
    ...Object.values(FIXTURE_BOARD_CARD_DEFINITIONS),
    ...Object.values(allHeroSpecialCardDefinitions()),
  ];
  const normalize = (name: string) => name.toLowerCase().replace(/,| \(blue\)$/g, "");
  for (const def of fixtures) {
    const id = def.canonicalId;
    const ref = fixturePresentationCanonicalId(id);
    if (isFabFixtureArtPlaceholder(id)) {
      expect(ref, id).toBeUndefined();
      continue;
    }
    if (!ref) throw new Error(`Missing fixture reference for ${id}`);
    const card = fabPresentationCatalog.records[ref];
    expect(normalize(card.name), id).toBe(normalize(def.name ?? ""));
    // A back such as Viserai, Usurper can be shared by multiple fronts.
    // Follow this printing to its physical card before reading its stats.
    const front = card.defaultPrintingId
      ? fleshAndBloodCatalogIdentityProjection.frontCanonicalIdByBackPrintingId.get(
          card.defaultPrintingId,
        )
      : undefined;
    const physical = fleshAndBloodStructuredCardsByCanonicalId.get(front ?? ref);
    const layout = physical?.layout;
    const numeric = front
      ? layout && "back" in layout && layout.back.name === card.name
        ? layout.back.numeric
        : undefined
      : physical?.base.numeric;
    if (!numeric) throw new Error(`No structured card for ${id}`);
    for (const key of ["pitch", "cost", "power", "defense"] as const) {
      if (def[key] !== undefined) expect(numeric[key], `${id} ${key}`).toBe(Number(def[key]));
    }
    if (def.intelligence !== undefined) expect(numeric.intellect, id).toBe(def.intelligence);
    if (def.health !== undefined && numeric.life !== undefined)
      expect(numeric.life, id).toBe(def.health);
  }
});

// Exercise the production catalog loader and match-scoped registry, including
// explicit artwork references for synthetic fixtures. Do not seed test art.
it.each(FAB_ENGINE_SCENARIOS)(
  "$id has no undocumented board or preview artwork gaps",
  async (scenario) => {
    const match = scenario.boot();
    const definitions = fixturePresentationDefinitions(
      definitionsForFabMatchPresentation(match.runtime.getState()),
    );
    const registry = new FabPresentationRegistry();
    await registry.ensure(definitions);
    expect(registry.getSnapshot().error).toBeUndefined();
    expect(registry.getSnapshot().unavailableCanonicalIds).toEqual([]);
    const missing = definitions.flatMap((definition) => {
      const art = registry.getSnapshot().resolver.resolveFabCardArt({
        ...definition,
        name: definition.name ?? definition.base?.names[0],
      });
      return art.boardImageUrl && art.printedImageUrl ? [] : [definition.canonicalId];
    });
    expect(missing.sort()).toEqual(
      definitions
        .map((definition) => definition.canonicalId)
        .filter((id) => KNOWN_SOURCE_GAPS.has(id))
        .sort(),
    );
  },
);

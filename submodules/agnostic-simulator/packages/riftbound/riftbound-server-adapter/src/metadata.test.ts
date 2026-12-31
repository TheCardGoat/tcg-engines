import { expect, it } from "vitest";
import { riftboundCatalog } from "@tcg/riftbound-cards";
import { tournamentDecks } from "@tcg/riftbound-engine";
import { createRiftboundApiAdapter } from "./api";
it("projects the registered legend consistently across alternate printings and leaves unknown decks unclassified", () => {
  const metadata = createRiftboundApiAdapter(riftboundCatalog).metadata!;
  const id = tournamentDecks["gorica-akali"]!.legend;
  const first = metadata.projectDeck([{ cardId: id, sectionId: "legend", quantity: 1 }]);
  expect(first.facets).toHaveLength(1);
  expect(first.facets[0]!.label.toLowerCase()).toContain("akali");
  const definition = riftboundCatalog.cards.find((c) => c.canonicalId === first.facets[0]!.key)!;
  for (const printing of definition.printings)
    expect(metadata.projectDeck([{ cardId: printing.id, quantity: 1 }]).facets[0]!.key).toBe(
      first.facets[0]!.key,
    );
  expect(metadata.projectDeck([{ cardId: "unknown", quantity: 1 }]).facets).toEqual([]);
  expect(metadata.capabilities.archetypes).toBe(false);
});

it("includes starter champion legends in the same identity projection", () => {
  const metadata = createRiftboundApiAdapter(riftboundCatalog).metadata!;
  const id = tournamentDecks["ekpilot-master-yi"]!.legend;
  const result = metadata.projectDeck([{ cardId: id, sectionId: "legend", quantity: 1 }]);
  expect(result.facets).toHaveLength(1);
  expect(result.facets[0]!.label.toLowerCase()).toContain("wuju");
});

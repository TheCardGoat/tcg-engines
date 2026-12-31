import { riftboundCatalog } from "./generated/riftbound-catalog.ts";
import subtitles from "./generated/riftbound-card-subtitles.json" with { type: "json" };

const cards = new Map(
  riftboundCatalog.cards.flatMap((card) =>
    [card.canonicalId, ...card.printings.map((printing) => printing.id)].map(
      (id) => [id, card] as const,
    ),
  ),
);
const championNames = new Set(
  riftboundCatalog.cards
    .filter((card) => card.cardType.includes("champion") && card.cardType.includes("unit"))
    .map((card) => card.name),
);
const importedSubtitles: Readonly<Record<string, string>> = subtitles;

/** Full display identity; imported names and engine identity remain unchanged. */
export function getRiftboundCardName(id: string, sourceName?: string): string {
  const card = cards.get(id);
  if (!card) return sourceName ?? "Unknown card";
  let name = sourceName ?? card.name;
  const subtitle = card.subtitle ?? importedSubtitles[card.canonicalId];
  if (subtitle && !name.includes(", ")) name = `${name}, ${subtitle}`;
  if (card.cardType.split(" ").includes("legend")) {
    const champion = card.tags.find((tag) => championNames.has(tag));
    if (champion && name !== champion && !name.startsWith(`${champion}, `)) {
      name = `${champion}, ${name}`;
    }
  }
  return name;
}

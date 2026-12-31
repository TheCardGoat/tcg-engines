import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import type { RiftboundCardDefinition } from "@tcg/riftbound-types";
import { legacy } from "../../gallery.ts";
import { galleryPreviewsFromSnapshot } from "../src/index.ts";
import { legacyPreviews } from "../../../packages/cards/src/gameplay/legacy-printings.ts";

type Preview = (typeof legacyPreviews)[number];
const ordered = (values: readonly string[]) => [...values].sort().join("|");
const title = ({ name, subtitle }: Pick<Preview, "name" | "subtitle">) =>
  [name, subtitle].filter(Boolean).join(", ").replaceAll("’", "'");

function differences(expected: Preview, card: RiftboundCardDefinition) {
  const fields: string[] = [];
  if (title(expected) !== title(card)) fields.push("name");
  if (ordered(expected.cardType.split(" ")) !== ordered(card.cardType.split(" ")))
    fields.push("cardType");
  if (ordered(expected.domains) !== ordered(card.domains.filter((d) => d !== "colorless")))
    fields.push("domains");
  if (ordered(expected.tags) !== ordered(card.tags)) fields.push("tags");
  for (const stat of ["energy", "power", "might"] as const) {
    if ((expected[stat] ?? 0) !== (card[stat] ?? 0)) fields.push(stat);
  }
  return fields;
}

// Track changes to all normalized fields without copying text or artwork
// into the compact monthly evidence.
function galleryFacts(card: RiftboundCardDefinition) {
  const { canonicalId, name, subtitle, cardType, tags, domains, energy, power, might } = card;
  return {
    canonicalId,
    name,
    subtitle,
    cardType,
    tags,
    domains,
    energy,
    power,
    might,
    sha256: createHash("sha256").update(JSON.stringify(card)).digest("hex"),
  };
}

// Match only the printed collector code. Alternate art, tokens and runes can
// have the same numeric collectorNumber as an unrelated main set card.
export function reviewLegacy(raw: unknown) {
  const { announced, cards } = galleryPreviewsFromSnapshot(raw);
  if (!announced) return null;
  const expected = new Map<string, Preview>();
  for (const item of legacyPreviews) {
    for (const number of item.numbers) {
      if (expected.has(number)) throw new Error("Repeated Legacy preview " + number);
      expected.set(number, item);
    }
  }
  const gallery = new Map(cards.map((card) => [card.printings[0].collectorNumber, card]));
  const numbers = [...new Set([...expected.keys(), ...gallery.keys()])].sort();
  const printings = numbers.map((number) => {
    const preview = expected.get(number);
    const card = gallery.get(number);
    const changed = preview && card ? differences(preview, card) : [];
    return {
      number,
      status: !card
        ? "awaiting-gallery"
        : !preview
          ? "new-preview"
          : changed.length
            ? "preview-conflict"
            : "preview-match",
      preview,
      gallery: card && galleryFacts(card),
      changed,
    };
  });
  const base = printings.filter(
    ({ number }) =>
      /^\d{3}$/.test(number) && Number(number) >= 1 && Number(number) <= legacy.collectorNumberMax,
  );
  return {
    set: legacy.id,
    collectorNumberMax: legacy.collectorNumberMax,
    revealed: base.length,
    inGallery: base.filter((entry) => entry.gallery).length,
    printings,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = process.argv[2];
  if (!input) throw new Error("Pass the official gallery snapshot path");
  console.log(JSON.stringify(reviewLegacy(JSON.parse(await readFile(input, "utf8")))));
}

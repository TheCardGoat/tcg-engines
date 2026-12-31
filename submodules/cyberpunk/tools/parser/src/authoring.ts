import type { CardDefinition } from "@tcg/cyberpunk-types";
import { parseStructuredCard } from "./parser.ts";

const categories = { unit: "units", legend: "legends", gear: "gear", program: "programs" } as const;
const pascal = (value: string) =>
  value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");

/** Build review files only. Do not modify the authored pool or its local translations. */
export function prepareAuthoring(card: CardDefinition) {
  const { slug } = card;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("Invalid canonical slug " + slug);
  const { definition, unparsedSegments } = parseStructuredCard(card);
  if (unparsedSegments.length)
    throw new Error(
      slug + " needs rules review: " + unparsedSegments.map((part) => part.reason).join("; "),
    );
  if (card.legality !== "legal") throw new Error(slug + " is not released for play");
  if (
    card.rulesText?.trim() &&
    !definition.abilities.length &&
    !definition.attachment &&
    !definition.costModifier
  ) {
    throw new Error(slug + " has unimplemented rules");
  }
  const {
    name,
    subname,
    displayName,
    rulesText,
    flavorText,
    description,
    youtubeUrl,
    sourceUrl,
    printings,
    selectedPrintingId,
    keywords: _keywords,
    timingTriggers: _timingTriggers,
    abilities,
    reminderText,
    attachment,
    classifications,
    ...fields
  } = definition;
  const typeName = pascal(card.type) + "CardDefinition";
  const prefix = card.set.code
    .toLowerCase()
    .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
  if (!/^[a-z][a-zA-Z0-9]*$/.test(prefix)) throw new Error("Unsupported set code " + card.set.code);
  const symbol = prefix + pascal(slug);
  const directory = categories[card.type];
  const text = {
    name,
    subname,
    displayName,
    rulesText,
    flavorText,
    description,
    youtubeUrl,
    sourceUrl,
  };
  const body = {
    ...fields,
    ...(classifications.length && { classifications }),
    ...(abilities.length && { abilities }),
    ...(attachment && { attachment }),
    ...(reminderText.length && { reminderText }),
  };
  return {
    slug,
    symbol,
    directory,
    metadata: { canonicalSetCode: card.set.code, printings, selectedPrintingId },
    card: [
      "import type { " + typeName + ' } from "@tcg/cyberpunk-types";',
      'import { defineCyberpunkCard } from "../../define.ts";',
      "import { " + symbol + 'I18n } from "./' + slug + '.i18n.ts";',
      "",
      "export const " +
        symbol +
        " = defineCyberpunkCard(" +
        JSON.stringify(body) +
        ", " +
        symbol +
        "I18n) satisfies " +
        typeName +
        ";",
      "",
    ].join("\n"),
    locale: [
      'import type { CyberpunkCardLocale, CyberpunkLocale } from "@tcg/cyberpunk-types";',
      "",
      "export const " +
        symbol +
        "I18n: Record<CyberpunkLocale,CyberpunkCardLocale> = " +
        JSON.stringify({ en: text }) +
        ";",
      "",
    ].join("\n"),
  };
}

import { readFile } from "node:fs/promises";
import { canonicalCards } from "../packages/cards/src/gameplay/definitions.ts";
import { officialGameplayCards } from "../packages/cards/src/gameplay/official.ts";

// A locale catalog must contain translated text, not merely a locale label.
const locale = process.argv[2] ?? "pt-BR";
const file = process.argv[3] ?? "packages/cards/src/generated/riftbound-translations.json";
const catalog = JSON.parse(await readFile(file, "utf8"));
const byId = new Map(officialGameplayCards.map((card) => [card.id, card]));
const translations = new Map(
  (catalog.locale === locale ? catalog.cards : []).map((card) => [card.canonicalId, card]),
);
const missing = [];
let required = 0;
for (const definition of canonicalCards) {
  const printings = definition.printings.map((id) => byId.get(id));
  const hasText = (value) => Boolean(value?.trim() && value.trim() !== "[NO TEXT]");
  const source = printings.find((card) => hasText(card.rulesText) || hasText(card.effectText));
  const behavior = definition.behavior;
  const hasBehavior =
    behavior &&
    Object.entries(behavior).some(([key, value]) =>
      key === "effects" ? Array.isArray(value) && value.length > 0 : value !== undefined,
    );
  if (!source && !hasBehavior) continue;
  required++;
  // Translation catalogs may index any official printing of the canonical card.
  const candidates = definition.printings.map((id) => translations.get(id)).filter(Boolean);
  const localized =
    candidates.find(
      (card) =>
        card.name?.trim() &&
        ((source && !hasText(source.rulesText)) || card.rulesTextPlain?.trim()) &&
        (!hasText(source?.effectText) || card.effectTextPlain?.trim()),
    ) ?? candidates[0];
  const absent = [];
  if (!localized?.name?.trim()) absent.push("name");
  if ((!source || hasText(source.rulesText)) && !localized?.rulesTextPlain?.trim())
    absent.push("rulesTextPlain");
  if (hasText(source?.effectText) && !localized?.effectTextPlain?.trim())
    absent.push("effectTextPlain");
  if (absent.length)
    missing.push({ id: definition.id, name: (source ?? printings[0]).name, fields: absent });
}
console.log(
  JSON.stringify(
    {
      locale,
      catalogLocale: catalog.locale,
      required,
      covered: required - missing.length,
      missing,
    },
    null,
    2,
  ),
);
if (missing.length) process.exitCode = 1;

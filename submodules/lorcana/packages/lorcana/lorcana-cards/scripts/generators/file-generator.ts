/**
 * File Generator
 *
 * Generates individual TypeScript files for each card, organized by set and card type.
 * Also generates index files for aggregation at each level.
 *
 * ID FORMAT (DO NOT CHANGE): Card `id` must always be a 3-character short id (e.g. "wrC"),
 * from the alphabet 0-9, a-z, A-Z. It must NOT be a printing id (e.g. "set1-104"). The
 * 3-char format is required by the runtime and must not be changed.
 */

import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import type {
  AbilityDefinition,
  ActionCard,
  CardType,
  CharacterCard,
  I18nProperties,
  ItemCard,
  Languages,
  LocationCard,
} from "@tcg/lorcana-types";
import { readTranslationModule } from "../utils/card-translation";
import { cardTextToPlainString, splitCardText } from "../utils/structured-card-text";
import type { CanonicalCard, CardPrinting, SetDefinition } from "../types";

const CARD_TYPES: CardType[] = ["character", "action", "item", "location"];

/** Derive display name from name + version (for file naming and labels only; not stored on card) */
function getDisplayName(card: { name: string; version?: string }): string {
  return card.version ? `${card.name} - ${card.version}` : card.name;
}

/** Replace backtick with apostrophe in names (e.g. "Ghostly`s Tale" → "Ghostly's Tale"). */
function normalizeNameForConversion(str: string): string {
  return (str || "").replace(/`/g, "'");
}

/**
 * Convert a string to kebab-case for file names
 */
function toKebabCase(str: string): string {
  const normalized = normalizeNameForConversion(str);
  return normalized
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "") // Remove special chars except spaces and hyphens
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-") // Replace multiple hyphens with single
    .replace(/^-|-$/g, ""); // Remove leading/trailing hyphens
}

/**
 * Reserved words in JavaScript/TypeScript that cannot be used as identifiers
 */
const RESERVED_WORDS = new Set([
  "break",
  "case",
  "catch",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "finally",
  "for",
  "function",
  "if",
  "in",
  "instanceof",
  "new",
  "return",
  "switch",
  "this",
  "throw",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "class",
  "const",
  "enum",
  "export",
  "extends",
  "import",
  "super",
  "implements",
  "interface",
  "let",
  "package",
  "private",
  "protected",
  "public",
  "static",
  "yield",
]);

/**
 * Convert a string to camelCase for export names
 * Handles reserved words and identifiers starting with numbers
 * Strips " - undefined" suffix which indicates missing version data
 */
function toCamelCase(str: string): string {
  // Replace backtick with apostrophe, then remove " - undefined" suffix before converting
  const withApostrophe = normalizeNameForConversion(str);
  const cleanStr = withApostrophe.endsWith(" - undefined")
    ? withApostrophe.slice(0, -11)
    : withApostrophe;

  let result = cleanStr
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "") // Remove special chars except spaces
    .split(/\s+/)
    .map((word, index) => (index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join("");

  // If starts with a number, prefix with underscore
  if (/^\d/.test(result)) {
    result = `_${result}`;
  }

  // If it's a reserved word, prefix with underscore
  if (RESERVED_WORDS.has(result)) {
    result = `${result}Card`;
  }

  return result;
}

/**
 * Generate file name for a card
 * Format: {cardNumber}-{kebab-case-name}.ts
 */
export function generateCardFileName(cardNumber: number | string, fullName: string): string {
  const paddedNumber = cardNumber.toString().padStart(3, "0");
  const kebabName = toKebabCase(fullName);
  return `${paddedNumber}-${kebabName}.ts`;
}

/**
 * Generate export name for a card
 * Format: camelCaseName
 */
export function generateExportName(fullName: string): string {
  return toCamelCase(fullName);
}

/**
 * Extract set number from set ID and convert to padded folder name
 * e.g., "set1" -> "001", "set10" -> "010"
 */
export function getSetFolderName(setId: string): string {
  const match = setId.match(/\d+/);
  const num = match ? Number.parseInt(match[0], 10) : 0;
  return num.toString().padStart(3, "0");
}

/**
 * Get plural folder name for card type
 */
function getCardTypeFolderName(cardType: CardType): string {
  const folderNames: Record<CardType, string> = {
    character: "characters",
    action: "actions",
    item: "items",
    location: "locations",
  };
  return folderNames[cardType];
}

/**
 * Calculate relative path depth for imports
 */
function getRelativeTypesImport(depth: number): string {
  const ups = "../".repeat(depth);
  return `${ups}types`;
}

/**
 * Get the type-specific interface name for a card type
 */
function getCanonicalTypeName(cardType: CardType): string {
  const typeNames: Record<CardType, string> = {
    character: "CharacterCard",
    action: "ActionCard",
    item: "ItemCard",
    location: "LocationCard",
  };
  return typeNames[cardType];
}

const RAW_ABILITIES_PLACEHOLDER = "__RAW_ABILITIES_PLACEHOLDER__";

interface ExistingAbilitySource {
  abilities?: unknown[];
  source?: string;
  deckRulesSource?: string;
  imports: string[];
  typeImports: string[];
  prelude?: string;
}

/** Preserve authored expressions, including helper calls and comments, without
 * executing card source during an import or counting brackets in text. */
function extractAbilitiesFromExistingFile(
  content: string,
  generatedTypeName: string,
): ExistingAbilitySource | undefined {
  if (!content.includes("abilities:") && !content.includes("deckConstructionRules:"))
    return undefined;
  const file = ts.createSourceFile("card.ts", content, ts.ScriptTarget.Latest);
  const imports: string[] = [];
  const typeImports = new Set<string>();
  let lastImportEnd = 0;
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement)) {
      lastImportEnd = statement.end;
      const module = statement.moduleSpecifier;
      if (!ts.isStringLiteral(module) || module.text.endsWith(".i18n")) continue;
      if (module.text === "@tcg/lorcana-types" && statement.importClause?.isTypeOnly) {
        const bindings = statement.importClause.namedBindings;
        if (bindings && ts.isNamedImports(bindings)) {
          for (const specifier of bindings.elements) {
            if (specifier.name.text !== generatedTypeName) typeImports.add(specifier.getText(file));
          }
        }
      } else {
        imports.push(statement.getText(file));
      }
      continue;
    }
    if (
      !ts.isVariableStatement(statement) ||
      !statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    )
      continue;
    for (const declaration of statement.declarationList.declarations) {
      const object = declaration.initializer;
      if (!object || !ts.isObjectLiteralExpression(object)) continue;
      let source: string | undefined;
      let deckRulesSource: string | undefined;
      for (const property of object.properties) {
        if (!ts.isPropertyAssignment(property)) continue;
        const expression = property.initializer;
        if (ts.isArrayLiteralExpression(expression) && expression.elements.length === 0) continue;
        if (property.name.getText(file) === "abilities") source = expression.getText(file);
        if (property.name.getText(file) === "deckConstructionRules")
          deckRulesSource = expression.getText(file);
      }
      if (source || deckRulesSource) {
        return {
          source,
          deckRulesSource,
          imports,
          typeImports: [...typeImports].sort(),
          prelude: content.slice(lastImportEnd, statement.getStart(file)).trim() || undefined,
        };
      }
    }
  }
  return undefined;
}

/**
 * Property order for generated card objects.
 * id first, canonicalId second, reprints third, then rest; i18n last.
 * Exported for tests that assert output order.
 */
export const CARD_PROPERTY_ORDER = [
  "id",
  "canonicalId",
  "slug",
  "printings",
  "reprints",
  "cardType",
  "name",
  "version",
  "inkType",
  "franchise",
  "set",
  "cardNumber",
  "rarity",
  "specialRarity",
  "cardCopyLimit",
  "cost",
  "strength",
  "willpower",
  "moveCost",
  "lore",
  "inkable",
  "vanilla",
  "missingImplementation",
  "missingTests",
  "externalIds",
  "text",
  "classifications",
  "actionSubtype",
  "abilities",
  "i18n",
] as const;

function deriveCardCopyLimit(rulesText?: string): number | "no-limit" | undefined {
  if (!rulesText) {
    return undefined;
  }

  if (/you may have any number of cards named\b/i.test(rulesText)) {
    return "no-limit";
  }

  const upToMatch = rulesText.match(/you may have up to (\d+) copies of\b/i);
  if (upToMatch) {
    return Number.parseInt(upToMatch[1], 10);
  }

  const onlyMatch = rulesText.match(/you may only have (\d+) cop(?:y|ies) of\b/i);
  if (onlyMatch) {
    return Number.parseInt(onlyMatch[1], 10);
  }

  return undefined;
}

function deriveArtId(printing: CardPrinting, canonicalId: string): string {
  return printing.specialRarity ? `${canonicalId}-${printing.specialRarity}` : printing.id;
}

/**
 * Convert canonical card to LorcanaCard format with deterministic property order.
 * Order: id, canonicalId, reprints, then rest; i18n last.
 * Uses setFolderName (e.g. "001") for the set field so cards under 001/ get set "001" not raw id like "gateway1".
 * Exported for tests that assert property order.
 */
export function convertToLorcanaCard(
  card: CanonicalCard,
  firstPrinting?: CardPrinting,
  setFolderName?: string,
  existingAbilities?: unknown[],
  reprintIds?: string[],
  useExternalI18n?: boolean,
  exportName?: string,
): Record<string, unknown> {
  const set = setFolderName ?? firstPrinting?.set;
  const cardNumber = firstPrinting?.cardNumber;

  // IMPORTANT: card.id MUST remain a 3-character short id (e.g. "wrC"). Do NOT change to printing-id
  // format (e.g. "set1-104"). The 3-char id format is required by the runtime and must not change.
  // canonicalId (ci_xxx) groups printings of the same card.
  const CANONICAL_ID_PREFIX = "ci_";
  const compliantCanonicalId = card.canonicalId?.startsWith(CANONICAL_ID_PREFIX)
    ? card.canonicalId
    : firstPrinting?.gameCardId
      ? `${CANONICAL_ID_PREFIX}${firstPrinting.gameCardId}`
      : card.canonicalId;

  if (!compliantCanonicalId) {
    throw new Error(
      `Card ${card.id} (${getDisplayName(card)}) is missing canonicalId. Generation requires canonicalId on every card.`,
    );
  }

  const values: Record<string, unknown> = {};
  values.id = card.id;
  values.canonicalId = compliantCanonicalId;
  values.slug = `lorcana-${compliantCanonicalId}`;
  if (firstPrinting) {
    values.printings = [
      {
        id: firstPrinting.id,
        artId: deriveArtId(firstPrinting, compliantCanonicalId),
        setCode: firstPrinting.set,
        collectorNumber: firstPrinting.collectorNumber ?? String(firstPrinting.cardNumber),
        rarity: firstPrinting.specialRarity ?? firstPrinting.rarity,
        imageUrl: "",
      },
    ];
  }
  if (reprintIds !== undefined && reprintIds.length > 0) {
    values.reprints = reprintIds;
  }
  values.cardType = card.cardType;
  values.name = card.name;
  if (card.version && card.version !== "undefined") {
    values.version = card.version;
  }
  values.inkType = card.inkType;
  if (card.franchise) values.franchise = card.franchise;
  if (set) values.set = set;
  if (cardNumber !== undefined) values.cardNumber = cardNumber;
  if (firstPrinting) {
    values.rarity = firstPrinting.rarity;
    if (firstPrinting.specialRarity) values.specialRarity = firstPrinting.specialRarity;
  }
  const cardCopyLimit = deriveCardCopyLimit(card.rulesText);
  if (cardCopyLimit !== undefined) values.cardCopyLimit = cardCopyLimit;
  values.cost = card.cost;
  if ("strength" in card) values.strength = card.strength;
  if ("willpower" in card) values.willpower = card.willpower;
  if ("moveCost" in card) values.moveCost = card.moveCost;
  if ("lore" in card) values.lore = card.lore;
  values.inkable = card.inkable;
  if (card.vanilla) values.vanilla = true;
  // CR 1.10.1.3. A stand-alone deck limit is implemented by the deck validator.
  // Cards with another ability still require an authored gameplay implementation.
  const onlyDeckLimit =
    cardCopyLimit !== undefined &&
    /^(?:[A-Z ?!']+ )?You may have up to \d+ copies of [^\n]+ in your deck\.$/.test(
      card.rulesText ?? "",
    );
  if (!onlyDeckLimit && card.missingImplementation && existingAbilities === undefined) {
    values.missingImplementation = true;
  }
  if (!onlyDeckLimit && card.missingTests && existingAbilities === undefined) {
    values.missingTests = true;
  }
  if (card.externalIds) values.externalIds = card.externalIds;
  if (card.rulesText) values.text = splitCardText(card.rulesText);
  if ("classifications" in card && card.classifications?.length) {
    values.classifications = card.classifications;
  }
  if ("actionSubtype" in card && card.actionSubtype) {
    values.actionSubtype = card.actionSubtype;
  }
  if (existingAbilities !== undefined) {
    values.abilities = existingAbilities;
  } else if (card.rulesText && !card.vanilla && !onlyDeckLimit) {
    values.missingImplementation = true;
    values.missingTests = true;
  }

  // i18n: use external reference or inline object
  if (useExternalI18n && exportName) {
    values.i18n = `${exportName}I18n`;
  } else {
    values.i18n = card.i18n;
  }

  const result: Record<string, unknown> = {};
  for (const key of CARD_PROPERTY_ORDER) {
    if (key in values && values[key] !== undefined) {
      result[key] = values[key];
    }
  }
  return result;
}

/**
 * Generate content for an i18n file (colocated with card).
 */
export function generateI18nFileContent(
  exportName: string,
  i18n: Record<Languages, I18nProperties>,
): string {
  const i18nJson = JSON.stringify(i18n, null, 2)
    .replace(/"([^"]+)":/g, "$1:")
    .replace(/"/g, '"');

  return `import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const ${exportName}I18n: Record<Languages, I18nProperties> = ${i18nJson};
`;
}

function isLocale(value: unknown): value is I18nProperties {
  if (!value || typeof value !== "object" || !("name" in value) || typeof value.name !== "string")
    return false;
  if ("version" in value && typeof value.version !== "string") return false;
  if (
    "optionTexts" in value &&
    (!Array.isArray(value.optionTexts) ||
      !value.optionTexts.every((label) => typeof label === "string"))
  )
    return false;
  return (
    !("text" in value) ||
    typeof value.text === "string" ||
    (Array.isArray(value.text) &&
      value.text.every(
        (line) =>
          line &&
          typeof line === "object" &&
          typeof line.title === "string" &&
          (!("description" in line) || typeof line.description === "string"),
      ))
  );
}

export function extractI18nRecordFromExistingFile(
  content: string | undefined,
): Record<Languages, I18nProperties> | undefined {
  if (!content) return undefined;
  try {
    const { en, de, fr, it, es } = readTranslationModule(content).value;
    if (isLocale(en) && isLocale(de) && isLocale(fr) && isLocale(it) && isLocale(es)) {
      return { en, de, fr, it, es };
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function i18nEntriesEqual(a: I18nProperties | undefined, b: I18nProperties | undefined): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/**
 * Preserve an existing Spanish translation across regeneration.
 *
 * Spanish is not a pipeline locale (generate-localization.ts only emits de/fr/it);
 * translations are written directly into .i18n.ts files by
 * translate-spanish-card-i18n.ts, so the committed file is their only durable
 * source. Without this, every full regeneration resets `es` to the English
 * placeholder. The old translation is carried over only when it was a real
 * translation (not a placeholder) and the English source text is unchanged,
 * so upstream text edits still fall back to placeholder and get retranslated.
 */
export function preserveExistingSpanish(
  i18n: Record<Languages, I18nProperties>,
  existingContent?: string,
): Record<Languages, I18nProperties> {
  const existing = extractI18nRecordFromExistingFile(existingContent);
  if (existingContent !== undefined && !existing) {
    throw new Error("Cannot safely preserve an unreadable card translation");
  }
  if (!existing) return i18n;
  const existingEs = existing.es;
  // New es entry is the untranslated placeholder when it mirrors en exactly
  // (embed-card-i18n) or is absent/null (canonical-cards.json before embed).
  const esIsPlaceholder = i18n.es == null || i18nEntriesEqual(i18n.es, i18n.en);
  if (!esIsPlaceholder) return i18n;
  // Old entry was itself a placeholder (or en drifted) → let it regenerate.
  if (i18nEntriesEqual(existingEs, existing?.en)) return i18n;
  // A corrected boundary between a title and its body does not change
  // the English words. Compare all other fields (including options) as-is.
  const source = ({ text, ...fields }: I18nProperties) => ({
    ...fields,
    text: text === undefined ? undefined : cardTextToPlainString(text),
  });
  if (!i18nEntriesEqual(source(i18n.en), source(existing.en))) return i18n;
  return { ...i18n, es: existingEs };
}

/**
 * Generate content for an individual card file.
 * When existingAbilities is provided (e.g. from existing file), it is preserved and not overwritten.
 */
export function generateCardFileContent(
  card: CanonicalCard,
  exportName: string,
  depth: number,
  i18nImportFileName?: string,
  firstPrinting?: CardPrinting,
  setFolderName?: string,
  existingAbilitySource?: ExistingAbilitySource,
  reprintIds?: string[],
): string {
  const typeName = getCanonicalTypeName(card.cardType);
  const existingAbilities =
    existingAbilitySource?.abilities ??
    (existingAbilitySource?.source ? [RAW_ABILITIES_PLACEHOLDER] : undefined);
  const lorcanaCard = convertToLorcanaCard(
    card,
    firstPrinting,
    setFolderName,
    existingAbilities,
    reprintIds,
    true,
    exportName,
  );

  // Serialize the card object to TypeScript
  // Note: i18n will be serialized as a string reference (e.g., "rhinoPowerHamsterI18n")
  // We need to handle this specially to avoid quoting it as a string
  let cardJson = JSON.stringify(lorcanaCard, null, 2)
    .replace(/"([^"]+)":/g, "$1:")
    .replace(/"/g, '"');

  // Replace the quoted i18n reference with unquoted identifier
  cardJson = cardJson.replace(`i18n: "${exportName}I18n"`, `i18n: ${exportName}I18n`);
  if (existingAbilitySource?.source) {
    cardJson = cardJson.replace(
      `abilities: [\n    "${RAW_ABILITIES_PLACEHOLDER}"\n  ]`,
      () => `abilities: ${existingAbilitySource.source}`,
    );
  }

  if (existingAbilitySource?.deckRulesSource) {
    const anchor = existingAbilitySource.source ? "abilities:" : "i18n:";
    cardJson = cardJson.replace(
      "\n  " + anchor,
      () =>
        "\n  deckConstructionRules: " + existingAbilitySource.deckRulesSource + ",\n  " + anchor,
    );
  }

  const i18nModuleName = i18nImportFileName ?? exportName;
  const abilityImports =
    existingAbilitySource && existingAbilitySource.imports.length > 0
      ? `\n${existingAbilitySource.imports.join("\n")}`
      : "";
  const abilityTypeImports =
    existingAbilitySource && existingAbilitySource.typeImports.length > 0
      ? `\nimport type { ${existingAbilitySource.typeImports.join(", ")} } from "@tcg/lorcana-types";`
      : "";
  const abilityPrelude =
    existingAbilitySource && existingAbilitySource.prelude
      ? `\n\n${existingAbilitySource.prelude}`
      : "";

  return `import type { ${typeName} } from "@tcg/lorcana-types";
import { ${exportName}I18n } from "./${i18nModuleName}.i18n";
${abilityTypeImports}
${abilityImports}
${abilityPrelude}

export const ${exportName}: ${typeName} = ${cardJson};
`;
}

/**
 * Generate content for a card type index file (e.g., characters/index.ts)
 */
export function generateCardTypeIndexContent(
  cards: Array<{ fileName: string; exportName: string }>,
): string {
  if (cards.length === 0) {
    return "// No cards in this category\n";
  }

  const exportNameCounts = cards.reduce<Record<string, number>>((counts, { exportName }) => {
    counts[exportName] = (counts[exportName] ?? 0) + 1;
    return counts;
  }, {});

  const exports = cards
    .map(({ fileName, exportName }) => {
      const moduleName = fileName.replace(".ts", "");
      if (exportNameCounts[exportName] === 1) {
        return `export { ${exportName} } from "./${moduleName}";`;
      }

      const aliasSuffix = moduleName
        .split("-")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join("");
      return `export { ${exportName} as ${exportName}${aliasSuffix} } from "./${moduleName}";`;
    })
    .join("\n");

  return `${exports}\n`;
}

/**
 * Generate content for a set index file (e.g., 001/index.ts)
 */
export function generateSetIndexContent(setFolderName: string, cardTypes: CardType[]): string {
  const imports = cardTypes
    .map((type) => {
      const folder = getCardTypeFolderName(type);
      return `import * as ${folder} from "./${folder}";`;
    })
    .join("\n");

  const typeUnion = cardTypes
    .map((type) => {
      const typeName = getCanonicalTypeName(type);
      return typeName;
    })
    .join(" | ");

  const spreadValues = cardTypes
    .map((type) => `  ...Object.values(${getCardTypeFolderName(type)}),`)
    .join("\n");

  const reExports = cardTypes
    .map((type) => `export * from "./${getCardTypeFolderName(type)}";`)
    .join("\n");

  const importedTypes = typeUnion.split(" | ").join(", ");
  return `import type { ${importedTypes} } from "@tcg/lorcana-types";
${imports}

export const all${setFolderName}Cards: (${typeUnion})[] = [
${spreadValues}
];

export const all${setFolderName}CardsById: Record<string, ${typeUnion}> = {};
for (const card of all${setFolderName}Cards) {
  all${setFolderName}CardsById[card.id] = card;
}

${reExports}
`;
}

/**
 * Generate content for main catalog-data.ts aggregator
 */
export function generateMainCardsContent(setFolderNames: string[]): string {
  const imports = setFolderNames
    .map((name) => `import { all${name}Cards, all${name}CardsById } from "./${name}";`)
    .join("\n");

  const cardsSpreads = setFolderNames.map((name) => `  ...all${name}Cards,`).join("\n");

  const byIdSpreads = setFolderNames.map((name) => `  ...all${name}CardsById,`).join("\n");

  return `import type { CharacterCard, ActionCard, ItemCard, LocationCard } from "@tcg/lorcana-types";
${imports}

export const allCards: (CharacterCard | ActionCard | ItemCard | LocationCard)[] = [
${cardsSpreads}
];

export const allCardsById: Record<string, CharacterCard | ActionCard | ItemCard | LocationCard> = {
${byIdSpreads}
};
`;
}

/**
 * Generate content for index.ts entry point
 */
export function generateEntryPointContent(): string {
  return `import { createRecordCardCatalog, type CardCatalog } from "@tcg/shared";
import type { CharacterCard, ActionCard, ItemCard, LocationCard } from "@tcg/lorcana-types";

let allCardsCache: (CharacterCard | ActionCard | ItemCard | LocationCard)[] | null = null;
let allCardsByIdCache: Record<string, CharacterCard | ActionCard | ItemCard | LocationCard> | null = null;
let cardCatalogCache: CardCatalog<CharacterCard | ActionCard | ItemCard | LocationCard> | null = null;

export async function getAllCards(): Promise<(CharacterCard | ActionCard | ItemCard | LocationCard)[]> {
  if (allCardsCache) return allCardsCache;
  const { allCards } = await import("./catalog-data");
  allCardsCache = allCards;
  return allCardsCache;
}

export async function getAllCardsById(): Promise<Record<string, CharacterCard | ActionCard | ItemCard | LocationCard>> {
  if (allCardsByIdCache) return allCardsByIdCache;
  const { allCardsById } = await import("./catalog-data");
  allCardsByIdCache = allCardsById;
  return allCardsByIdCache;
}

export async function getLorcanaCardCatalog(): Promise<
  CardCatalog<CharacterCard | ActionCard | ItemCard | LocationCard>
> {
  if (cardCatalogCache) return cardCatalogCache;
  cardCatalogCache = createRecordCardCatalog("lorcana:cards", await getAllCardsById());
  return cardCatalogCache;
}

// Export all types
export type {
  AbilityDefinition,
  CanonicalActionCard,
  CanonicalCard,
  CanonicalCardMetadata,
  CanonicalCharacterCard,
  CanonicalItemCard,
  CanonicalLocationCard,
  CardType,
  ExternalIds,
  InkType,
} from "./types";

// Export type guards
export {
  isCanonicalAction,
  isCanonicalCharacter,
  isCanonicalItem,
  isCanonicalLocation,
} from "./types";
`;
}

/**
 * Generate content for types.ts
 */
export function generateTypesContent(): string {
  return `/**
 * Canonical Card Types - Discriminated Union
 *
 * Type-safe card definitions for generated Lorcana cards.
 * Uses discriminated unions to provide type-safe access to card-type-specific properties.
 */

export type CardType = "character" | "action" | "item" | "location";

export type InkType =
  | "amber"
  | "amethyst"
  | "emerald"
  | "ruby"
  | "sapphire"
  | "steel";

export type Languages = "en" | "de" | "fr" | "it" | "es";

export interface AbilityDefinition {
  id?: string;
  name?: string | null;
  text?: string;
  type: "triggered" | "activated" | "static" | "keyword" | "action";
  keyword?: string;
  value?: number;
  cost?: unknown;
  shiftTarget?: string;
}

export interface ExternalIds {
  tcgPlayer?: number;
  lorcast?: string;
}

export interface I18nProperties {
  name: string;
  version?: string;
  text?: string | { title: string; description?: string }[];
}

/**
 * Base properties for all canonical cards
 */
export interface CanonicalCardMetadata {
  id: string;
  name: string;
  version: string;
  i18n: Record<Languages, I18nProperties>;
  inkType: InkType | [InkType, InkType];
  cost: number;
  inkable: boolean;
  rulesText?: string;
  abilities?: AbilityDefinition[];
  vanilla: boolean;
  franchise?: string;
  externalIds?: ExternalIds;
}

/**
 * Character Card - has strength, willpower, lore, and classifications
 */
export interface CanonicalCharacterCard extends CanonicalCardMetadata {
  cardType: "character";
  strength: number;
  willpower: number;
  lore: number;
  classifications?: string[];
}

/**
 * Action Card - has optional actionSubtype for Songs
 */
export interface CanonicalActionCard extends CanonicalCardMetadata {
  cardType: "action";
  actionSubtype?: "song" | null;
}

/**
 * Item Card - permanent cards with ongoing effects
 */
export interface CanonicalItemCard extends CanonicalCardMetadata {
  cardType: "item";
}

/**
 * Location Card - has moveCost and lore
 */
export interface CanonicalLocationCard extends CanonicalCardMetadata {
  cardType: "location";
  willpower: number;
  moveCost: number;
  lore: number;
}

/**
 * Canonical Card - discriminated union of all card types
 */
export type CanonicalCard =
  | CanonicalCharacterCard
  | CanonicalActionCard
  | CanonicalItemCard
  | CanonicalLocationCard;

/**
 * Type guard for character cards
 */
export function isCanonicalCharacter(card: CanonicalCard): card is CanonicalCharacterCard {
  return card.cardType === "character";
}

/**
 * Type guard for action cards
 */
export function isCanonicalAction(card: CanonicalCard): card is CanonicalActionCard {
  return card.cardType === "action";
}

/**
 * Type guard for item cards
 */
export function isCanonicalItem(card: CanonicalCard): card is CanonicalItemCard {
  return card.cardType === "item";
}

/**
 * Type guard for location cards
 */
export function isCanonicalLocation(card: CanonicalCard): card is CanonicalLocationCard {
  return card.cardType === "location";
}
`;
}

/** Card file name pattern: optional promo sheet prefix, 3-digit number, hyphen, kebab-name, .ts. */
const CARD_FILE_PATTERN = /^(?:[a-z]+\d+-)?\d{3}-.+\.ts$/;

/**
 * Remove orphan card files in a type directory.
 * Orphans are legacy files (e.g. old title "Devious Conspirator") that are no longer
 * in the canonical data (e.g. current card is "Underhanded Schemer") and would
 * never be imported, causing confusion.
 */
function removeOrphanCardFiles(typeDir: string, currentFileNames: Set<string>): void {
  if (!fs.existsSync(typeDir)) return;
  const entries = fs.readdirSync(typeDir, { withFileTypes: true });
  for (const ent of entries) {
    if (!ent.isFile() || !CARD_FILE_PATTERN.test(ent.name)) continue;
    if (ent.name.endsWith(".test.ts")) continue;
    if (ent.name.endsWith(".i18n.ts")) continue;
    if (currentFileNames.has(ent.name)) continue;
    const filePath = path.join(typeDir, ent.name);
    fs.unlinkSync(filePath);
    console.log(`  Removed orphan: ${path.relative(path.join(typeDir, "../.."), filePath)}`);
  }
}

/**
 * Remove orphan i18n files that no longer have corresponding card files.
 */
function removeOrphanI18nFiles(typeDir: string, currentCardBaseNames: Set<string>): void {
  if (!fs.existsSync(typeDir)) return;
  const entries = fs.readdirSync(typeDir, { withFileTypes: true });
  for (const ent of entries) {
    if (!ent.isFile() || !ent.name.endsWith(".i18n.ts")) continue;
    // Extract base name: "030-rhino-power-hamster.i18n.ts" -> "030-rhino-power-hamster"
    const baseName = ent.name.replace(".i18n.ts", "");
    if (currentCardBaseNames.has(baseName)) continue;
    const filePath = path.join(typeDir, ent.name);
    fs.unlinkSync(filePath);
    console.log(`  Removed orphan i18n: ${path.relative(path.join(typeDir, "../.."), filePath)}`);
  }
}

/**
 * Card info needed for file generation
 */
export interface CardFileInfo {
  card: CanonicalCard;
  /** Printing id (e.g. set1-104); used to look up printing. card.id is the 3-char short id. */
  printingId: string;
  cardNumber: number;
  setFolderName: string;
  cardType: CardType;
  fileName: string;
  exportName: string;
}

/**
 * Keyword to card model getter mapping
 * Some are methods (called with parentheses), some are properties
 */
const KEYWORD_METHOD_MAP: Record<string, { name: string; isMethod: boolean }> = {
  // Methods (call with parentheses)
  Bodyguard: { name: "hasBodyguard", isMethod: true },
  Singer: { name: "hasSinger", isMethod: true },
  Shift: { name: "hasShift", isMethod: true },
  Reckless: { name: "hasReckless", isMethod: true },
  Ward: { name: "hasWard", isMethod: true },
  Support: { name: "hasSupport", isMethod: true },
  // Properties (no parentheses)
  Vanish: { name: "hasVanish", isMethod: false },
  Evasive: { name: "hasEvasive", isMethod: false },
  Challenger: { name: "hasChallenger", isMethod: false },
  Resist: { name: "hasResist", isMethod: false },
  Rush: { name: "hasRush", isMethod: false },
};

/**
 * Extract keywords from a card's abilities
 * Returns an array of { keyword, value? } objects
 */
function extractKeywordsFromCard(card: CanonicalCard): Array<{ keyword: string; value?: number }> {
  const keywords: Array<{ keyword: string; value?: number }> = [];

  if (!card.parsedAbilities || card.parsedAbilities.length === 0) {
    return keywords;
  }

  for (const ability of card.parsedAbilities) {
    if (ability.type === "keyword" && ability.keyword) {
      keywords.push({
        keyword: ability.keyword,
        value: ability.value,
      });
    }
  }

  return keywords;
}

/**
 * Generate the test file name for a card
 * Format: {cardNumber}-{kebab-case-name}.test.ts
 */
export function generateTestFileName(
  cardNumber: number | string,
  fullName: string,
  promoSheetCode?: string,
): string {
  const paddedNumber = cardNumber.toString().padStart(3, "0");
  const kebabName = toKebabCase(fullName);
  const prefix = promoSheetCode ? `${promoSheetCode.toLowerCase()}-` : "";
  return `${prefix}${paddedNumber}-${kebabName}.test.ts`;
}

/**
 * Generate test file content for a card with keywords
 * Uses TestEngine to set up a real game board and validate against card model
 */
export function generateTestFileContent(
  card: CanonicalCard,
  exportName: string,
  cardFileName: string,
): string | null {
  // Don't generate tests for vanilla cards or cards explicitly missing tests
  if (card.vanilla || card.missingTests) {
    return null;
  }

  const keywords = extractKeywordsFromCard(card);

  // Don't generate tests if no keywords found
  if (keywords.length === 0) {
    return null;
  }

  // Build the import path (relative from test file to card file)
  const importPath = `./${cardFileName.replace(".ts", "")}`;

  // Generate test cases for each keyword
  const testCases: string[] = [];

  for (const { keyword, value } of keywords) {
    const methodInfo = KEYWORD_METHOD_MAP[keyword];

    if (!methodInfo) {
      // Skip keywords we don't have a mapping for
      continue;
    }

    const { name: methodName, isMethod } = methodInfo;
    const assertion = isMethod ? `cardUnderTest.${methodName}()` : `cardUnderTest.${methodName}`;

    if (value !== undefined) {
      testCases.push(`  it("should have ${keyword} ${value} ability", () => {
    const testEngine = new LorcanaTestEngine({
      play: [${exportName}],
    });

    const cardUnderTest = testEngine.getCardModel(${exportName});
    expect(${assertion}).toBe(true);
  });`);
    } else {
      testCases.push(`  it("should have ${keyword} ability", () => {
    const testEngine = new LorcanaTestEngine({
      play: [${exportName}],
    });

    const cardUnderTest = testEngine.getCardModel(${exportName});
    expect(${assertion}).toBe(true);
  });`);
    }
  }

  // If no valid test cases were generated, return null
  if (testCases.length === 0) {
    return null;
  }

  return `import { describe, expect, it } from "bun:test";
import { LorcanaTestEngine } from "@tcg/lorcana-engine/testing";
import { ${exportName} } from "${importPath}";

describe("${getDisplayName(card)}", () => {
${testCases.join("\n\n")}
});
`;
}

/**
 * Organize cards into file info grouped by set and card type.
 * One file per printing. Canonical cards record is keyed by printingId (e.g. set1-104);
 * card.id is always the 3-char short id (do not change).
 */
export function organizeCardsForFileGeneration(
  canonicalCards: Record<string, CanonicalCard>,
  setMapping: Map<string, string>, // setId -> setFolderName
  printings: Record<string, CardPrinting>,
): Map<string, Map<CardType, CardFileInfo[]>> {
  // Map: setFolderName -> cardType -> CardFileInfo[]
  const organized = new Map<string, Map<CardType, CardFileInfo[]>>();

  for (const [printingId, card] of Object.entries(canonicalCards)) {
    const printing = printings[printingId];
    if (!printing) continue;

    const setFolderName = setMapping.get(getSetFolderName(printing.set));
    const cardNumber = printing.cardNumber;
    if (!setFolderName) continue;

    // Unique file/export names for alternate arts (same set+number, different specialRarity)
    const suffix = printing.specialRarity ?? "";
    const displayName = getDisplayName(card);
    const baseCardFile = generateCardFileName(printing.collectorNumber ?? cardNumber, displayName);
    const promoPre = printing.promoSheetCode ? `${printing.promoSheetCode.toLowerCase()}-` : "";
    const fileName = suffix
      ? `${promoPre}${baseCardFile.replace(".ts", "")}-${suffix}.ts`
      : promoPre
        ? `${promoPre}${baseCardFile}`
        : baseCardFile;
    let exportBase = generateExportName(displayName);
    if (printing.promoSheetCode) {
      exportBase += printing.promoSheetCode.toUpperCase();
    }
    if (suffix) {
      exportBase += suffix.charAt(0).toUpperCase() + suffix.slice(1);
    }
    const exportName = exportBase;

    const cardInfo: CardFileInfo = {
      card,
      printingId,
      cardNumber,
      setFolderName,
      cardType: card.cardType,
      fileName,
      exportName,
    };

    // Initialize nested maps if needed
    if (!organized.has(setFolderName)) {
      organized.set(setFolderName, new Map());
    }
    const setMap = organized.get(setFolderName)!;

    if (!setMap.has(card.cardType)) {
      setMap.set(card.cardType, []);
    }
    setMap.get(card.cardType)!.push(cardInfo);
  }

  // Sort cards within each type by card number
  for (const setMap of organized.values()) {
    for (const cards of setMap.values()) {
      cards.sort((a, b) => a.cardNumber - b.cardNumber);
    }
  }

  return organized;
}

/**
 * Cache for created directories to avoid repeated filesystem checks
 */
const createdDirs = new Set<string>();

/**
 * Tracks paths whose existing on-disk content was replaced with different
 * content during this generator run. Pre-existing files written with
 * identical content are not recorded. A Set is used so that if the same
 * file is written more than once in a run, it's only counted/reported
 * once. Reset between runs by callers via `resetOverwrittenFiles()`.
 */
const overwrittenFiles = new Set<string>();

/**
 * Reset overwrite tracking. MUST be called once at the start of each
 * generator run to clear state from any previous run in the same
 * process. The tracker is module-level; without a reset, subsequent
 * runs would inherit stale entries.
 */
export function resetOverwrittenFiles(): void {
  overwrittenFiles.clear();
}

/**
 * Read the list of files whose existing content was replaced this run.
 * Each path appears at most once, regardless of how many times the
 * generator wrote to it.
 */
export function getOverwrittenFiles(): readonly string[] {
  return Array.from(overwrittenFiles);
}

/**
 * Write a file, creating directories as needed
 * Uses caching to reduce filesystem operations.
 * Records the path in `overwrittenFiles` when an existing file's content
 * is replaced with different content (so callers can warn/log about
 * destructive overwrites — e.g. hand-edited card source files).
 */
function writeFile(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  if (!createdDirs.has(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    createdDirs.add(dir);
  }
  if (fs.existsSync(filePath)) {
    const existing = fs.readFileSync(filePath, "utf-8");
    if (existing !== content && !overwrittenFiles.has(filePath)) {
      overwrittenFiles.add(filePath);
      console.log(`  ✏️  Overwriting existing file: ${path.relative(process.cwd(), filePath)}`);
    }
  }
  fs.writeFileSync(filePath, content, "utf-8");
}

/** Special-rarity suffixes on printing IDs (e.g. set1-098-enchanted). Base printings have none. */
const SPECIAL_RARITY_SUFFIX = /-(enchanted|epic|iconic|promo|challenge)$/i;

function isBasePrintingId(printingId: string): boolean {
  return !SPECIAL_RARITY_SUFFIX.test(printingId);
}

/**
 * Build a map from canonicalId to base printing IDs for that card (reprints).
 * Canonical cards record is keyed by printingId. Only base printings are included
 * (no -enchanted, -epic, -iconic, -promo, -challenge suffix).
 */
export function buildPrintingIdsByCanonicalId(
  canonicalCards: Record<string, CanonicalCard>,
): Map<string, string[]> {
  const setNum = (printingId: string): number => {
    const m = printingId.match(/set(\d+)/i);
    return m ? Number.parseInt(m[1], 10) : 0;
  };
  const cardNum = (printingId: string): number => {
    const m = printingId.match(/-(\d+)[a-z]?(?:-|$)/i);
    return m ? Number.parseInt(m[1], 10) : 0;
  };
  const byCanonicalId = new Map<string, string[]>();
  for (const [printingId, card] of Object.entries(canonicalCards)) {
    if (!isBasePrintingId(printingId)) continue;
    const list = byCanonicalId.get(card.canonicalId) ?? [];
    list.push(printingId);
    byCanonicalId.set(card.canonicalId, list);
  }
  for (const list of byCanonicalId.values()) {
    list.sort((a, b) => setNum(a) - setNum(b) || cardNum(a) - cardNum(b));
  }
  return byCanonicalId;
}

/**
 * Generate all card files and index files
 */
export function generateCardFiles(
  outputDir: string,
  canonicalCards: Record<string, CanonicalCard>,
  sets: Record<string, SetDefinition>,
  printings: Record<string, CardPrinting>,
): void {
  // Reset directory cache for fresh run
  createdDirs.clear();

  // Create set number to folder name mapping
  const setMapping = new Map<string, string>();
  for (const set of Object.values(sets)) {
    const setFolderName = getSetFolderName(set.id);
    setMapping.set(setFolderName, setFolderName);
  }

  const printingIdsByCanonicalId = buildPrintingIdsByCanonicalId(canonicalCards);

  // Organize cards for file generation (one file per printing; card.id is 3-char, key is printingId)
  const organized = organizeCardsForFileGeneration(canonicalCards, setMapping, printings);
  const translations = new Map<string, I18nProperties>();
  const existingAbilitySourcesByCanonicalId = new Map<
    string,
    { source: ExistingAbilitySource; exportName: string; filePath: string }
  >();

  for (const [setFolderName, cardTypeMap] of organized) {
    for (const cardType of CARD_TYPES) {
      const cards = cardTypeMap.get(cardType) || [];
      const typeDir = path.join(outputDir, setFolderName, getCardTypeFolderName(cardType));

      for (const cardInfo of cards) {
        const filePath = path.join(typeDir, cardInfo.fileName);
        if (!fs.existsSync(filePath)) {
          continue;
        }

        const existingContent = fs.readFileSync(filePath, "utf-8");
        const localePath = filePath.replace(/\.ts$/, ".i18n.ts");
        if (fs.existsSync(localePath)) {
          const translation = extractI18nRecordFromExistingFile(
            fs.readFileSync(localePath, "utf8"),
          );
          if (!translation) throw new Error("Cannot read card translations in " + localePath);
          if (!i18nEntriesEqual(translation.es, translation.en)) {
            translations.set(
              JSON.stringify([cardInfo.card.canonicalId, translation.en]),
              translation.es,
            );
          }
        }
        const extractedAbilities = extractAbilitiesFromExistingFile(
          existingContent,
          getCanonicalTypeName(cardInfo.card.cardType),
        );
        if (
          extractedAbilities &&
          (extractedAbilities.abilities?.length ||
            extractedAbilities.source ||
            extractedAbilities.deckRulesSource) &&
          !existingAbilitySourcesByCanonicalId.has(cardInfo.card.canonicalId)
        ) {
          existingAbilitySourcesByCanonicalId.set(cardInfo.card.canonicalId, {
            source: extractedAbilities,
            exportName: cardInfo.exportName,
            filePath,
          });
        }
      }
    }
  }

  // Track all set folder names for main aggregator
  const setFolderNames: string[] = [];
  let totalTestFilesGenerated = 0;
  let totalI18nFilesGenerated = 0;

  // Generate files for each set
  for (const [setFolderName, cardTypeMap] of organized) {
    setFolderNames.push(setFolderName);
    const setDir = path.join(outputDir, setFolderName);
    const cardTypesWithCards: CardType[] = [];

    // Generate files for each card type
    for (const cardType of CARD_TYPES) {
      const cards = cardTypeMap.get(cardType) || [];
      if (cards.length === 0) continue;

      cardTypesWithCards.push(cardType);
      const typeFolder = getCardTypeFolderName(cardType);
      const typeDir = path.join(setDir, typeFolder);

      // Track current card base names for orphan cleanup
      const currentCardBaseNames = new Set<string>();

      // Generate individual card files, i18n files, and test files
      let testFilesGenerated = 0;
      for (const cardInfo of cards) {
        const filePath = path.join(typeDir, cardInfo.fileName);
        const i18nFilePath = filePath.replace(".ts", ".i18n.ts");
        const printing = printings[cardInfo.printingId];
        const reprintIds = printingIdsByCanonicalId.get(cardInfo.card.canonicalId);
        let existingAbilities: ExistingAbilitySource | undefined;
        if (fs.existsSync(filePath)) {
          const existingContent = fs.readFileSync(filePath, "utf-8");
          existingAbilities = extractAbilitiesFromExistingFile(
            existingContent,
            getCanonicalTypeName(cardInfo.card.cardType),
          );
        }
        const sharedAbilitySource = existingAbilitySourcesByCanonicalId.get(
          cardInfo.card.canonicalId,
        );
        existingAbilities ??= sharedAbilitySource?.source;

        // Generate i18n file (preserving an existing Spanish translation;
        // see preserveExistingSpanish)
        const existingI18nContent = fs.existsSync(i18nFilePath)
          ? fs.readFileSync(i18nFilePath, "utf-8")
          : undefined;
        const i18nWithSpanish = preserveExistingSpanish(cardInfo.card.i18n, existingI18nContent);
        // Reprints can reuse a translation only when their English text is identical.
        const sharedSpanish = translations.get(
          JSON.stringify([cardInfo.card.canonicalId, i18nWithSpanish.en]),
        );
        const localized =
          sharedSpanish && i18nEntriesEqual(i18nWithSpanish.es, i18nWithSpanish.en)
            ? { ...i18nWithSpanish, es: sharedSpanish }
            : i18nWithSpanish;
        const i18nContent = generateI18nFileContent(cardInfo.exportName, localized);
        writeFile(i18nFilePath, i18nContent);
        totalI18nFilesGenerated++;

        // Track base name for orphan cleanup
        currentCardBaseNames.add(cardInfo.fileName.replace(".ts", ""));

        // Generate card file
        const content = generateCardFileContent(
          cardInfo.card,
          cardInfo.exportName,
          2, // Depth: set/type/card.ts -> types.ts is 2 levels up
          cardInfo.fileName.replace(".ts", ""),
          printing,
          cardInfo.setFolderName,
          existingAbilities,
          reprintIds,
        );
        writeFile(filePath, content);

        // Generate test file for non-vanilla cards with keywords
        const testContent = generateTestFileContent(
          cardInfo.card,
          cardInfo.exportName,
          cardInfo.fileName,
        );
        if (testContent) {
          const testFileName = generateTestFileName(
            printing?.collectorNumber ?? cardInfo.cardNumber,
            getDisplayName(cardInfo.card),
            printings[cardInfo.printingId]?.promoSheetCode,
          );
          const testFilePath = path.join(typeDir, testFileName);
          writeFile(testFilePath, testContent);
          testFilesGenerated++;
          totalTestFilesGenerated++;
        }
      }

      // Remove orphan card files (legacy files with old names that are no longer in canonical data)
      const currentFileNames = new Set(cards.map((c) => c.fileName));
      removeOrphanCardFiles(typeDir, currentFileNames);

      // Remove orphan i18n files
      removeOrphanI18nFiles(typeDir, currentCardBaseNames);

      // Generate card type index file
      const indexContent = generateCardTypeIndexContent(
        cards.map((c) => ({ fileName: c.fileName, exportName: c.exportName })),
      );
      writeFile(path.join(typeDir, "index.ts"), indexContent);
    }

    // Generate set index file
    const setIndexContent = generateSetIndexContent(setFolderName, cardTypesWithCards);
    writeFile(path.join(setDir, "index.ts"), setIndexContent);
  }

  // Sort set folder names numerically
  setFolderNames.sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));

  // Generate main catalog-data.ts aggregator
  const mainCardsContent = generateMainCardsContent(setFolderNames);
  writeFile(path.join(outputDir, "catalog-data.ts"), mainCardsContent);

  // Generate entry point index.ts
  const entryPointContent = generateEntryPointContent();
  writeFile(path.join(outputDir, "index.ts"), entryPointContent);

  // Generate types.ts
  const typesContent = generateTypesContent();
  writeFile(path.join(outputDir, "types.ts"), typesContent);

  console.log(`  Generated ${Object.keys(canonicalCards).length} card files`);
  console.log(`  Generated ${totalI18nFilesGenerated} i18n files`);
  console.log(`  Generated ${totalTestFilesGenerated} test files`);
  console.log(`  Generated ${setFolderNames.length} set index files`);
  console.log("  Generated catalog-data.ts, index.ts, and types.ts");
}

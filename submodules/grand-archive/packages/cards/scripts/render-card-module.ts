import type {
  GrandArchiveUnparsedAbility,
  GrandArchiveCardDefinition,
  GrandArchiveDefinitionKind,
  GrandArchiveRelatedFaceDefinition,
  GrandArchiveRulesType,
  GrandArchiveSupertype,
} from "@tcg/grand-archive-types";
import { assertGrandArchiveSubtypeFilters } from "./subtype-filters.ts";
import { compileGrandArchiveAbilities } from "./compile-card-abilities.ts";

const RULES_COUNTER_NAMES = new Set([
  "aria",
  "buff",
  "bulwark",
  "damage",
  "debuff",
  "durability",
  "enlighten",
  "level",
  "omen",
  "preparation",
  "static",
  "wither",
]);

const SET_FAMILIES = [
  "ALC",
  "AMB",
  "CBL",
  "DOA",
  "DTR",
  "HVN",
  "MRC",
  "PRD",
  "PTM",
  "RDO",
] as const;

const TYPE_DIRECTORIES = {
  ACTION: "actions",
  ALLY: "allies",
  ATTACK: "attacks",
  CHAMPION: "champions",
  DOMAIN: "domains",
  "GREATER BOON": "boons",
  ITEM: "items",
  "LESSER BOON": "boons",
  MASTERY: "masteries",
  PHANTASIA: "phantasias",
  STATUS: "statuses",
  WEAPON: "weapons",
} as const satisfies Readonly<Record<GrandArchiveRulesType, string>>;

type CatalogFace = GrandArchiveCardDefinition | GrandArchiveRelatedFaceDefinition;

export interface GeneratedModule {
  readonly canonicalId: string;
  readonly exportName: string;
  readonly set: string;
  readonly relativePath: string;
  readonly declaration: string;
  readonly executable: number;
  readonly unparsed: readonly GrandArchiveUnparsedAbility[];
}

function definitionKind(card: GrandArchiveCardDefinition): GrandArchiveDefinitionKind {
  if (card.types.includes("TOKEN")) return "token-representation";
  if (card.types.includes("MASTERY")) return "mastery-representation";
  if (card.types.includes("STATUS")) return "status-representation";
  return "card";
}

export const cardImports =
  'import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";';

function exportName(slug: string): string {
  const parts = slug.split(/[^a-zA-Z0-9]+/u).filter(Boolean);
  const name = parts
    .map((part, index) =>
      index === 0
        ? part.toLowerCase()
        : `${part.charAt(0).toUpperCase()}${part.slice(1).toLowerCase()}`,
    )
    .join("");
  if (!/^[$A-Z_a-z][$\w]*$/u.test(name))
    throw new Error(`Card slug ${slug} does not produce a valid camelCase export name.`);
  return name;
}

function originSet(card: GrandArchiveCardDefinition): string {
  const printing = card.printings.reduce((earliest, candidate) =>
    candidate.set.releaseDate < earliest.set.releaseDate ? candidate : earliest,
  );
  return SET_FAMILIES.find((family) => printing.setCode.startsWith(family)) ?? printing.setCode;
}

function typeDirectory(card: GrandArchiveCardDefinition): string {
  const kind = definitionKind(card);
  if (kind === "token-representation") return "tokens";
  const primaryType = normalizedTypes(card, kind)[0];
  if (!primaryType) throw new Error(`${card.name} has no primary rules-facing type.`);
  return TYPE_DIRECTORIES[primaryType];
}

/**
 * The Index exposes the Radiant Origins Pantheon tag through its format limits:
 * tagged cards are unavailable in both Standard and Draft while remaining legal
 * in Pantheon. Dynamic one-format restrictions do not become printed rules data.
 */
function printedFormatRestriction(card: GrandArchiveCardDefinition): object | undefined {
  return card.legality?.STANDARD?.limit === 0 &&
    card.legality.DRAFT?.limit === 0 &&
    card.legality.PANTHEON !== null &&
    card.legality.PANTHEON?.limit !== 0
    ? { kind: "pantheon-only", source: "printed-border-tag" }
    : undefined;
}

function printedCost(cost: CatalogFace["cost"]): object {
  if (cost.type === "none") return { kind: "none" };
  if (cost.value === "X") return { kind: cost.type, amount: { kind: "variable", symbol: "X" } };
  const amount = Number(cost.value);
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error(`Unsupported printed cost ${cost.value}.`);
  return { kind: cost.type, amount };
}

function normalizedTypes(
  face: CatalogFace,
  kind: GrandArchiveDefinitionKind,
): readonly GrandArchiveRulesType[] {
  const types = face.types.filter(
    (type): type is GrandArchiveRulesType =>
      type !== "UNIQUE" && type !== "REGALIA" && type !== "TOKEN" && type !== "UNLOCKABLE",
  );
  if (types.length === 0) throw new Error(`${face.name} has no rules-facing type.`);
  if (kind === "mastery-representation" && types.some((type) => type !== "MASTERY"))
    throw new Error(`${face.name} mixes Mastery with an unsupported type.`);
  if (kind === "status-representation" && types.some((type) => type !== "STATUS"))
    throw new Error(`${face.name} mixes Status with an unsupported type.`);
  return types;
}

interface Compilation {
  executable: number;
  unparsed: GrandArchiveUnparsedAbility[];
}

function faceObject(
  report: Compilation,
  physicalCanonicalId: string,
  face: CatalogFace,
  side: "default" | "flip",
  kind: GrandArchiveDefinitionKind,
): object {
  if (face.classes.length === 0) throw new Error(`${face.name} has no class.`);
  if (kind !== "mastery-representation" && face.elements.length === 0)
    throw new Error(`${face.name} has no element.`);
  const supertypes = face.types.filter(
    (type): type is GrandArchiveSupertype =>
      type === "UNIQUE" || type === "REGALIA" || type === "UNLOCKABLE",
  );
  const stats = {
    ...(face.level === null ? {} : { level: face.level }),
    ...(face.power === null ? {} : { power: face.power }),
    ...(face.life === null ? {} : { life: face.life }),
    ...(face.durability === null ? {} : { durability: face.durability }),
  };
  const rulesText = face.effectRaw ?? "";
  const compilation = compileGrandArchiveAbilities({
    canonicalId: face.canonicalId,
    name: face.name,
    rulesText,
    types: face.types,
  });
  report.executable += compilation.executableParagraphs;
  for (const ability of compilation.abilities) {
    if (ability.kind === "unparsed") report.unparsed.push(ability);
  }
  const championNameSeparator = face.types.includes("CHAMPION") ? face.name.indexOf(",") : -1;
  return {
    id: `${physicalCanonicalId}:face:${side}`,
    catalogId: face.canonicalId,
    name: face.name,
    ...(championNameSeparator < 0
      ? {}
      : { lineageName: face.name.slice(0, championNameSeparator).trim() }),
    cost: printedCost(face.cost),
    typeLine: {
      supertypes,
      types: normalizedTypes(face, kind),
      classes: face.classes,
      subtypes: face.subtypes,
    },
    elements: face.elements,
    ...(face.speed === null ? {} : { speed: face.speed }),
    stats,
    rulesText,
    abilities: compilation.abilities,
  };
}

function cardObject(card: GrandArchiveCardDefinition, report: Compilation): object {
  const kind = definitionKind(card);
  if (card.relatedFaces.length > 1)
    throw new Error(`${card.name} has more than one opposite face in the Index catalog.`);
  const defaultFace = faceObject(report, card.canonicalId, card, "default", kind);
  const relatedFace = card.relatedFaces[0];
  const formatRestriction = printedFormatRestriction(card);
  return {
    canonicalId: card.canonicalId,
    slug: card.slug,
    definitionKind: kind,
    ...(formatRestriction ? { formatRestriction } : {}),
    layout: relatedFace
      ? {
          kind: "double-faced",
          defaultFace,
          flipFace: faceObject(report, card.canonicalId, relatedFace, "flip", kind),
        }
      : { kind: "single-faced", face: defaultFace },
  };
}

export function renderCardModule(
  card: GrandArchiveCardDefinition,
  knownSubtypes: ReadonlySet<string>,
): GeneratedModule {
  const kind = definitionKind(card);
  const name = exportName(card.slug);
  const set = originSet(card);
  const relativePath = `${set}/${typeDirectory(card)}/${card.slug}.ts`;
  const report: Compilation = { executable: 0, unparsed: [] };
  const object = cardObject(card, report);
  assertGrandArchiveSubtypeFilters(card.slug, object, knownSubtypes);
  const declaration = `export const ${name}: GrandArchiveCard<GrandArchiveAbilityDefinition, ${JSON.stringify(kind)}> = ${JSON.stringify(object, normalizeRulesCounter, 2)};`;
  return {
    canonicalId: card.canonicalId,
    exportName: name,
    set,
    relativePath,
    declaration,
    ...report,
  };
}

function normalizeRulesCounter(key: string, value: unknown): unknown {
  if (
    key === "counter" &&
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === 1 &&
    "named" in value &&
    typeof value.named === "string" &&
    RULES_COUNTER_NAMES.has(value.named)
  ) {
    return value.named;
  }
  return value;
}

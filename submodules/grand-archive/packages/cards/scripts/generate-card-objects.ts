import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { grandArchiveCatalog } from "../src/generated/grand-archive-catalog.ts";
import { renderCardModule, cardImports, type GeneratedModule } from "./render-card-module.ts";
import { grandArchiveSubtypeVocabulary } from "./subtype-filters.ts";
import { assertGrandArchiveAbilityOverrideKeys } from "./ability-overrides.ts";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const generatedCardsRoot = path.join(packageRoot, "src/cards");
const cardsIndexPath = path.join(packageRoot, "src/cards/index.ts");
const registryPath = path.join(packageRoot, "src/generated/grand-archive-card-registry.ts");
const CHUNK_SIZE = 100;

function renderSetIndex(set: string, modules: readonly GeneratedModule[]): string {
  return `${modules.map((module) => `export { ${module.exportName} } from "./${module.relativePath.slice(set.length + 1)}";`).join("\n")}\n`;
}

function renderCardsIndex(sets: readonly string[]): string {
  return `${sets.map((set) => `export * from "./${set}/index.ts";`).join("\n")}\n`;
}

function renderRegistry(modules: readonly GeneratedModule[]): string {
  const imports = modules
    .map((module) => `import { ${module.exportName} } from "../cards/${module.relativePath}";`)
    .join("\n");
  const chunks = Array.from({ length: Math.ceil(modules.length / CHUNK_SIZE) }, (_, index) =>
    modules.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE),
  );
  const declarations = chunks
    .map(
      (chunk, index) =>
        `const grandArchiveCardChunk${index}: readonly GeneratedGrandArchiveCard[] = [\n${chunk.map((module) => `  ${module.exportName},`).join("\n")}\n];`,
    )
    .join("\n\n");
  const spreads = chunks.map((_, index) => `  ...grandArchiveCardChunk${index},`).join("\n");
  return `import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";\n${imports}\n\ntype GeneratedGrandArchiveCard = GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;\n\n${declarations}\n\nexport const grandArchiveCards: readonly GeneratedGrandArchiveCard[] = [\n${spreads}\n];\n\nexport const grandArchiveCardsByCanonicalId: ReadonlyMap<string, GeneratedGrandArchiveCard> = new Map(\n  grandArchiveCards.map((card) => [card.canonicalId, card] as const),\n);\n\nif (grandArchiveCardsByCanonicalId.size !== grandArchiveCards.length)\n  throw new Error("Generated Grand Archive card objects contain duplicate canonical IDs.");\n`;
}

assertGrandArchiveAbilityOverrideKeys(
  new Set(
    grandArchiveCatalog.cards.flatMap((card) => [
      card.canonicalId,
      ...card.relatedFaces.map((face) => face.canonicalId),
    ]),
  ),
);
const subtypes = grandArchiveSubtypeVocabulary(grandArchiveCatalog.cards);
const modules = grandArchiveCatalog.cards.map((card) => renderCardModule(card, subtypes));
let executableParagraphs = 0;
const unsupported: string[] = [];
for (const module of modules) {
  executableParagraphs += module.executable;
  for (const problem of module.unparsed)
    unsupported.push(`${module.relativePath} ${problem.id}: ${problem.text}`);
}
if (unsupported.length)
  throw new Error(
    `Generation refused: ${unsupported.length} unparsed paragraphs:\n${unsupported.join("\n")}`,
  );
const exportNames = new Set<string>();
for (const module of modules) {
  if (exportNames.has(module.exportName))
    throw new Error(`Duplicate generated card export ${module.exportName}.`);
  exportNames.add(module.exportName);
}
// Write owned modules in place. Never erase sibling tests, helpers, or
// pending work. An unexpected removal or move needs explicit review.
const expected = new Set([
  "index.ts",
  ...modules.flatMap((m) => [m.relativePath, `${m.set}/index.ts`]),
]);
const files = await readdir(generatedCardsRoot, { recursive: true }).catch((error: unknown) => {
  if (error instanceof Error && "code" in error && error.code === "ENOENT") return [];
  throw error;
});
const stale = files.filter(
  (name) =>
    name.endsWith(".ts") &&
    !name.endsWith(".test.ts") &&
    !expected.has(name.split(path.sep).join("/")),
);
if (stale.length)
  throw new Error(`Review stale card modules before regeneration: ${stale.join(", ")}`);
for (const module of modules) {
  const target = path.join(packageRoot, "src/cards", module.relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(
    target,
    `${cardImports}\n\n${module.declaration}\n\nexport default ${module.exportName};\n`,
  );
}
const modulesBySet = Map.groupBy(modules, (module) => module.set);
const sets = [...modulesBySet.keys()].sort((left, right) => left.localeCompare(right));
for (const set of sets) {
  const setModules = modulesBySet.get(set);
  if (!setModules) throw new Error(`Missing generated module group for ${set}.`);
  await writeFile(
    path.join(packageRoot, "src/cards", set, "index.ts"),
    renderSetIndex(set, setModules),
  );
}
await mkdir(path.dirname(cardsIndexPath), { recursive: true });
await writeFile(cardsIndexPath, renderCardsIndex(sets));
await writeFile(registryPath, renderRegistry(modules));
console.log(`Generated ${modules.length} unique Grand Archive card objects.`);
console.log(`Compiled ${executableParagraphs} executable ability paragraphs; 0 remain.`);

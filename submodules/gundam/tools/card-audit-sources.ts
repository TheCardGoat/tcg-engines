/** Use actual exports so shared setup cards and re-exported tokens are audited
 * once. Keep tests in the cards package even for definitions in token-data. */
import { readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as catalog from "../packages/cards/src/cards/index.ts";
import type { Card } from "../packages/types/src/index.ts";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const cards = join(root, "packages/cards/src/cards");
const shared = join(root, "packages/token-data/src");

function isCard(value: unknown): value is Card {
  return (
    typeof value === "object" &&
    value !== null &&
    "canonicalId" in value &&
    "cardNumber" in value &&
    "printings" in value &&
    Array.isArray(value.printings)
  );
}
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return entry.isFile() &&
      entry.name.endsWith(".ts") &&
      entry.name !== "index.ts" &&
      !entry.name.endsWith(".test.ts")
      ? [path]
      : [];
  });
}
export async function cardAuditSources() {
  const definitions = new Map<Card, string>();
  const fixtures = new Map<string, string>();
  for (const path of [...sources(cards), ...sources(shared)]) {
    const exports: Record<string, unknown> = await import(pathToFileURL(path).href);
    for (const value of Object.values(exports)) {
      if (!isCard(value)) continue;
      // Shared sources are visited last. A wrapper still owns the public fixture.
      definitions.set(value, path);
      if (path.startsWith(cards + sep))
        fixtures.set(value.cardNumber, path.replace(/\.ts$/, ".test.ts"));
    }
  }
  const active = Object.values(catalog).filter(isCard);
  if (!active.length) throw new Error("Empty public Gundam catalog");
  return active.map((card) => {
    const path = definitions.get(card);
    if (!path) throw new Error("Cannot locate source for " + card.cardNumber);
    const isShared = path.startsWith(shared + sep);
    const testPath = isShared
      ? (fixtures.get(card.cardNumber) ?? path.replace(/\.ts$/, ".test.ts"))
      : path.replace(/\.ts$/, ".test.ts");
    const set = isShared
      ? card.cardNumber.split("-")[0]!.toLowerCase()
      : relative(cards, path).split(sep)[0]!;
    return { card, path: relative(root, path), testPath: relative(root, testPath), set };
  });
}

import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalCards } from "../packages/cards/src/gameplay/definitions.ts";
import { officialGameplayCards } from "../packages/cards/src/gameplay/official.ts";

// Run only after a human has reviewed the card and its test behavior. This
// command records that review; it does not decide whether the test is adequate.
const [id, status] = process.argv.slice(2);
if (!id || !["behavior-tested", "vanilla"].includes(status)) {
  throw new Error(
    "Usage: node scripts/record-behavior-review.mjs <canonical-id> <behavior-tested|vanilla>",
  );
}
const root = fileURLToPath(new URL("../", import.meta.url));
const definition = canonicalCards.find((card) => card.id === id);
const card = officialGameplayCards.find((entry) => entry.id === id);
if (!definition || !card) throw new Error(`Unknown canonical card: ${id}`);
const slug = card.name
  .toLowerCase()
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");
const source = await readFile(
  resolve(root, `packages/cards/src/gameplay/cards/${slug}.ts`),
  "utf8",
);
let test = null;
let testPath;
if (status === "behavior-tested") {
  testPath = `packages/cards/src/gameplay/cards/${slug}.test.ts`;
  test = await readFile(resolve(root, testPath), "utf8");
} else if (card.kind !== "unit" || card.rulesText || card.effectText || definition.behavior) {
  throw new Error("This card needs manual investigation; it cannot be recorded as a vanilla unit");
}
const fingerprint = createHash("sha256")
  .update(
    JSON.stringify({
      rulesText: card.rulesText,
      effectText: card.effectText ?? "",
      source,
      test,
    }),
  )
  .digest("hex");
const path = resolve(root, "docs/card-audits/behavior-reviewed.json");
const ledger = JSON.parse(await readFile(path, "utf8"));
if (ledger.schemaVersion !== 1) throw new Error("Unsupported behavior review ledger version");
ledger.cards[id] = {
  name: card.name,
  status,
  ...(testPath ? { test: testPath } : {}),
  fingerprint,
};
await writeFile(path, `${JSON.stringify(ledger, null, 2)}\n`);
console.log(`Recorded manual ${status} review for ${card.name} (${id}).`);

import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalCards } from "../packages/cards/src/gameplay/definitions.ts";
import { officialGameplayCards } from "../packages/cards/src/gameplay/official.ts";

// This finds review leads only. An ID reference or a test file is not proof
// that a test exercises any particular ability or checks its outcome.
const root = fileURLToPath(new URL("../", import.meta.url));
const testDirs = ["packages/cards/src/gameplay/cards", "packages/engine/src"];
const sources = [];
for (const directory of testDirs) {
  const path = resolve(root, directory);
  for (const name of await readdir(path)) {
    if (!/\.test\.[jt]s$/.test(name)) continue;
    const file = resolve(path, name);
    sources.push({ path: relative(root, file), text: await readFile(file, "utf8") });
  }
}
const byId = new Map(officialGameplayCards.map((card) => [card.id, card]));
const ledger = JSON.parse(
  await readFile(resolve(root, "docs/card-audits/behavior-reviewed.json"), "utf8"),
);
if (ledger.schemaVersion !== 1) throw new Error("Unsupported behavior review ledger version");
const slug = (name) =>
  name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const inventory = await Promise.all(
  canonicalCards.map(async (definition) => {
    const card = byId.get(definition.id);
    if (!card) throw new Error(`Unknown canonical printing ${definition.id}`);
    const expected = `packages/cards/src/gameplay/cards/${slug(card.name)}.test.ts`;
    const review = ledger.cards[definition.id];
    let reviewStatus = "unreviewed";
    if (review) {
      if (!["behavior-tested", "vanilla"].includes(review.status))
        throw new Error(`Invalid review record for ${definition.id}`);
      const source = await readFile(
        resolve(root, `packages/cards/src/gameplay/cards/${slug(card.name)}.ts`),
        "utf8",
      );
      // A publisher spelling change can also rename the colocated test.
      // Keep the original human review intact and require renewed review.
      const renamed = review.name !== card.name;
      const test = review.test
        ? await readFile(resolve(root, renamed ? expected : review.test), "utf8")
        : null;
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
      reviewStatus =
        !renamed && fingerprint === review.fingerprint ? review.status : "needs-rereview";
    }
    return {
      name: card.name,
      id: definition.id,
      rulesText: card.rulesText,
      effectText: card.effectText ?? "",
      reviewStatus,
      colocatedTest: sources.some((source) => source.path === expected) ? expected : null,
      referencedBy: sources
        .filter((source) => definition.printings.some((id) => source.text.includes(id)))
        .map((source) => source.path),
    };
  }),
);
const known = new Set(canonicalCards.map((card) => card.id));
for (const id of Object.keys(ledger.cards))
  if (!known.has(id)) throw new Error(`Unknown reviewed card ${id}`);
if (process.argv.includes("--json")) {
  console.log(JSON.stringify(inventory, null, 2));
} else if (process.argv.includes("--unreviewed")) {
  const pending = inventory.filter((entry) =>
    ["unreviewed", "needs-rereview"].includes(entry.reviewStatus),
  );
  for (const card of pending) console.log(`${card.id}\t${card.name}\t${card.reviewStatus}`);
  if (pending.length) process.exitCode = 1;
} else {
  console.log(
    `${inventory.length} canonical cards; ${inventory.filter((card) => card.colocatedTest).length} have a colocated test file.`,
  );
  console.log(
    `${inventory.filter((card) => card.reviewStatus === "behavior-tested").length} manually reviewed with behavior tests; ${inventory.filter((card) => card.reviewStatus === "vanilla").length} reviewed as vanilla; ${inventory.filter((card) => ["unreviewed", "needs-rereview"].includes(card.reviewStatus)).length} need review.`,
  );
  const missingReferences = inventory.filter(
    (entry) =>
      !entry.referencedBy.length && ["unreviewed", "needs-rereview"].includes(entry.reviewStatus),
  );
  if (missingReferences.length) {
    console.log(
      "These cards have no literal printing ID reference in the scanned tests. References and files do not prove behavior coverage.",
    );
    for (const card of missingReferences) console.log(`${card.id}\t${card.name}`);
  }
}

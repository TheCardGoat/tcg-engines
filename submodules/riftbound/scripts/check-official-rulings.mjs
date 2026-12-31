import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

// Run real game scenarios, then match the inventory's exact selectors against
// executed results. A renamed, skipped, missing, or failing scenario is an error.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const inventory = JSON.parse(readFileSync(join(root, "docs/official-rulings.json"), "utf8"));
// Preserve every numbered requirement when a full document is grouped into topics.
const ids = new Set(inventory.rulings.map((ruling) => ruling.id));
if (ids.size !== inventory.rulings.length) throw new Error("Duplicate ruling IDs");
for (const ruling of inventory.rulings) {
  if (!inventory.sources[ruling.source]) throw new Error(`Unknown source: ${ruling.id}`);
  if (ruling.supersededBy && !ids.has(ruling.supersededBy))
    throw new Error(`Unknown superseding ruling: ${ruling.id}`);
}
for (const [source, document] of Object.entries(inventory.sources)) {
  if (!document.numberedRuleIds) continue;
  const expected = new Set(document.numberedRuleIds);
  const actual = inventory.rulings
    .filter((ruling) => ruling.source === source)
    .flatMap((ruling) => ruling.requirements ?? []);
  if (
    expected.size !== document.numberedRuleIds.length ||
    actual.length !== expected.size ||
    new Set(actual).size !== actual.length ||
    actual.some((id) => !expected.has(id))
  )
    throw new Error(`Incomplete or duplicate numbered requirements: ${source}`);
  console.log(`${source}: ${expected.size} numbered requirements inventoried exactly once.`);
}
function checkCompletion() {
  if (!process.argv.includes("--strict")) return;
  const pending = inventory.rulings.filter(
    (ruling) => !["regression", "superseded", "editorial"].includes(ruling.status),
  );
  if (pending.length || pendingPages.length)
    throw new Error(
      `${pending.length} topics and ${pendingPages.length} additional pages/documents still need implementation or review; official-ruling coverage is incomplete.`,
    );
}
const bindings = inventory.rulings.flatMap((ruling) =>
  (ruling.tests ?? []).map((test) => ({ ...test, ruling: ruling.id })),
);
const counts = {};
for (const ruling of inventory.rulings) counts[ruling.status] = (counts[ruling.status] ?? 0) + 1;
console.log("Official ruling inventory (topic counts, not coverage percentages):", counts);
const pageEntries = [
  ...(inventory.indexAudit?.entries ?? []),
  ...(inventory.indexAudit?.additionalPending ?? []),
];
const pendingPages = [
  ...new Set(
    pageEntries
      .filter((page) => page.status === "pending")
      .map((page) => page.url.replace(/\/$/, "")),
  ),
];
for (const page of pageEntries) {
  if (page.status === "inventoried" && !inventory.sources[page.source])
    throw new Error(`Index page references an unknown source: ${page.url}`);
}
console.log(
  `${pendingPages.length} additional unique pages/documents still need item-level audit.`,
);
if (!bindings.length) throw new Error("No executable ruling bindings");
const packages = [...new Set(bindings.map((binding) => binding.package ?? "engine"))];
for (const name of packages) {
  if (!["engine", "decks", "cards"].includes(name))
    throw new Error(`Invalid ruling package: ${name}`);
}
for (const binding of bindings) {
  if (
    !(
      binding.package === "cards"
        ? /^gameplay\/cards\/[a-z0-9-]+\.test\.ts$/
        : /^[a-z0-9-]+\.test\.ts$/
    ).test(binding.file)
  )
    throw new Error(`Invalid test file: ${binding.file}`);
}
if (process.argv.includes("--inventory-only")) {
  console.log("Inventory structure checked; no scenarios executed or verified.");
  checkCompletion();
  process.exit(0);
}
const temporary = mkdtempSync(join(tmpdir(), "riftbound-rulings-"));
try {
  for (const name of packages) {
    const owner = join(root, "packages", name);
    const selected = bindings.filter((binding) => (binding.package ?? "engine") === name);
    const files = [...new Set(selected.map((binding) => `src/${binding.file}`))];
    const report = join(temporary, `${name}.json`);
    const result = spawnSync(
      "vp",
      [
        "test",
        "run",
        ...files,
        "--maxWorkers=2",
        "--reporter=default",
        "--reporter=json",
        `--outputFile=${report}`,
      ],
      { cwd: owner, stdio: "inherit" },
    );
    if (result.error) throw result.error;
    if (result.status !== 0)
      throw new Error(`${name} ruling scenarios failed (exit ${result.status})`);
    const results = JSON.parse(readFileSync(report, "utf8")).testResults;
    for (const binding of selected) {
      const file = results.find((file) => resolve(file.name) === join(owner, "src", binding.file));
      const matches = file?.assertionResults.filter((test) => test.title === binding.name) ?? [];
      if (matches.length !== 1 || matches[0].status !== "passed")
        throw new Error(
          `${binding.ruling}: expected one passed scenario: ${name}/${binding.file} / ${binding.name}`,
        );
    }
  }
  console.log(
    `Verified ${bindings.length} exact scenario bindings. Unreviewed topics remain unverified.`,
  );
  checkCompletion();
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

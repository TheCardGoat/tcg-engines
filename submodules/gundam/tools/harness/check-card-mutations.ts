/**
 * A passing suite is useful evidence only if it can detect missing gameplay.
 * Change the fixture's own import in a scratch directory. Other card imports
 * stay intact so a broken opponent cannot make the test pass this check.
 */
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { cardAuditSources } from "../card-audit-sources.ts";
import { cardFixtureEvidence } from "./card-fixture-evidence.ts";

const workspace = resolve(import.meta.dirname, "../..");
const cards = join(workspace, "packages/cards");
const [mode, selection, ...extra] = process.argv.slice(2);
if (
  !["--cards", "--sets", "--all"].includes(mode ?? "") ||
  extra.length ||
  (mode === "--all" ? selection !== undefined : !selection)
) {
  throw new Error("Specify --cards GD06-020,ST12-001, --sets GD06,ST12 or --all");
}
const labels = new Set(selection?.toUpperCase().split(","));
const matched = new Set<string>();
const gated = new Map<string, string>();
const targets = new Map<string, string>();
for (const { card, testPath, set } of await cardAuditSources()) {
  if (set === "beta" || !(card.effects?.length || card.keywordEffects?.length)) continue;
  const label = mode === "--cards" ? card.cardNumber : set.toUpperCase();
  if (mode !== "--all" && !labels.has(label)) continue;
  matched.add(label);
  const path = relative(cards, resolve(workspace, testPath));
  if (path.startsWith("..") || !path.endsWith(".test.ts"))
    throw new Error("Missing card fixture path for " + card.cardNumber);
  // In standard two-player games these abilities must stay inactive. A
  // missing ability gives the same outcome, so lower the threshold instead.
  let changed = false;
  const effects = card.effects?.map((effect) => {
    if (!effect.activation.conditions) return effect;
    return {
      ...effect,
      activation: {
        ...effect.activation,
        conditions: effect.activation.conditions.map((condition) => {
          if (
            condition.type !== "enemyPlayerCount" ||
            condition.comparison !== "gte" ||
            condition.count !== 2
          )
            return condition;
          changed = true;
          return { ...condition, count: 1 };
        }),
      },
    };
  });
  if (changed) gated.set(card.cardNumber, JSON.stringify(effects));
  targets.set(path, card.cardNumber);
}
const missing = [...labels].filter((label) => !matched.has(label));
if (missing.length || !targets.size)
  throw new Error("No matching ability fixtures for " + missing.join(","));

type Result = { fullName: string; status: string };
type Suite = { name: string; assertionResults: Result[]; status: string };
const dir = realpathSync(mkdtempSync(join(tmpdir(), "gundam-mutation-")));
function run(name: string) {
  const report = join(dir, name + ".json");
  const result = spawnSync(
    join(cards, "node_modules/.bin/vp"),
    ["test", "run", "src/cards", "--maxWorkers=6", "--reporter=json", "--outputFile=" + report],
    { cwd: dir, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
  );
  if (result.error) throw result.error;
  if (result.status !== 0 && !(name === "mutated" && result.status === 1)) {
    throw new Error(
      name + " test execution failed\n" + result.stderr.slice(-1000) + result.stdout.slice(-1000),
    );
  }
  const data: { testResults: Suite[] } = JSON.parse(readFileSync(report, "utf8"));
  const suites = new Map(data.testResults.map((row) => [relative(dir, row.name), row]));
  if (suites.size !== targets.size || [...targets.keys()].some((path) => !suites.has(path)))
    throw new Error("Fixture list did not match test output");
  return suites;
}

try {
  for (const file of ["vite.config.ts", "package.json", "tsconfig.json"])
    copyFileSync(join(cards, file), join(dir, file));
  symlinkSync(join(cards, "node_modules"), join(dir, "node_modules"), "dir");
  cpSync(join(cards, "src"), join(dir, "src"), {
    recursive: true,
    filter: (path) => !path.endsWith(".test.ts") || targets.has(relative(cards, path)),
  });
  const replacements = new Map<string, string>();
  for (const [fixture, id] of targets) {
    const path = join(dir, fixture);
    const definition = fixture.replace(/\.test\.ts$/, ".ts");
    const spec = "./" + basename(definition);
    const original = readFileSync(path, "utf8");
    if (!cardFixtureEvidence(join(cards, fixture), original).publicActions)
      throw new Error("Check fixture quality for " + id);
    if (!original.includes('from "' + spec + '"'))
      throw new Error("No direct card import for " + id);
    const symbols: Record<string, unknown> = await import(
      pathToFileURL(join(cards, definition)).href
    );
    const names = Object.keys(symbols).filter((key) => {
      const value = symbols[key];
      return value && typeof value === "object" && "cardNumber" in value && value.cardNumber === id;
    });
    if (!names.length) throw new Error("Missing source for " + id);
    const stub = "without-abilities-" + basename(definition);
    writeFileSync(
      join(dirname(path), stub),
      [
        'import * as actual from "' + spec + '";',
        ...names.map(
          (key) =>
            `export const ${key}={...actual.${key},effects:${gated.get(id) ?? "[]"},keywordEffects:[]};`,
        ),
      ].join("\n"),
    );
    replacements.set(path, original.replaceAll('from "' + spec + '"', 'from "./' + stub + '"'));
  }
  const baseline = run("original");
  for (const [path, content] of replacements) writeFileSync(path, content);
  const mutated = run("mutated");
  const survivors: string[] = [];
  const incomplete: string[] = [];
  let total = 0;
  for (const [path, id] of targets) {
    const before = baseline.get(path)!.assertionResults;
    const after = mutated.get(path)!.assertionResults;
    if (
      !before.length ||
      !before.every((test) => test.status === "passed") ||
      before.length !== after.length ||
      after.some(
        (test, i) =>
          test.fullName !== before[i]?.fullName || !["passed", "failed"].includes(test.status),
      )
    ) {
      incomplete.push(id);
      continue;
    }
    total += before.length;
    const failures = after.filter((test) => test.status === "failed");
    if (!failures.length) survivors.push(id);
  }
  console.log(
    JSON.stringify({
      cards: targets.size,
      tests: total,
      changedOpponentThreshold: [...gated.keys()],
      detected: targets.size - survivors.length - incomplete.length,
      survivors,
      incomplete,
    }),
  );
  if (survivors.length || incomplete.length) process.exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}

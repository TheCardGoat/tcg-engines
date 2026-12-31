import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vite-plus/test";
import { authoringIssues } from "./authoring-hygiene.ts";
import { isCardType } from "./canonical-card-model.ts";

const run = promisify(execFile);

it("accepts only printed types with their own catalog directory", () => {
  for (const type of ["contender", "clash", "clashground", "accessory", "action"])
    expect(isCardType(type)).toBe(true);
  for (const value of ["constructor", "__proto__", "toString", "actions", null, ["clash"]])
    expect(isCardType(value)).toBe(false);
});

it("runs the documented implementation report under Node from outside the checkout", async () => {
  const { stdout } = await run(
    process.execPath,
    [
      "--experimental-transform-types",
      "--no-warnings",
      path.join(import.meta.dirname, "report-implementation-status.ts"),
    ],
    { cwd: tmpdir(), maxBuffer: 2 * 1024 * 1024 },
  );
  const report = JSON.parse(stdout);
  expect(report.totals.printedCards).toBeGreaterThan(1000);
  expect(report.totals.cardsWithSkippedBehavior).toBeGreaterThanOrEqual(0);
  expect(report.totals.stagedDefinitions).toBeGreaterThanOrEqual(340);
  expect(report.totals.stagedAuthored + report.stagedAwaitingAuthoring.length).toBe(
    report.totals.stagedDefinitions,
  );
  expect(report.stagedForReview).toHaveLength(report.totals.stagedAuthored);
  expect(report.totals.authoredCards + report.awaitingAuthoring.length).toBe(
    report.totals.printedCards,
  );
  expect(report.stagedForReview).toContainEqual(expect.objectContaining({ id: "ac-ac8-007" }));
  expect(report.totals.reviewedProducts).toBeGreaterThanOrEqual(597);
  expect(report.totals.rawUnmappedRecords).toBeGreaterThan(report.totals.unmappedSourceRecords);
  expect(report.formatReferences).toEqual(
    expect.arrayContaining([expect.objectContaining({ format: "vault-trials" })]),
  );
  expect(report.totals.separateFormatProducts).toBeGreaterThanOrEqual(76);
  expect(report.importGaps).not.toContainEqual(expect.objectContaining({ id: "ac-ac1-124" }));
  for (const { products } of report.importGaps) {
    for (const { products: ids } of report.galleryGaps)
      expect(ids.some((id: number) => products.includes(id))).toBe(false);
  }
  expect(report.scope).toContain("require printed-text and rules validation");
}, 30_000);

it("checks the card manifest using the owning workspace formatter configuration", async () => {
  const { stdout } = await run(
    process.execPath,
    [
      "--experimental-transform-types",
      "--no-warnings",
      path.join(import.meta.dirname, "generate-card-manifest.ts"),
      "--check",
    ],
    { cwd: tmpdir(), maxBuffer: 2 * 1024 * 1024 },
  );
  expect(stdout).toContain("up to date");
}, 30_000);

it("audits syntax without rejecting printed prose, negation, or constant literals", () => {
  expect(
    authoringIssues(
      `const ability={text:"Use resources as any color!",condition:!ready,counter:"temper"} as const; // as any`,
      "a.ts",
    ),
  ).toEqual([]);
});
it.each([
  "const x = value as any;",
  "const x = (value as unknown) as Card;",
  "const x = (<unknown>value) as Card;",
  "const x = value!.amount;",
  "const x = {name:'A', 'rarity':'common'};",
  "const x={counter:'Temper'};",
  'import {\n data\n} from "../generated/data.ts";',
])("catches an invalid authoring construct in %s", (source) => {
  expect(authoringIssues(source, "a.ts")).toHaveLength(1);
});

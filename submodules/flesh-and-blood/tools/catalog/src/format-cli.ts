import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { auditFormats, selectFormatChecks } from "./format-audit.ts";
import { fetchVaultMetadata } from "./card-vault.ts";

const read = async (file: string): Promise<unknown> => JSON.parse(await readFile(file, "utf8"));
const current = fileURLToPath(
  new URL("../../../packages/cards/src/generated/flesh-and-blood-card-data.json", import.meta.url),
);
async function main() {
  const { values } = parseArgs({
    options: {
      input: { type: "string", default: current },
      previous: { type: "string" },
      flagged: { type: "boolean" },
      "legacy-rarities": { type: "boolean" },
      slug: { type: "string", multiple: true },
      evidence: { type: "string" },
      live: { type: "boolean" },
    },
  });
  if (!values.evidence)
    throw new Error("Provide an --evidence directory for the Card Vault checks");
  const cards = selectFormatChecks(await read(values.input), {
    printings: await read(join(dirname(values.input), "flesh-and-blood-printings.json")),
    previous: values.previous !== undefined ? await read(values.previous) : undefined,
    flagged: values.flagged,
    legacyRarities: values["legacy-rarities"],
    slugs: values.slug ?? [],
  });
  const live = values.live
    ? { day: new Date().toISOString().slice(0, 10), request: fetchVaultMetadata }
    : undefined;
  const report = await auditFormats(cards, values.evidence, live);
  console.log(JSON.stringify(report, null, 2));
  if (report.failures.length) process.exitCode = 1;
  else if (
    report.conflicts.length ||
    report.differentReasons.length ||
    report.differentNames.length
  )
    process.exitCode = 2;
}
main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
});

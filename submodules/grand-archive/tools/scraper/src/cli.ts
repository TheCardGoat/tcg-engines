import path from "node:path";
import { fileURLToPath } from "node:url";
import { scrapeGrandArchiveIndex, writeRawSnapshot } from "./index.ts";

const configuredOutput = process.argv.at(2);
const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
writeRawSnapshot(
  await scrapeGrandArchiveIndex(),
  configuredOutput ? path.resolve(workspaceRoot, configuredOutput) : undefined,
)
  .then(console.log)
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });

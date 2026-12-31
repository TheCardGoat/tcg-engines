import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  requiredGalleryPrintings,
  scrapeRiotCardGallery,
  scrapeRiotContentApi,
  writeRawSnapshot,
} from "./index.ts";

function option(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main(): Promise<void> {
  const source = process.argv[2];
  const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
  const configuredOutput = option("out") ?? ".cache/raw";
  const outputRoot = path.isAbsolute(configuredOutput)
    ? configuredOutput
    : path.resolve(workspaceRoot, configuredOutput);

  if (source === "gallery") {
    const baseline = option("baseline");
    if (process.argv.includes("--baseline") && (!baseline || baseline.startsWith("--")))
      throw new Error("Provide a catalog path for --baseline");
    const snapshot = await scrapeRiotCardGallery(option("locale") ?? "en-US", {
      stagePreviews: process.argv.includes("--stage-previews"),
      ...(baseline
        ? {
            required: requiredGalleryPrintings(
              JSON.parse(await readFile(path.resolve(workspaceRoot, baseline), "utf8")),
            ),
          }
        : {}),
      onRetry: (error, delay) =>
        console.error(error + ". Retrying the whole gallery in " + delay / 1000 + "s."),
    });
    console.log(await writeRawSnapshot(snapshot, outputRoot));
    return;
  }

  if (source === "riot") {
    const snapshot = await scrapeRiotContentApi({
      apiKey: process.env.RIOT_API_KEY ?? "",
      region: option("region") ?? process.env.RIFTBOUND_RIOT_REGION ?? "europe",
      locale: option("locale") ?? process.env.RIFTBOUND_LOCALE ?? "en",
    });
    console.log(await writeRawSnapshot(snapshot, outputRoot));
    return;
  }

  throw new Error("Usage: cli.ts gallery|riot [--locale value] [--region value] [--out path]");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

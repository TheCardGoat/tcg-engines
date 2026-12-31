import { readFile, mkdtemp, mkdir, rename, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type {
  SparseFleshAndBloodCardDataCatalog,
  SparseFleshAndBloodPrintingsCatalog,
} from "@tcg/flesh-and-blood-types/catalog";
import { hydrateFleshAndBloodCatalogSourceParts } from "../../../packages/types/src/catalog-defaults.ts";

import { FAB_CUBE_DEFAULT_REF } from "../../scraper/src/index.ts";
import {
  assertNoCatalogRemovals,
  catalogFromSnapshot,
  diffFleshAndBloodCatalogs,
  fabCubeImageSourcesFromSnapshot,
  fleshAndBloodAssetPrintingsFromManifest,
  generateFleshAndBloodCatalogFiles,
} from "./index.ts";
import { fetchVaultMetadata } from "./card-vault.ts";
import { auditReleaseCalendar } from "./release-calendar.ts";
import { refreshSnapshot } from "./refresh-snapshot.ts";
import { generateLocalizedCatalogFiles } from "./localized-generation.ts";

function option(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index < 0) return undefined;
  const value = process.argv[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`--${name} requires a value`);
  return value;
}

async function main(): Promise<void> {
  const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
  const outputDirectory = path.join(workspaceRoot, "packages/cards/src/generated");
  const cardDataPath = path.join(outputDirectory, "flesh-and-blood-card-data.json");
  const printingsPath = path.join(outputDirectory, "flesh-and-blood-printings.json");
  const previous = hydrateFleshAndBloodCatalogSourceParts(
    JSON.parse(await readFile(cardDataPath, "utf8")) as SparseFleshAndBloodCardDataCatalog,
    JSON.parse(await readFile(printingsPath, "utf8")) as SparseFleshAndBloodPrintingsCatalog,
  );
  const assetManifestOption = option("asset-manifest");
  if (!assetManifestOption) throw new Error("--asset-manifest is required");
  const assetManifestPath = path.resolve(assetManifestOption);
  const assetPrintings = fleshAndBloodAssetPrintingsFromManifest(
    JSON.parse(await readFile(assetManifestPath, "utf8")),
  );
  let previousImageSources: ReadonlyMap<string, string | null> | undefined;
  if (
    previous.provenance?.source === "fab-cube" &&
    /^[a-f0-9]{40}$/.test(previous.provenance.sourceVersion)
  ) {
    const previousSnapshotPath = path.join(
      workspaceRoot,
      ".cache/raw/fab-cube/en-US",
      `${previous.provenance.sourceVersion}.json`,
    );
    try {
      previousImageSources = fabCubeImageSourcesFromSnapshot(
        JSON.parse(await readFile(previousSnapshotPath, "utf8")),
      );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  const sourceRef = option("ref") ?? FAB_CUBE_DEFAULT_REF;
  const version = option("version");
  const offline = process.argv.includes("--offline");
  const preview = process.argv.includes("--preview");
  const { snapshot, snapshotPath } = await refreshSnapshot({
    workspaceRoot,
    language: "english",
    offline,
    ...(version ? { sourceVersion: version } : {}),
    sourceRef,
    ...(process.env.GITHUB_TOKEN ? { githubToken: process.env.GITHUB_TOKEN } : {}),
  });
  const next = catalogFromSnapshot(snapshot, assetPrintings);
  const calendar = process.argv.includes("--check-calendar")
    ? await auditReleaseCalendar(next.sets, fetchVaultMetadata)
    : undefined;
  const nextImageSources = fabCubeImageSourcesFromSnapshot(snapshot);
  const report = diffFleshAndBloodCatalogs(
    previous,
    next,
    previousImageSources ? { previous: previousImageSources, next: nextImageSources } : undefined,
  );
  if (!preview && !process.argv.includes("--allow-removals")) assertNoCatalogRemovals(report);

  // Generate every locale in isolation so a failed fetch, hash or join never
  // leaves the authored workspace with mixed source revisions.
  const cache = path.join(workspaceRoot, ".cache/catalog");
  await mkdir(cache, { recursive: true });
  const staging = await mkdtemp(path.join(cache, "refresh-"));
  const destination = preview ? staging : outputDirectory;
  const localized = await (async () => {
    try {
      await generateFleshAndBloodCatalogFiles({
        snapshotPath,
        assetManifestPath,
        outputDirectory: staging,
      });
      const languages = await generateLocalizedCatalogFiles({
        workspaceRoot,
        assetManifestPath,
        outputDirectory: staging,
        offline,
        sourceRef: snapshot.sourceRef,
        sourceVersion: snapshot.sourceVersion,
        ...(process.env.GITHUB_TOKEN ? { githubToken: process.env.GITHUB_TOKEN } : {}),
      });
      if (!preview) {
        for (const file of await readdir(staging)) {
          await rename(path.join(staging, file), path.join(outputDirectory, file));
        }
      }
      return languages.map((row) => ({
        ...row,
        translationsPath: path.join(destination, path.basename(row.translationsPath)),
        printingsPath: path.join(destination, path.basename(row.printingsPath)),
      }));
    } finally {
      if (!preview) await rm(staging, { recursive: true, force: true });
    }
  })();
  console.log(
    JSON.stringify(
      {
        sourceRef: snapshot.sourceRef,
        sourceVersion: snapshot.sourceVersion,
        snapshotPath,
        localized,
        preview,
        calendar,
        outputDirectory: destination,
        previousImageSourcesAvailable: previousImageSources !== undefined,
        report,
      },
      null,
      2,
    ),
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

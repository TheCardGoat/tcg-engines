import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  FAB_CUBE_LANGUAGE_LOCALES,
  FAB_CUBE_REPOSITORY_URL,
  type FabCubeLanguage,
  scrapeFabCube,
  writeRawSnapshot,
} from "../../scraper/src/index.ts";
import { parseSnapshot } from "./index.ts";

export function checkedCachedSnapshot(
  value: unknown,
  sourceRef: string,
  version: string,
  language: FabCubeLanguage,
) {
  const snapshot = parseSnapshot(value);
  if (
    snapshot.sourceUrl !== FAB_CUBE_REPOSITORY_URL ||
    snapshot.sourceVersion !== version ||
    snapshot.sourceRef !== sourceRef ||
    snapshot.language !== language ||
    snapshot.locale !== FAB_CUBE_LANGUAGE_LOCALES[language]
  )
    throw new Error(`Cached FAB Cube source does not match ${sourceRef}@${version} (${language}).`);
  return snapshot;
}

export async function refreshSnapshot(options: {
  workspaceRoot: string;
  sourceRef: string;
  sourceVersion?: string;
  offline?: boolean;
  language: FabCubeLanguage;
  githubToken?: string;
}) {
  const { workspaceRoot, sourceRef, sourceVersion, language, offline, githubToken } = options;
  const root = path.join(workspaceRoot, ".cache/raw");
  if (offline) {
    if (!sourceVersion || !/^[a-f0-9]{40}$/.test(sourceVersion)) {
      throw new Error("Offline refresh requires --version with the full commit SHA.");
    }
    const snapshotPath = path.join(
      root,
      "fab-cube",
      FAB_CUBE_LANGUAGE_LOCALES[language],
      `${sourceVersion}.json`,
    );
    const snapshot = checkedCachedSnapshot(
      JSON.parse(await readFile(snapshotPath, "utf8")),
      sourceRef,
      sourceVersion,
      language,
    );
    return { snapshot, snapshotPath };
  }
  const snapshot = await scrapeFabCube({
    sourceRef,
    language,
    ...(sourceVersion ? { sourceVersion } : {}),
    ...(githubToken ? { githubToken } : {}),
  });
  const snapshotPath = await writeRawSnapshot(snapshot, root);
  return { snapshot, snapshotPath };
}

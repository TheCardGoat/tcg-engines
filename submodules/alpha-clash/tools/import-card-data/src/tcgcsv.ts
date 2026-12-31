/**
 * Typed TCGCSV client (https://tcgcsv.com) — a daily re-publication of
 * TCGplayer's catalog as flat JSON/CSV. Alpha Clash lives under TCGplayer
 * categoryId 78. Responses are validated shape-first; no `any` ever enters
 * the pipeline.
 */

const tcgcsvBase = "https://tcgcsv.com/tcgplayer";

export interface TcgcsvGroup {
  readonly groupId: number;
  readonly name: string;
  readonly publishedOn: string | null;
  readonly modifiedOn: string | null;
}

export interface TcgcsvExtendedDataEntry {
  readonly name: string;
  readonly value: string;
}

export interface TcgcsvProduct {
  readonly productId: number;
  readonly name: string;
  readonly imageUrl: string;
  readonly groupId: number;
  readonly modifiedOn: string | null;
  readonly extendedData: readonly TcgcsvExtendedDataEntry[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(source: Record<string, unknown>, key: string): string | null {
  const value = source[key];
  return typeof value === "string" ? value : null;
}

function readNumber(source: Record<string, unknown>, key: string): number | null {
  const value = source[key];
  return typeof value === "number" ? value : null;
}

function parseResults(body: unknown, path: string): readonly unknown[] {
  if (!isRecord(body) || !("results" in body) || !Array.isArray(body.results)) {
    throw new Error(`TCGCSV ${path}: response is missing a results array`);
  }
  return body.results;
}

function parseGroup(value: unknown, path: string): TcgcsvGroup {
  if (!isRecord(value)) {
    throw new Error(`TCGCSV ${path}: malformed group entry`);
  }
  const groupId = readNumber(value, "groupId");
  const name = readString(value, "name");
  if (groupId === null || name === null) {
    throw new Error(`TCGCSV ${path}: group entry is missing groupId/name`);
  }
  return {
    groupId,
    name,
    publishedOn: readString(value, "publishedOn"),
    modifiedOn: readString(value, "modifiedOn"),
  };
}

function parseExtendedDataEntry(value: unknown): TcgcsvExtendedDataEntry | null {
  if (!isRecord(value)) return null;
  const name = readString(value, "name");
  const entryValue = readString(value, "value");
  if (name === null || entryValue === null) return null;
  return { name, value: entryValue };
}

function parseProduct(value: unknown, path: string): TcgcsvProduct | null {
  if (!isRecord(value)) throw new Error("Invalid product in " + path);
  const productId = readNumber(value, "productId");
  const name = readString(value, "name");
  if (productId === null || name === null) throw new Error("Missing product id or name in " + path);
  const rawExtendedData = value["extendedData"];
  const extendedData = Array.isArray(rawExtendedData)
    ? rawExtendedData
        .map(parseExtendedDataEntry)
        .filter((entry): entry is TcgcsvExtendedDataEntry => entry !== null)
    : [];
  return {
    productId,
    name,
    imageUrl: readString(value, "imageUrl") ?? "",
    groupId: readNumber(value, "groupId") ?? 0,
    modifiedOn: readString(value, "modifiedOn"),
    extendedData,
  };
}

async function fetchResults<T>(
  path: string,
  parse: (value: unknown) => T | null,
): Promise<readonly T[]> {
  const response = await fetch(`${tcgcsvBase}${path}`, {
    // The CDN in front of TCGCSV returns 401 for default runtime User-Agents.
    signal: AbortSignal.timeout(30000),
    headers: { accept: "application/json", "user-agent": "the-card-goat-alpha-clash-import/1.0" },
  });
  if (!response.ok) {
    throw new Error(`TCGCSV ${path} request failed: HTTP ${response.status}`);
  }
  const body: unknown = await response.json();
  return parseResults(body, path)
    .map(parse)
    .filter((value): value is T => value !== null);
}

export function fetchGroups(categoryId: number): Promise<readonly TcgcsvGroup[]> {
  return fetchResults(`/${categoryId}/groups`, (value) =>
    parseGroup(value, `/${categoryId}/groups`),
  );
}

export function fetchProducts(
  categoryId: number,
  groupId: number,
): Promise<readonly TcgcsvProduct[]> {
  const path = `/${categoryId}/${groupId}/products`;
  return fetchResults(path, (value) => parseProduct(value, path)).then((products) =>
    products.map((product) => ({ ...product, groupId })),
  );
}

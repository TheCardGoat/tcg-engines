import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function listedPaths(index: unknown): Set<string> {
  if (!record(index) || index.basePath !== "one-piece/cards" || !record(index.categories))
    throw new Error("Expected the One Piece asset index");
  const paths = new Set<string>();
  for (const [set, category] of Object.entries(index.categories)) {
    if (
      !/^[A-Z0-9]+$/.test(set) ||
      !record(category) ||
      category.name !== set ||
      !Array.isArray(category.files)
    )
      throw new Error("Invalid One Piece asset category " + set);
    for (const file of category.files) {
      const key = set + "/" + file;
      if (typeof file !== "string" || !/^[\w-]+\.webp$/.test(file) || paths.has(key))
        throw new Error("Invalid or duplicate One Piece image " + key);
      paths.add(key);
    }
  }
  if (!paths.size) throw new Error("Empty One Piece asset index");
  return paths;
}

function webpHash(path: string) {
  if (!lstatSync(path).isFile()) throw new Error("Not an image file " + path);
  const bytes = readFileSync(path);
  if (
    bytes.length < 16 ||
    bytes.toString("ascii", 0, 4) !== "RIFF" ||
    bytes.readUInt32LE(4) + 8 !== bytes.length ||
    bytes.toString("ascii", 8, 12) !== "WEBP" ||
    !["VP8 ", "VP8L", "VP8X"].includes(bytes.toString("ascii", 12, 16))
  )
    throw new Error("Invalid WebP header " + path);
  return createHash("sha256").update(bytes).digest("hex");
}

interface Face {
  id: string;
  artId: string;
  hash: string;
}

// A foil finish can use the regular image. File equality alone does not
// authorize merging printings, and a new scan can change the file bytes.
function reviewGroups(faces: Face[], key: "hash" | "artId") {
  const groups = new Map<string, Face[]>();
  for (const face of faces) {
    const group = groups.get(face[key]);
    if (group) group.push(face);
    else groups.set(face[key], [face]);
  }
  const other = key === "hash" ? "artId" : "hash";
  const issue = key === "hash" ? "shared-file" : "shared-id";
  const result: string[] = [];
  for (const group of groups.values()) {
    if (group.length > 1 && new Set(group.map((face) => face[other])).size > 1) {
      result.push(
        "art-review/" +
          issue +
          "/" +
          group
            .map((face) => face.id)
            .sort()
            .join("/"),
      );
    }
  }
  return result;
}

// The art ID can be shared. The project stores the actual printing ID in
// the set folder, including cross-set reprints such as OP05/ST01-012_p3.
export function projectImages(
  root: string,
  printings: readonly { id: string; artId: string; setCode: string }[],
) {
  const listed = listedPaths(JSON.parse(readFileSync(join(root, "index.json"), "utf8")));
  const keys = new Set<string>();
  const canonical = new Map<string, string>();
  const seen = new Set<string>();
  const faces: Face[] = [];
  for (const print of printings) {
    const set = print.setCode.toUpperCase();
    if (
      !/^[A-Z0-9]+$/.test(set) ||
      !/^[\w-]+$/.test(print.id) ||
      !print.artId ||
      seen.has(print.id)
    )
      throw new Error("Invalid or duplicate printing " + print.id);
    seen.add(print.id);
    const id = set + "/" + print.id;
    const file = id + ".webp";
    const path = join(root, file);
    if (existsSync(path) !== listed.has(file))
      throw new Error("One Piece index and checkout disagree for " + id);
    if (!listed.has(file)) continue;
    faces.push({ id: print.id, artId: print.artId, hash: webpHash(path) });
    keys.add(id);
    canonical.set(print.id, file);
  }
  if (!keys.size) throw new Error("No matching One Piece images in this checkout");
  // Older decks can name the original product folder. Permit that path
  // only when it holds the very same file as the current printing.
  for (const alternate of listed) {
    const id = alternate.slice(alternate.indexOf("/") + 1, -5);
    const primary = canonical.get(id);
    if (!primary || primary === alternate) continue;
    const path = join(root, alternate);
    const file = join(root, primary);
    const info = lstatSync(path);
    if (
      info.isFile() &&
      info.size === lstatSync(file).size &&
      readFileSync(path).equals(readFileSync(file))
    )
      keys.add(alternate.slice(0, -5));
  }
  const review = [...reviewGroups(faces, "hash"), ...reviewGroups(faces, "artId")].sort();
  return { paths: [...keys].sort(), available: canonical.size, review };
}

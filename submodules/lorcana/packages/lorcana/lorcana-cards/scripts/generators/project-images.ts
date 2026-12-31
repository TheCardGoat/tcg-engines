import {
  closeSync,
  existsSync,
  fstatSync,
  openSync,
  readFileSync,
  readSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { getPrintingImageSegments } from "../../src/utils/printing-image";

const root = resolve(import.meta.dirname, "../../src");
const target = join(root, "utils/project-images.generated.json");
type Printing = Parameters<typeof getPrintingImageSegments>[0] & { id: string };

function hasImage(file: string): boolean {
  if (!existsSync(file)) return false;
  const fd = openSync(file, "r");
  try {
    const header = Buffer.alloc(16);
    if (
      readSync(fd, header, 0, 16, 0) !== 16 ||
      header.toString("ascii", 0, 4) !== "RIFF" ||
      header.toString("ascii", 8, 12) !== "WEBP" ||
      !["VP8 ", "VP8L", "VP8X"].includes(header.toString("ascii", 12, 16)) ||
      header.readUInt32LE(4) + 8 !== fstatSync(fd).size
    ) {
      throw new Error(`Invalid WebP file ${file}`);
    }
    return true;
  } finally {
    closeSync(fd);
  }
}

export function projectImageGroups(dir: string, printings: Printing[]) {
  const byKey = new Map<string, Map<string, string>>();
  for (const printing of printings) {
    for (const language of ["EN", "DE", "FR", "IT"]) {
      const { set, cardNumber } = getPrintingImageSegments(printing, language);
      if (!/^[A-Z0-9]+$/.test(set) || !/^[a-zA-Z0-9]+(?:_[0-9]+)?$/.test(cardNumber)) {
        throw new Error(`Invalid image path for ${printing.id}`);
      }
      const key = `${set}/${cardNumber}`;
      const owners = byKey.get(key) ?? new Map<string, string>();
      const previous = owners.get(language);
      if (previous)
        throw new Error(
          `Review duplicate image ${language}/${key} for ${previous} and ${printing.id}`,
        );
      owners.set(language, printing.id);
      byKey.set(key, owners);
    }
  }

  const groups = new Map<string, string[]>();
  for (const key of [...byKey.keys()].sort()) {
    const [set, number] = key.split("/");
    const file = `${number}.webp`;
    const modes: string[] = [];
    for (const language of byKey.get(key)!.keys()) {
      if (hasImage(join(dir, language, set, file))) modes.push(`${language}/full`);
      if (hasImage(join(dir, language, set, "art_and_name", file)))
        modes.push(`${language}/art_and_name`);
    }
    if (hasImage(join(dir, set, "art_only", file))) modes.push("art_only");
    if (!modes.length) continue;
    const group = modes.join(" ");
    const keys = groups.get(group) ?? [];
    keys.push(key);
    groups.set(group, keys);
  }
  return Object.fromEntries(groups);
}

if (import.meta.main) {
  const [dir, mode, ...rest] = process.argv.slice(2);
  if (!dir || !["--check", "--write"].includes(mode) || rest.length)
    throw new Error("Usage: project:images <assets>/public/lorcana --check|--write");
  for (const lang of ["EN", "DE", "FR", "IT"])
    if (!existsSync(join(dir, lang))) throw new Error(`Missing ${lang} directory in ${dir}`);
  const metadata: Record<string, Printing> = JSON.parse(
    readFileSync(join(root, "data/cards.aux.printing-metadata.json"), "utf8"),
  );
  const groups = projectImageGroups(dir, Object.values(metadata));
  const keys = Object.values(groups).flat().length;
  if (!keys) throw new Error("No matching project images");
  const content = JSON.stringify(groups, null, 2) + "\n";
  if (mode === "--write") writeFileSync(target, content);
  else if (readFileSync(target, "utf8") !== content)
    throw new Error("Lorcana image index is stale. Run project:images with --write.");
  console.log(`Verified ${keys} image keys across ${Object.keys(metadata).length} printings`);
}

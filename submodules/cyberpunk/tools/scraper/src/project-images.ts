import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Require the exact case of the project paths even on a case-insensitive filesystem. */
export function projectImages(directory: string): string[] {
  const index: unknown = JSON.parse(readFileSync(join(directory, "index.json"), "utf8"));
  if (!record(index) || index.basePath !== "cyberpunk/cards" || !record(index.categories)) {
    throw new Error("Missing Cyberpunk card inventory");
  }
  const expected = new Set<string>();
  for (const [set, category] of Object.entries(index.categories)) {
    if (!/^[\w-]+$/.test(set) || !record(category) || !Array.isArray(category.files)) {
      throw new Error("Invalid Cyberpunk category " + set);
    }
    for (const file of category.files) {
      const key = set + "/" + file;
      if (typeof file !== "string" || !/^[\w-]+\.webp$/.test(file) || expected.has(key)) {
        throw new Error("Invalid or duplicate Cyberpunk image " + key);
      }
      expected.add(key);
    }
  }
  if (!expected.size) throw new Error("Empty Cyberpunk inventory");
  const actual: string[] = [];
  for (const category of readdirSync(directory, { withFileTypes: true })) {
    if (!category.isDirectory()) continue;
    const setDir = join(directory, category.name);
    for (const entry of readdirSync(setDir, { withFileTypes: true })) {
      if (!entry.name.endsWith(".webp")) continue;
      const key = category.name + "/" + entry.name;
      if (!entry.isFile() || !expected.delete(key))
        throw new Error("Unlisted Cyberpunk image " + key);
      const bytes = readFileSync(join(setDir, entry.name));
      if (
        bytes.length <= 20 ||
        bytes.toString("ascii", 0, 4) !== "RIFF" ||
        bytes.readUInt32LE(4) !== bytes.length - 8 ||
        bytes.toString("ascii", 8, 15) !== "WEBPVP8" ||
        ![" ", "L", "X"].includes(bytes.toString("ascii", 15, 16))
      ) {
        throw new Error("Invalid Cyberpunk WebP " + key);
      }
      actual.push(key);
    }
  }
  if (expected.size) throw new Error("Missing Cyberpunk image " + expected.values().next().value);
  return actual.sort();
}

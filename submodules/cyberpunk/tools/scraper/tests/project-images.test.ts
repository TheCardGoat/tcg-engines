import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { projectImages } from "../src/project-images.ts";

test("rejects ambiguous local files and stale entries before changing the project list", () => {
  const directory = mkdtempSync(join(tmpdir(), "cp-images-"));
  try {
    const add = (...files: string[]) =>
      writeFileSync(
        join(directory, "index.json"),
        JSON.stringify({ basePath: "cyberpunk/cards", categories: { PRM01: { files } } }),
      );
    const disk = join(directory, "PRM01", "004a.webp");
    mkdirSync(join(directory, "PRM01"));
    add("004a.webp");
    expect(() => projectImages(directory)).toThrow("Missing Cyberpunk image");
    writeFileSync(disk, "not a WebP");
    expect(() => projectImages(directory)).toThrow("Invalid Cyberpunk WebP");
    const header = Buffer.alloc(24);
    header.write("RIFF");
    header.writeUInt32LE(16, 4);
    header.write("WEBPVP8X", 8);
    writeFileSync(disk, header);
    expect(projectImages(directory)).toEqual(["PRM01/004a.webp"]);
    add("004A.webp");
    expect(() => projectImages(directory)).toThrow("Unlisted Cyberpunk image");
    add("004a.webp", "004a.webp");
    expect(() => projectImages(directory)).toThrow("duplicate");
    add("../004a.webp");
    expect(() => projectImages(directory)).toThrow("Invalid");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

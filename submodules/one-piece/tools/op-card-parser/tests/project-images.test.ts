import { afterEach, expect, it } from "vite-plus/test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { projectImages } from "../src/project-images.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const printings = [
  { id: "ST01-012_p3", artId: "ST01-012_p3", setCode: "st01" },
  { id: "ST01-012", artId: "ST01-012", setCode: "ST01" },
];
function fixture() {
  const root = mkdtempSync(join(tmpdir(), "op-project-images-"));
  roots.push(root);
  // Only a test of the inventory header and identity checks, not a decoded image.
  const header = Buffer.from("RIFF....WEBPVP8Lpadding");
  header.writeUInt32LE(header.length - 8, 4);
  const categories: Record<string, { name: string; files: string[] }> = {};
  for (const name of ["ST01", "OP05", "PRB01"]) {
    const filename = printings[0]!.id + ".webp";
    mkdirSync(join(root, name));
    const content = Buffer.from(header);
    if (name === "PRB01") content[content.length - 1] = 0;
    writeFileSync(join(root, name, filename), content);
    categories[name] = { name, files: [filename] };
  }
  const write = () =>
    writeFileSync(
      join(root, "index.json"),
      JSON.stringify({ basePath: "one-piece/cards", categories }),
    );
  write();
  return { root, categories, write, header };
}
it("admits a matching printing and only byte-identical historical paths", () => {
  const { root } = fixture();
  expect(projectImages(root, printings)).toEqual({
    available: 1,
    review: [],
    paths: ["OP05/ST01-012_p3", "ST01/ST01-012_p3"],
  });
  expect(projectImages(root, [...printings].reverse())).toEqual(projectImages(root, printings));
});
it("requires the indexed file at the exact name in the current folder", () => {
  const { root, categories, write, header } = fixture();
  writeFileSync(join(root, "ST01", "ST01-012.webp"), header);
  expect(() => projectImages(root, printings)).toThrow(/disagree/);
  categories.ST01!.files.push("ST01-012.webp");
  write();
  expect(projectImages(root, printings).available).toBe(2);
});
it("rejects stale paths and malformed inventory data", () => {
  const { root, categories, write } = fixture();
  categories.ST01!.files.push("ST01-012.webp");
  write();
  expect(() => projectImages(root, printings)).toThrow(/disagree/);
  categories.ST01!.files.push("../card.webp");
  write();
  expect(() => projectImages(root, printings)).toThrow(/Invalid/);
});
it("fails on duplicate identities and invalid image headers", () => {
  const { root } = fixture();
  expect(() => projectImages(root, printings.concat(printings))).toThrow(/duplicate/);
  writeFileSync(join(root, "ST01", "ST01-012_p3.webp"), "<!DOCTYPE html>");
  expect(() => projectImages(root, printings)).toThrow(/WebP/);
});

it("flags inconsistent artwork groups without merging or replacing either printing", () => {
  const { root, categories, write, header } = fixture();
  const file = join(root, "ST01", "ST01-012.webp");
  writeFileSync(file, header);
  categories.ST01!.files.push("ST01-012.webp");
  write();
  const shared = printings.map((item) => ({ ...item, artId: "ST01-012" }));
  const duplicate = projectImages(root, printings);
  expect(duplicate.available).toBe(2);
  expect(duplicate.review).toEqual(["art-review/shared-file/ST01-012/ST01-012_p3"]);
  expect(projectImages(root, [...printings].reverse())).toEqual(duplicate);
  expect(projectImages(root, shared).review).toEqual([]);
  const changed = Buffer.from(header);
  changed[changed.length - 1] = 9;
  writeFileSync(file, changed);
  expect(projectImages(root, shared).review).toEqual(["art-review/shared-id/ST01-012/ST01-012_p3"]);
  expect(projectImages(root, printings).review).toEqual([]);
});

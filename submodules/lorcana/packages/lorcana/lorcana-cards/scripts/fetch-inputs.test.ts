import { afterEach, describe, expect, it } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { saveInputs } from "./fetch-inputs";

const directories: string[] = [];
function folder() {
  const name = mkdtempSync(join(tmpdir(), "catalog-fetch-"));
  directories.push(name);
  return name;
}
afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const file = "ravensburger-input.json";
function inputs() {
  const rows = (id: number) => [
    { culture_invariant_id: id, card_identifier: String(id), card_sets: ["set1"] },
  ];
  const locale = () => ({
    card_sets: [{ id: "set1" }],
    cards: { actions: rows(1), locations: rows(2), characters: rows(3), items: rows(4) },
  });
  return new Map<string, unknown>([
    [file, locale()],
    ["ravensburger-input-it.json", locale()],
    ["ravensburger-input-fr.json", locale()],
    ["ravensburger-input-de.json", locale()],
    ["lorcast-input.json", [{ id: "abc" }]],
  ]);
}

describe("catalog input transaction", () => {
  it("writes the complete snapshot with stable bytes on repeated imports", () => {
    const dir = folder();
    saveInputs(dir, inputs());
    const snapshot = () =>
      readdirSync(dir)
        .sort()
        .map((name) => readFileSync(join(dir, name), "utf8"));
    const first = snapshot();
    expect(first).toHaveLength(5);
    saveInputs(dir, inputs());
    expect(snapshot()).toEqual(first);
  });

  it("keeps all previous files when the final feed loses an ID despite growing", () => {
    const dir = folder();
    saveInputs(dir, inputs());
    const original = readFileSync(join(dir, file), "utf8");
    const next = inputs();
    next.set(file, { ...JSON.parse(original), changed: true });
    next.set("lorcast-input.json", [{ id: "def" }, { id: "ghi" }]);
    expect(() => saveInputs(dir, next)).toThrow("lost 1 IDs");
    expect(readFileSync(join(dir, file), "utf8")).toBe(original);
  });

  it("rejects a missing locale, missing group and duplicate printing before installing anything", () => {
    const dir = folder();
    const missing = inputs();
    missing.delete("ravensburger-input-it.json");
    expect(() => saveInputs(dir, missing)).toThrow("Missing card_sets");
    expect(() =>
      saveInputs(dir, inputs().set(file, { card_sets: [{ id: "s" }], cards: {} })),
    ).toThrow("Missing actions");
    expect(() =>
      saveInputs(dir, inputs().set("lorcast-input.json", [{ id: "a" }, { id: "a" }])),
    ).toThrow("Duplicate id");
    expect(readdirSync(dir)).toEqual([]);
  });
});

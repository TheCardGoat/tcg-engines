import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalCards } from "./definitions.ts";
import { officialGameplayCards } from "./official.ts";

describe("canonical card files", () => {
  it("names definitions and their tests for the canonical card", () => {
    const byId = new Map(officialGameplayCards.map((card) => [card.id, card]));
    const names = canonicalCards.map((definition) =>
      byId
        .get(definition.id)
        .name.toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
    );
    expect(new Set(names).size).toBe(canonicalCards.length);
    const allFiles = readdirSync(new URL("./cards/", import.meta.url));
    const files = allFiles.filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"));
    expect(new Set(files)).toEqual(new Set(names.map((name) => `${name}.ts`)));
    for (const test of allFiles.filter((file) => file.endsWith(".test.ts"))) {
      expect(files).toContain(test.replace(/\.test\.ts$/, ".ts"));
    }
  });
});

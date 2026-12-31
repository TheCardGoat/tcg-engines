import { expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { getAllCardsByIdSync } from "../../src/cards/sync";
import { allPrintings, getPrinting, allSets } from "../../src/data";
import { getLorcanaSetReleaseDate, resolveLorcanaSetId } from "../../src/utils/set-releases";
import { lorcanaCardImageUrl, lorcanaPrintingImageUrl } from "../../src/utils/project-images";
import { projectImageGroups } from "./project-images";

test("the project index distinguishes a missing language, printing, and crop", () => {
  const dir = mkdtempSync(join(tmpdir(), "lorcana-index-"));
  try {
    const face = { id: "sheet-4a", set: "set3", cardNumber: 4, collectorNumber: "4a" };
    expect(projectImageGroups(dir, [face])).toEqual({});
    expect(() => projectImageGroups(dir, [face, { ...face, id: "another" }])).toThrow(
      "duplicate image",
    );
    expect(() => projectImageGroups(dir, [{ ...face, collectorNumber: "../bad" }])).toThrow(
      "Invalid image path",
    );
    mkdirSync(join(dir, "EN/003"), { recursive: true });
    const file = join(dir, "EN/003/04a.webp");
    writeFileSync(file, "not a WebP image");
    expect(() => projectImageGroups(dir, [face])).toThrow("Invalid WebP");
    // Exercise the file length and container guard independently of decoding.
    const header = Buffer.alloc(24);
    header.write("RIFF");
    header.write("WEBPVP8L", 8);
    writeFileSync(file, header);
    expect(() => projectImageGroups(dir, [face])).toThrow("Invalid WebP");
    header.writeUInt32LE(16, 4);
    writeFileSync(file, header);
    expect(projectImageGroups(dir, [face])).toEqual({ "EN/full": ["003/04a"] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("regional editions of promo 26 retain the printed number and the exact localized face", () => {
  const first = getPrinting("set7-p2-026-promo"),
    second = getPrinting("set7-p2-026-promo-2");
  if (!first || !second) throw new Error("Missing regional promo");
  expect([first.cardNumber, second.cardNumber]).toEqual([26, 26]);
  expect(lorcanaPrintingImageUrl(first, "en-US")).toEndWith("/EN/P02/026_1433.webp");
  expect(lorcanaPrintingImageUrl(second, "en-GB")).toEndWith("/EN/P02/026_1663.webp");
  for (const language of ["DE", "FR", "IT"]) {
    expect(lorcanaPrintingImageUrl(first, language)).toEndWith("/" + language + "/P02/026.webp");
    expect(lorcanaPrintingImageUrl(second, language)).toBeUndefined();
  }
});

test("definition and printing lookups agree across all languages with unique full images", () => {
  const cards = getAllCardsByIdSync();
  for (const lang of ["en-US", "fr-FR", "de-DE", "it-IT"]) {
    const found = new Set<string>();
    for (const p of allPrintings) {
      const src = lorcanaPrintingImageUrl(p, lang);
      expect(lorcanaCardImageUrl(cards[p.gameCardId], lang)).toBe(src);
      if (!src) continue;
      expect(found.has(src)).toBe(false);
      found.add(src);
    }
    expect(found.size).toBeGreaterThan(0);
  }
});

test("each new main set has a reviewed release date and resolves by ID and printed code", () => {
  for (const set of allSets) {
    expect(getLorcanaSetReleaseDate(set.id)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(resolveLorcanaSetId(set.id)).toBe(set.id);
    expect(resolveLorcanaSetId(set.code)).toBe(set.id);
  }
  expect(resolveLorcanaSetId("011")).toBe("set11");
  expect(resolveLorcanaSetId("constructor")).toBeUndefined();
});

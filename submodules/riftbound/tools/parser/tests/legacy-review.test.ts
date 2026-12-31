import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { reviewLegacy } from "../review/check-legacy.ts";
import { legacyPreviews } from "../../../packages/cards/src/gameplay/legacy-printings.ts";
import { catalogFromSnapshot } from "../src/index.ts";
import fixture from "./fixtures/gallery-snapshot.json" with { type: "json" };

function snapshot(previewCards: unknown[] = []) {
  const payload = {
    ...fixture.payload,
    announcedSets: [{ id: "LGC", name: "Legacy", collectorNumberMax: 239 }],
    previewCards,
    reportedTotal: fixture.payload.cards.length + previewCards.length,
  };
  return {
    ...fixture,
    fetchedAt: "2026-12-21T08:00:00Z",
    payload,
    sha256: createHash("sha256").update(JSON.stringify(payload)).digest("hex"),
  };
}

const snapper = {
  ...fixture.payload.cards[0],
  id: "lgc-041-239",
  publicCode: "LGC-041/239",
  set: { value: { id: "LGC", label: "Legacy" } },
  collectorNumber: 41,
  name: "Scaled Snapper",
  domain: { values: [{ id: "calm", label: "Calm" }] },
  tags: { tags: ["Ionia"] },
  energy: { value: { id: 5, label: "5" } },
  power: { value: { id: 1, label: "1" } },
  might: { value: { id: 4, label: "4" } },
};

describe("Legacy reveal review", () => {
  it("keeps the publisher evidence out of an empty gallery and the active catalog", () => {
    expect(reviewLegacy(fixture)).toBeNull();
    const report = reviewLegacy(snapshot())!;
    expect(report).toMatchObject({ revealed: 10, inGallery: 0, collectorNumberMax: 239 });
    expect(report.printings).toHaveLength(19);
    expect(report.printings.every((row) => row.status === "awaiting-gallery" && !row.gallery)).toBe(
      true,
    );
    expect(report.printings.map((row) => row.number)).toEqual([
      "029",
      "041",
      "056",
      "095",
      "135",
      "171",
      "205",
      "214",
      "223",
      "239",
      "252",
      "R01a",
      "R02a",
      "R03a",
      "R04a",
      "R05a",
      "R06a",
      "T06",
      "T07",
    ]);
    expect(legacyPreviews.find((c) => c.name === "Mad Chemist")?.numbers).toEqual(["205", "252"]);
    expect(legacyPreviews.find((c) => c.name === "Scrap")?.numbers).toEqual(["T06", "T07"]);
    expect(legacyPreviews.find((c) => c.name === "Piltovan Demolisher")).toMatchObject({
      cardType: "gear unit",
      energy: 13,
      might: 13,
    });
    expect(legacyPreviews.filter((c) => c.cardType === "basic rune")).toHaveLength(6);
  });

  it("compares the printed facts and retains both versions of a discrepancy for review", () => {
    const raw = snapshot([snapper]);
    const review = reviewLegacy(raw)!;
    expect(review).toMatchObject({ revealed: 10, inGallery: 1 });
    expect(review.printings.find((row) => row.number === "041")).toMatchObject({
      status: "preview-match",
      changed: [],
      gallery: { canonicalId: snapper.id },
    });
    expect(catalogFromSnapshot(raw).cards).toEqual(catalogFromSnapshot(fixture).cards);
    const changed = { ...snapper, name: "Other", might: { value: { id: 5, label: "5" } } };
    const conflict = reviewLegacy(snapshot([changed]))!.printings.find(
      (row) => row.number === "041",
    );
    expect(conflict).toMatchObject({
      status: "preview-conflict",
      changed: ["name", "might"],
      preview: { name: "Scaled Snapper", might: 4 },
      gallery: { name: "Other", might: 5 },
    });
  });

  it("queues newly observed printings without inventing behavior or counting token and rune numbers as base slots", () => {
    const raw = [
      { ...snapper, id: "lgc-001-239", publicCode: "LGC-001/239", collectorNumber: 1 },
      { ...snapper, id: "lgc-t01", publicCode: "LGC-T01", collectorNumber: 1 },
      { ...snapper, id: "lgc-r01", publicCode: "LGC-R01", collectorNumber: 1 },
      { ...snapper, id: "lgc-041a-239", publicCode: "LGC-041a/239" },
    ];
    const report = reviewLegacy(snapshot(raw))!;
    expect(report).toMatchObject({ revealed: 11, inGallery: 1 });
    expect(report.printings.filter((r) => r.status === "new-preview")).toHaveLength(4);
    expect(JSON.stringify(report)).not.toContain('"behavior"');
    expect(reviewLegacy(snapshot([...raw].reverse()))).toEqual(report);
  });

  it("checks official provenance, the payload checksum, literal printing codes and duplicates", () => {
    const raw = snapshot([snapper]);
    expect(() => reviewLegacy({ ...raw, fetchedAt: "2027-01-22T00:00:00Z" })).toThrow(
      "Inconsistent",
    );
    expect(() =>
      reviewLegacy(snapshot([{ ...snapper, publicCode: "LGC-000/239", collectorNumber: 0 }])),
    ).toThrow("printing");
    expect(() => reviewLegacy({ ...raw, sourceUrl: "https://example.com/" })).toThrow(
      "official English",
    );
    expect(() => reviewLegacy({ ...raw, locale: "fr-FR" })).toThrow("official English");
    expect(() => reviewLegacy({ ...raw, sha256: "0".repeat(64) })).toThrow("SHA-256");
    expect(() => reviewLegacy(snapshot([snapper, { ...snapper, id: "lgc-other" }]))).toThrow(
      "duplicate",
    );
    expect(() => reviewLegacy(snapshot([{ ...snapper, collectorNumber: 42 }]))).toThrow("printing");
    expect(() => reviewLegacy(snapshot([{ ...snapper, publicCode: "LGC-041/219" }]))).toThrow(
      "printing",
    );
  });

  it("detects edits to display text without exporting the text or the image URL", () => {
    const updated = {
      ...snapper,
      text: { richText: { type: "html", body: "<p>Revised fixture</p>" } },
    };
    const entry = (card: typeof snapper) =>
      reviewLegacy(snapshot([card]))!.printings.find((row) => row.number === "041")!.gallery!;
    const first = entry(snapper);
    const revised = entry(updated);
    expect(revised.sha256).not.toEqual(first.sha256);
    expect(JSON.stringify(revised)).not.toContain("Revised fixture");
    expect(JSON.stringify(revised)).not.toContain(snapper.cardImage.url);
  });
});

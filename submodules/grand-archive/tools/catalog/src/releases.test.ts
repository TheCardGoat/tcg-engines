import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { applyIndexErrata, readReleaseInputs } from "./releases.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const { base, candidate } = await readReleaseInputs(root);

describe("Grand Archive Index update", () => {
  it("verifies the live vocabulary and separates current rulings from new art", () => {
    const active = applyIndexErrata(base, candidate);
    expect(active.provenance).toEqual(base.provenance);
    const samePayload = base.provenance?.sha256 === candidate.provenance?.sha256;
    expect(active.rulesProvenance).toEqual(samePayload ? undefined : candidate.provenance);
    expect(active.cards.map((c) => c.canonicalId)).toEqual(base.cards.map((c) => c.canonicalId));
    expect(active.cards.every((c, i) => c.printings === base.cards[i]!.printings)).toBe(true);
    expect(active.cards.find((c) => c.slug === "clarent-reimagined")).toMatchObject({
      memoryCost: 1,
      cost: { type: "memory", value: "1" },
    });
    expect(active.cards.find((c) => c.slug === "baleful-oblation")?.speed).toBe("fast");
    expect(active.cards.find((c) => c.slug === "malevolent-vow")?.speed).toBe("slow");
    expect(
      candidate.cards.find((c) => c.slug === "dielectric-prelate")?.legality?.DRAFT,
    ).toBeNull();
    expect(candidate.cards.find((c) => c.slug === "skyward-requiem")).toMatchObject({
      cost: { type: "aria", value: "1" },
      types: ["UNLOCKABLE", "ACTION"],
    });
  });
  it("is a no-op when the reviewed Index has been fully released", () => {
    if (!candidate.provenance) throw new Error("Missing Index provenance");
    expect(applyIndexErrata(candidate, candidate)).toBe(candidate);
    const fetchedAt = new Date(Date.parse(candidate.provenance.fetchedAt) + 3600000).toISOString();
    const refetch = { ...candidate, provenance: { ...candidate.provenance, fetchedAt } };
    expect(applyIndexErrata(candidate, refetch)).toBe(candidate);
  });
  it("rejects missing dates and older sources even when the identities agree", () => {
    if (!base.provenance) throw new Error("Missing Index provenance");
    for (const fetchedAt of ["not-a-timestamp", "1970-01-01T00:00:00.000Z"]) {
      const older = {
        ...base,
        provenance: { ...base.provenance, fetchedAt, sha256: "e".repeat(64) },
      };
      expect(() => applyIndexErrata(base, older)).toThrow(/timestamp|predates/iu);
    }
  });
  it("rejects removals and reassignment of a released image", () => {
    const old = base.cards[0]!;
    const proposed = candidate.cards.find((c) => c.canonicalId === old.canonicalId)!;
    const one = { ...base, cards: [old] };
    if (!candidate.provenance) throw new Error("Missing Index provenance");
    const next = { ...candidate, provenance: { ...candidate.provenance, sha256: "b".repeat(64) } };
    expect(() => applyIndexErrata(one, { ...next, cards: [] })).toThrow("identity changed");
    const replacement = {
      ...proposed,
      printings: proposed.printings.map((p) => ({
        ...p,
        imageUrl: "https://example.invalid/reassigned",
      })),
    };
    expect(() => applyIndexErrata(one, { ...next, cards: [replacement] })).toThrow(
      "Released art changed",
    );
  });
});

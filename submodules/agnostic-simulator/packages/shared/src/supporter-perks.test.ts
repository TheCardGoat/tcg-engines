import { describe, expect, it } from "bun:test";
import { getEnabledFeatures } from "./auth/features";
import {
  SUPPORTER_PERK_TIERS,
  replayRetentionDaysForTier,
  getCosmeticProgressMultiplier,
  getEventTicketMultiplier,
  getPatronGrantInkmarks,
  getSupporterPerks,
  normalizeSupporterPerkTier,
  replayRetentionExpiryAt,
} from "./supporter-perks.js";

describe("supporter perk config", () => {
  it("returns no paid perks for free or unknown tiers", () => {
    expect(getSupporterPerks("free")).toBeNull();
    expect(getSupporterPerks("bot")).toBeNull();
    expect(getPatronGrantInkmarks("free")).toBe(0);
    expect(getCosmeticProgressMultiplier("free")).toBe(1);
    expect(getEventTicketMultiplier("free")).toBe(1);
  });

  it("maps active perk tiers to the configured perk tiers", () => {
    expect(normalizeSupporterPerkTier("tier1")).toBeNull();
    expect(normalizeSupporterPerkTier("tier2")).toBe("tier2");
    expect(normalizeSupporterPerkTier("tier3")).toBe("tier3");
    expect(normalizeSupporterPerkTier("tier4")).toBe("tier4");
    expect(normalizeSupporterPerkTier("tier5")).toBeNull();
    expect(normalizeSupporterPerkTier("tier6")).toBeNull();
  });

  it("keeps replay history and event rewards equal while tiers change cosmetic points", () => {
    for (const tier of ["free", ...SUPPORTER_PERK_TIERS, null, "unknown"]) {
      expect(replayRetentionDaysForTier(tier)).toBe(90);
      expect(getEventTicketMultiplier(tier)).toBe(1);
      expect(getSupporterPerks(tier)?.allAlternateArts ?? false).toBe(false);
    }
    expect(getEnabledFeatures(null)).toEqual(new Set(["enchantedArt"]));
    expect(SUPPORTER_PERK_TIERS.map(getCosmeticProgressMultiplier)).toEqual([2, 3, 5]);
    expect(SUPPORTER_PERK_TIERS.map(getPatronGrantInkmarks)).toEqual([50, 100, 150]);
  });

  it("guarantees a full day after publication without shortening paid retention", () => {
    const completed = new Date("2026-09-01T12:00:00.000Z");
    expect(replayRetentionExpiryAt(completed, 1).toISOString()).toBe("2026-09-02T12:00:00.000Z");
    expect(
      replayRetentionExpiryAt(completed, 1, new Date("2026-09-02T11:00:00.000Z")).toISOString(),
    ).toBe("2026-09-03T11:00:00.000Z");
    expect(replayRetentionExpiryAt(completed, 90, new Date("2026-09-02T11:00:00.000Z"))).toEqual(
      new Date("2026-11-30T12:00:00.000Z"),
    );
  });
});

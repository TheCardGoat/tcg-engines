import { describe, expect, it } from "bun:test";
import { getEnabledFeatures, hasFeature } from "./features";

describe("free platform features", () => {
  it("allows every feature without a subscription", () => {
    expect(hasFeature(null, "adFree")).toBe(true);
    expect(hasFeature(null, "enchantedArt")).toBe(true);
    expect(getEnabledFeatures(null)).toEqual(new Set(["adFree", "enchantedArt"]));
  });
});

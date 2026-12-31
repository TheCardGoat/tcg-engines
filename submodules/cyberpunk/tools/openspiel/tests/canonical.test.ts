import { describe, expect, it } from "vitest";
import { assignSlots, canonicalSlot, fnv1a } from "@tcg/cyberpunk-engine";
import { ACTION_SPACE_SIZE } from "@tcg/cyberpunk-engine";

const slotWithin = (slots: readonly number[], space: number): boolean =>
  slots.every((slot) => slot < space);

describe("canonical action encoding", () => {
  it("hashes deterministically", () => {
    expect(fnv1a("passPhase")).toBe(fnv1a("passPhase"));
    expect(fnv1a("passPhase")).not.toBe(fnv1a("playCard"));
  });

  it("maps canonical strings into the action space", () => {
    const slot = canonicalSlot("playCard;card=x@field", ACTION_SPACE_SIZE);
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(slot).toBeLessThan(ACTION_SPACE_SIZE);
    expect(canonicalSlot("playCard;card=x@field", ACTION_SPACE_SIZE)).toBe(slot);
  });

  it("deduplicates identical canonicals inside one legal set", () => {
    const canonicals = ["passPhase", "passPhase", "mulligan", "passPhase"];
    const { slots, byCanonical } = assignSlots(canonicals, ACTION_SPACE_SIZE);
    expect(slots).toEqual([slots[0], slots[0], slots[2], slots[0]]);
    expect(byCanonical.size).toBe(2);
    expect(new Set(slots).size).toBe(2);
  });

  it("probes past collisions without clobbering earlier claims", () => {
    const space = 8;
    const { slots } = assignSlots(["a", "b", "c", "d", "e"], space);
    expect(new Set(slots).size).toBe(5);
    for (const slot of slots) expect(slot).toBeGreaterThanOrEqual(0);
    expect(slotWithin(slots, space)).toBe(true);
  });

  it("keeps earlier claims stable when later items probe past them", () => {
    const space = 16;
    const first = assignSlots(["a", "b"], space);
    const second = assignSlots(["a", "b", "c"], space);
    expect(second.slots[0]).toBe(first.slots[0]);
    expect(second.slots[1]).toBe(first.slots[1]);
    expect(second.slots[2]).not.toBe(first.slots[0]);
    expect(second.slots[2]).not.toBe(first.slots[1]);
  });
});

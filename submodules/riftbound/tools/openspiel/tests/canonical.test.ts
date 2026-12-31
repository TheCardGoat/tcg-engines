import { describe, expect, it } from "vitest";
import { assignSlots, canonicalAction, canonicalSlot, fnv1a } from "../src/canonical.ts";
import { riftboundAdapter } from "../src/riftbound-adapter.ts";
import { tinyDeck } from "./fixtures.ts";

describe("canonical action encoding", () => {
  it("hashes deterministically", () => {
    expect(fnv1a("pass")).toBe(fnv1a("pass"));
    expect(fnv1a("pass")).not.toBe(fnv1a("endTurn"));
  });

  it("assigns stable slots with deterministic collision probing", () => {
    const canonicals = ["a", "b", "c"];
    const first = assignSlots(canonicals, 8);
    const second = assignSlots(canonicals, 8);
    expect(first.slots).toEqual(second.slots);
    for (const slot of first.slots) expect(slot).toBeGreaterThanOrEqual(0);
    for (const slot of first.slots) expect(slot).toBeLessThan(8);
    expect(new Set(first.slots).size).toBe(3);
  });

  it("maps identical canonical strings to one slot and dedupes legal entries", () => {
    const adapter = riftboundAdapter();
    adapter.create("s1", { decks: [tinyDeck], test: true, seed: 3 });
    const legal = adapter.legal("s1");
    const canonicals = legal.map((entry) => entry.canonical);
    expect(new Set(canonicals).size).toBe(canonicals.length);
    for (const entry of legal) expect(entry.slot).toBe(canonicalSlot(entry.canonical, 65536));
    adapter.drop("s1");
  });

  it("keeps the same slot for the same semantic move in cloned games", () => {
    const adapter = riftboundAdapter();
    adapter.create("base", { decks: [tinyDeck], test: true, seed: 9 });
    adapter.create("mirror", { decks: [tinyDeck], test: true, seed: 9 });
    const legal = adapter.legal("base");
    const mirror = adapter.legal("mirror");
    const canonicalToSlot = new Map(mirror.map((entry) => [entry.canonical, entry.slot]));
    for (const entry of legal) expect(canonicalToSlot.get(entry.canonical)).toBe(entry.slot);
    adapter.drop("base");
    adapter.drop("mirror");
  });

  it("serializes a real action without payment minutiae", () => {
    const adapter = riftboundAdapter();
    adapter.create("s2", { decks: [tinyDeck], test: true, seed: 3 });
    const legal = adapter.legal("s2");
    // Drive some steps so plays and resources appear.
    let steps = 0;
    while (steps < 60) {
      const entries = adapter.legal("s2");
      if (!entries.length) break;
      adapter.apply("s2", entries[0].slot);
      steps++;
    }
    const entries = adapter.legal("s2");
    for (const entry of [...entries, ...legal]) {
      expect(entry.canonical).not.toMatch(/costs=/);
      expect(entry.canonical).not.toMatch(/energyPayment/);
    }
    expect(canonicalAction(adapter.peek("s2"), { type: "pass" })).toBe("pass");
    adapter.drop("s2");
  });
});

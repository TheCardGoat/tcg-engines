import { describe, expect, it } from "bun:test";
import { stateVersionFromSnapshot } from "./snapshot-version.js";

describe("stateVersionFromSnapshot", () => {
  it("uses the authoritative version emitted by each supported server engine", () => {
    expect(stateVersionFromSnapshot({ state: { ctx: { _stateID: 3 } } })).toBe(3);
    expect(stateVersionFromSnapshot({ state: { ctx: { stateID: 4 } } })).toBe(4);
    expect(stateVersionFromSnapshot({ state: { stateID: 5 } })).toBe(5);
    expect(stateVersionFromSnapshot({ state: { stateVersion: 0 } })).toBe(0);
    expect(stateVersionFromSnapshot({ state: { stateVersion: 6 } })).toBe(6);
    expect(
      stateVersionFromSnapshot({
        state: { gameSlug: "naruto", stateVersion: 6, state: { turn: 1 } },
      }),
    ).toBe(6);
  });

  it("preserves the existing engine version precedence", () => {
    expect(
      stateVersionFromSnapshot({
        state: {
          ctx: { _stateID: 7, stateID: 8 },
          stateID: 9,
          stateVersion: 10,
        },
      }),
    ).toBe(7);
  });

  it("rejects snapshots that cannot safely participate in CAS ordering", () => {
    expect(() => stateVersionFromSnapshot({ state: { stateID: -1 } })).toThrow(
      "no valid state version",
    );
    expect(() => stateVersionFromSnapshot({ state: {} })).toThrow("no valid state version");
    for (const stateVersion of [-1, 1.5, "1", Number.NaN]) {
      expect(() => stateVersionFromSnapshot({ state: { stateVersion } })).toThrow(
        "no valid state version",
      );
    }
  });
});

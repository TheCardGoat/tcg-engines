import { describe, expect, it } from "bun:test";

import { isScrolledNearBottom, shouldAutoScrollOnNewRows } from "./event-log-scroll.js";

describe("event log scroll", () => {
  it("treats nearby bottom positions as pinned", () => {
    expect(
      isScrolledNearBottom({
        scrollHeight: 1000,
        scrollTop: 776,
        clientHeight: 200,
      }),
    ).toBe(true);
  });

  it("keeps a reader's position outside the threshold", () => {
    const metrics = { scrollHeight: 1000, scrollTop: 775, clientHeight: 200 };
    expect(isScrolledNearBottom(metrics)).toBe(false);
    expect(isScrolledNearBottom(metrics, 25)).toBe(true);
  });

  it("follows the first row and later additions", () => {
    expect(shouldAutoScrollOnNewRows(["a"], [])).toBe(true);
    expect(shouldAutoScrollOnNewRows(["a", "b"], ["a"])).toBe(true);
  });

  it("ignores rerenders, reordering and removal of rows", () => {
    const previous = ["a", "b"];
    expect(shouldAutoScrollOnNewRows(["a", "b"], previous)).toBe(false);
    expect(shouldAutoScrollOnNewRows(["b", "a"], previous)).toBe(false);
    expect(shouldAutoScrollOnNewRows(["a"], previous)).toBe(false);
    expect(shouldAutoScrollOnNewRows([], previous)).toBe(false);
  });

  it("follows a new row when the oldest row falls out of the log", () => {
    expect(shouldAutoScrollOnNewRows(["b", "c"], ["a", "b"])).toBe(true);
  });
});

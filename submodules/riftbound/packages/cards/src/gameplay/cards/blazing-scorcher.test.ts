import { describe, it } from "vitest";
import { expectAccelerate } from "../testing/keywords.ts";

describe("Blazing Scorcher", () => {
  it("enters ready only when its Accelerate cost is paid", () => {
    expectAccelerate("ogn-001-298", 5);
  });
});

import { describe, it } from "vitest";
import { expectAccelerate } from "../testing/keywords.ts";

describe("Legion Rearguard", () => {
  it("enters ready only when its Accelerate cost is paid", () => {
    expectAccelerate("ogn-010-298", 2);
  });
});

import { describe, it } from "vitest";
import { expectSealAddsPower } from "../testing/seal.ts";

describe("Seal of Discord", () => {
  it("exhausts to add chaos Power", () => {
    expectSealAddsPower("ogn-204-298", "chaos");
  });
});

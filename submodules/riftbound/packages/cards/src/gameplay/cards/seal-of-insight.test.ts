import { describe, it } from "vitest";
import { expectSealAddsPower } from "../testing/seal.ts";

describe("Seal of Insight", () => {
  it("exhausts to add mind Power", () => {
    expectSealAddsPower("ogn-120-298", "mind");
  });
});

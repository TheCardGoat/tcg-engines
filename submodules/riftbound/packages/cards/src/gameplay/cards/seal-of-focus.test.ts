import { describe, it } from "vitest";
import { expectSealAddsPower } from "../testing/seal.ts";

describe("Seal of Focus", () => {
  it("exhausts to add calm Power", () => {
    expectSealAddsPower("ogn-081-298", "calm");
  });
});

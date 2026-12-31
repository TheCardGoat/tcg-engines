import { describe, it } from "vitest";
import { expectSealAddsPower } from "../testing/seal.ts";

describe("Seal of Unity", () => {
  it("exhausts to add Order Power", () => {
    expectSealAddsPower("ogn-245-298", "order");
  });
});

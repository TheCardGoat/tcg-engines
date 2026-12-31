import { describe, it } from "vitest";
import { expectSealAddsPower } from "../testing/seal.ts";

describe("Seal of Rage", () => {
  it("exhausts to add fury Power", () => {
    expectSealAddsPower("ogn-040-298", "fury");
  });
});

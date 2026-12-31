import { describe, it } from "vitest";
import { expectSealAddsPower } from "../testing/seal.ts";

describe("Seal of Strength", () => {
  it("exhausts to add Body Power", () => {
    expectSealAddsPower("ogn-163-298", "body");
  });
});

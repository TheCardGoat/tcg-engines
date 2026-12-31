import { describe, it } from "vitest";
import { expectDeflectPayment } from "../testing/keywords.ts";

describe("Pouty Poro", () => {
  it("requires extra Power for an enemy spell to target it", () => {
    expectDeflectPayment("ogn-013-298");
  });
});

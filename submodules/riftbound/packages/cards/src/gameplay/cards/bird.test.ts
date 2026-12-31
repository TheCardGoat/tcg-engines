import { describe, it } from "vitest";
import { expectDeflectPayment } from "../testing/keywords.ts";

describe("Bird", () => {
  it("requires extra Power for an enemy spell to target it", () => {
    expectDeflectPayment("unl-t02");
  });
});

import { describe, it } from "vitest";
import { expectBasicRuneToProvideResources } from "../testing/basic-rune.ts";

describe("Order Rune", () => {
  it("provides Energy and order Power through rune actions", () => {
    expectBasicRuneToProvideResources("ogn-214-298", "order");
  });
});

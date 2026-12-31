import { describe, it } from "vitest";
import { expectBasicRuneToProvideResources } from "../testing/basic-rune.ts";

describe("Chaos Rune", () => {
  it("provides Energy and chaos Power through rune actions", () => {
    expectBasicRuneToProvideResources("ogn-166-298", "chaos");
  });
});

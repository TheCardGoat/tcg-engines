import { describe, it } from "vitest";
import { expectBasicRuneToProvideResources } from "../testing/basic-rune.ts";

describe("Mind Rune", () => {
  it("provides Energy and mind Power through rune actions", () => {
    expectBasicRuneToProvideResources("ogn-089-298", "mind");
  });
});

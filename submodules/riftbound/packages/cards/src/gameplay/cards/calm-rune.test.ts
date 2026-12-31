import { describe, it } from "vitest";
import { expectBasicRuneToProvideResources } from "../testing/basic-rune.ts";

describe("Calm Rune", () => {
  it("provides Energy and calm Power through rune actions", () => {
    expectBasicRuneToProvideResources("ogn-042-298", "calm");
  });
});

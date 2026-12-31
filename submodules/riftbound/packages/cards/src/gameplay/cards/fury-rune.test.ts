import { describe, it } from "vitest";
import { expectBasicRuneToProvideResources } from "../testing/basic-rune.ts";

describe("Fury Rune", () => {
  it("provides Energy and fury Power through rune actions", () => {
    expectBasicRuneToProvideResources("ogn-007-298", "fury");
  });
});

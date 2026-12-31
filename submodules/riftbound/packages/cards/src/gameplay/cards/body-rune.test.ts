import { describe, it } from "vitest";
import { expectBasicRuneToProvideResources } from "../testing/basic-rune.ts";

describe("Body Rune", () => {
  it("provides Energy and body Power through rune actions", () => {
    expectBasicRuneToProvideResources("ogn-126-298", "body");
  });
});

import { describe, it } from "vitest";
import { expectBirdDeathknell } from "../testing/bird-deathknell.ts";

describe("Hunting Dog", () => {
  it("plays a Bird with Deflect when it dies", () => {
    expectBirdDeathknell("rad-119-167");
  });
});

import { describe, it } from "vitest";
import { expectBirdDeathknell } from "../testing/bird-deathknell.ts";

describe("Carrion Dredger", () => {
  it("plays a Bird with Deflect when it dies", () => {
    expectBirdDeathknell("unl-153-219");
  });
});

import { describe, it } from "vitest";
import { expectAccelerate, expectCombatMightKeyword } from "../testing/keywords.ts";

describe("Sharkling", () => {
  it("can pay Accelerate to enter ready", () => expectAccelerate("unl-006-219", 3));
  it("gains Assault while attacking", () => expectCombatMightKeyword("unl-006-219", "assault", 4));
});

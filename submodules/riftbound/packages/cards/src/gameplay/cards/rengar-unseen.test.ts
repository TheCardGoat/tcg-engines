import { describe, it } from "vitest";
import {
  expectAccelerate,
  expectCombatMightKeyword,
  expectDeflectPayment,
} from "../testing/keywords.ts";
import { expectGankingMovement } from "../testing/ganking.ts";

describe("Rengar, Unseen", () => {
  it("can pay Accelerate to enter ready", () =>
    expectAccelerate("unl-024-219", 4, "ogn-007-298", 1));
  it("gains Assault while attacking", () => expectCombatMightKeyword("unl-024-219", "assault", 2));
  it("requires the opposing player to pay for Deflect", () => expectDeflectPayment("unl-024-219"));
  it("can move between battlefields", () => expectGankingMovement("unl-024-219"));
});

import { describe, it } from "vitest";
import { expectHunt } from "../testing/hunt.ts";
import { expectGankingMovement } from "../testing/ganking.ts";
import { expectDeflectPayment } from "../testing/keywords.ts";
describe("Master Yi, Tempered", () => {
  it("gains two XP on conquer and hold", () => expectHunt("unl-113-219", 2));
  it("can move between battlefields at Level 6", () => expectGankingMovement("unl-113-219", 6));
  it("requires Deflect payment at Level 6", () => expectDeflectPayment("unl-113-219", 1, 6));
});

import { describe, it } from "vite-plus/test";
import { expectBlockerAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { tGozzo030 } from "./030-gozzo.ts";

/** @behavioral-proof complete */
describe("Gozzo (T-030)", () => {
  it("<Blocker> redirects an attack only while active", () => {
    expectBlockerAbility(tGozzo030);
  });
});

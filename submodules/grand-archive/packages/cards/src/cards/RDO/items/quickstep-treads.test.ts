import { describe } from "vitest";

import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { quickstepTreads } from "./quickstep-treads.ts";

/** @covers rZ6LEFqqIS-a1 */
describe("Quickstep Treads — entry draw", () => {
  proveOnEnterDraw({
    card: quickstepTreads,
    abilityId: "rZ6LEFqqIS-a1",
    cost: { kind: "memory", amount: 1 },
  });
});

import {
  proveOpposingActivationTax,
  provePantheonOpposingTax,
} from "../../../testing/opposing-activation-tax.ts";
/** @covers rZ6LEFqqIS-a2 */
describe("Quickstep Treads — class, distant and own-turn tax", () => {
  proveOpposingActivationTax(quickstepTreads, "distant");
});

describe("quickstepTreads — all Pantheon opponents", () => {
  provePantheonOpposingTax(quickstepTreads, "distant");
});

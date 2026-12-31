import { describe } from "vitest";
import { viridianProtectiveTrinket } from "./viridian-protective-trinket.ts";
import {
  proveOpposingActivationTax,
  provePantheonOpposingTax,
} from "../../../testing/opposing-activation-tax.ts";
/** @covers s3572j3oda-a1 */
describe("Viridian Protective Trinket — water tax during controller turn", () => {
  proveOpposingActivationTax(viridianProtectiveTrinket, "water");
});

describe("viridianProtectiveTrinket — all Pantheon opponents", () => {
  provePantheonOpposingTax(viridianProtectiveTrinket, "water");
});

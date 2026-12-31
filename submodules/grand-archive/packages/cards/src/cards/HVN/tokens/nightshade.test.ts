import { describe } from "vitest";
import { nightshade } from "./nightshade.ts";
import { provePhaseWitherTarget } from "../../../testing/phase-wither-target.ts";
/** @covers rzk3mjblse-a1 */
describe("Nightshade — recollection wither", () => provePhaseWitherTarget(nightshade, true));

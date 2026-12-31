import { describe } from "vitest";
import { proveTopFiveActivation } from "../../../testing/look-and-play.ts";
import { proveLookedCardActivation } from "../../../testing/optional-activation-remainder.ts";
import { tributeSinger } from "./tribute-singer.ts";

/** @covers ne6qXGbr4c-a1 */
proveTopFiveActivation(tributeSinger, "music");

describe("Tribute Singer — revealed cards and memory", () => {
  proveLookedCardActivation(tributeSinger);
});

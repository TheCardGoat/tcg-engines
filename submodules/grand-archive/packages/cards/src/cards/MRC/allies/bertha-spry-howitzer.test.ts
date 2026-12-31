import { describe } from "vitest";
import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { proveTopFiveActivation } from "../../../testing/look-and-play.ts";
import { proveLookedCardActivation } from "../../../testing/optional-activation-remainder.ts";
import { berthaSpryHowitzer } from "./bertha-spry-howitzer.ts";

/** @covers ki6fxxgmue-a1 */
describe("Bertha, Spry Howitzer — printed keywords", () => {
  proveKeywordGroup({
    card: berthaSpryHowitzer,
    keywords: [
      {
        name: "fast-activation",
      },
      {
        name: "ranged",
        value: 2,
      },
    ],
  });
});

/** @covers ki6fxxgmue-a2 */
proveTopFiveActivation(berthaSpryHowitzer, "Ranger");

describe("Bertha — level and class bonus", () => {
  proveLookedCardActivation(berthaSpryHowitzer);
});

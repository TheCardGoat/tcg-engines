import { describe } from "vitest";
import { sturdyDroid } from "./sturdy-droid.ts";
import { proveClassBonusVigor } from "../../../testing/class-bonus-vigor.ts";
/** @covers YOk6yLd7M0-a1 */
describe("sturdy-droid — Class Bonus Vigor", () => proveClassBonusVigor(sturdyDroid));

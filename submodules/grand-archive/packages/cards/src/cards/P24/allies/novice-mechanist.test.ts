import { describe } from "vitest";
import { proveFosterDrone } from "../../../testing/foster-drone.ts";
import { noviceMechanist } from "./novice-mechanist.ts";

/** @covers 22tk3ir1o0-a2 */
describe("noviceMechanist — On Foster", () => proveFosterDrone(noviceMechanist));

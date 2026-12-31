import { describe } from "vitest";
import { proveFosterDrone } from "../../../testing/foster-drone.ts";
import { cityProtector } from "./city-protector.ts";

/** @covers bqjdmthh88-a2 */
describe("cityProtector — On Foster", () => proveFosterDrone(cityProtector));

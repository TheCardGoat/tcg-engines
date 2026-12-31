import { provePowercellStats } from "../../../testing/powercell-scenario.ts";
import { overchargedDroid } from "./overcharged-droid.ts";

/** @covers hAAokl4hnU-a1 */
provePowercellStats(overchargedDroid, { minimum: 2, power: 2, life: 3, lifeBonus: 1 });

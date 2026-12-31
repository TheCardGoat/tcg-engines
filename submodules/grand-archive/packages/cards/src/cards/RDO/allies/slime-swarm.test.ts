import { describe } from "vitest";
import { slimeSwarm } from "./slime-swarm.ts";
import { babySlime } from "../tokens/baby-slime.ts";
import { proveSummonOnEnter } from "../../../testing/summon-on-enter.ts";
/** @covers 5adaqTUV0i-a1 */
describe("Slime Swarm — rested Baby Slime entry", () =>
  proveSummonOnEnter({
    card: slimeSwarm,
    token: babySlime,
    cost: 3,
    count: 2,
    abilityId: "5adaqTUV0i-a1",
    rested: true,
    classBonus: true,
  }));

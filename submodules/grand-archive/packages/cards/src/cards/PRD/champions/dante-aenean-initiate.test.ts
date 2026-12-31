import { describe } from "vitest";
import { proveChampionLineage } from "../../../testing/champion-lineage.ts";
import { danteAeneanInitiate } from "./dante-aenean-initiate.ts";
import { aeneanSwellingTides } from "../actions/aenean-swelling-tides.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { proveScavengeToHand } from "../../../testing/scavenge-to-hand.ts";

/** @covers 84YTQPTvar-a1 */
describe("Dante, Aenean Initiate — Lineage restriction", () => {
  proveChampionLineage({
    card: danteAeneanInitiate,
    lineageName: "Dante",
    level: 2,
    memoryCost: 2,
  });
});

/** @covers 84YTQPTvar-a2 */
proveScavengeToHand(danteAeneanInitiate, 10, aeneanSwellingTides, nascentBlast, "Dante");

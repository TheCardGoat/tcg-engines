import { describe } from "vitest";
import { lesserBoonOfTerritories } from "./lesser-boon-of-territories.ts";
import { proveBoonScavenge } from "../../../testing/boon-scavenge.ts";
import { entrenchedFortress } from "../../RDO/domains/entrenched-fortress.ts";
import { glacierRemnants } from "../../RDO/domains/glacier-remnants.ts";
/** @covers ZpM7gliLxm-a1 */
describe("Lesser Boon of Territories — scavenge", () =>
  proveBoonScavenge(lesserBoonOfTerritories, [entrenchedFortress, glacierRemnants]));

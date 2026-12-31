import { describe } from "vitest";
import { fulguriteCoordinator } from "./fulgurite-coordinator.ts";

import { proveSelfEntryCounters } from "../../../testing/self-entry-counters.ts";

/** @covers 7aZwqrfbzO-a1 */
describe("fulguriteCoordinator — entry counters", () => {
  proveSelfEntryCounters(fulguriteCoordinator, "static", 1);
});

import { proveGraveyardLinkedCounters } from "../../../testing/graveyard-linked-counters.ts";
/** @covers 7aZwqrfbzO-a2 */
proveGraveyardLinkedCounters(fulguriteCoordinator, "7aZwqrfbzO-a2", false, true);

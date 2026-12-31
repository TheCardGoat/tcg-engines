import { describe } from "vitest";
import { fatestoneOfProgress } from "./fatestone-of-progress.ts";
import { proveReserveFatestoneTransform } from "../../../testing/reserve-fatestone-transform.ts";
/** @covers 2sn7hlyrkw-a2 */
describe("fatestone-of-progress — reserve transform", () =>
  proveReserveFatestoneTransform(fatestoneOfProgress, "2sn7hlyrkw-a2", 4, false));

import { proveGuoJiaEntryQuest } from "../../../testing/guo-jia-entry-quest.ts";
/** @covers 2sn7hlyrkw-a1 */
describe("Fatestone of Progress — entry quest", () =>
  proveGuoJiaEntryQuest(fatestoneOfProgress, "2sn7hlyrkw-a1", false));

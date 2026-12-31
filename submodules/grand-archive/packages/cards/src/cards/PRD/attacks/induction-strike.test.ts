import { inductionStrike } from "./induction-strike.ts";
import { proveGraveyardLinkedCounters } from "../../../testing/graveyard-linked-counters.ts";
/** @covers WvWRLuPmDG-a1 */
proveGraveyardLinkedCounters(inductionStrike, "WvWRLuPmDG-a1", false, false);

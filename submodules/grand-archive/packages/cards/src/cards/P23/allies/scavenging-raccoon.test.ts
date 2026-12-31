import { scavengingRaccoon } from "./scavenging-raccoon.ts";
import { proveGraveyardBanishTrigger } from "../../../testing/single-graveyard.ts";

/** @covers fdt8ptrz1b-a1 */
proveGraveyardBanishTrigger(scavengingRaccoon, "on-enter");

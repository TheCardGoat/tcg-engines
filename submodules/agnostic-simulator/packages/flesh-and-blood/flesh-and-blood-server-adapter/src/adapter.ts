import type { GameAdapter } from "@tcg/shared/game-adapter";
import { fleshAndBloodApiAdapter } from "./api-adapter";
import {
  fleshAndBloodCreateServerEngine,
  fleshAndBloodExtractCardsMapsFromSnapshot,
  fleshAndBloodRestoreEngine,
  fleshAndBloodSerializeEngine,
} from "./engine-lifecycle.ts";
export * from "./api-adapter";

/** Full lifecycle is loaded only by engine hosts. */
export const fleshAndBloodServerAdapter: GameAdapter = {
  ...fleshAndBloodApiAdapter,
  createServerEngine: fleshAndBloodCreateServerEngine,
  serializeEngine: fleshAndBloodSerializeEngine,
  restoreEngine: fleshAndBloodRestoreEngine,
  extractCardsMapsFromSnapshot: fleshAndBloodExtractCardsMapsFromSnapshot,
};

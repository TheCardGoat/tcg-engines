import type { GameAdapter } from "@tcg/shared/game-adapter";
import { gundamApiAdapter } from "./api-adapter";
import {
  gundamCreateServerEngine,
  gundamExtractCardsMapsFromSnapshot,
  gundamRestoreEngine,
  gundamSerializeEngine,
} from "./gundam-engine-lifecycle.js";
export * from "./api-adapter";

/** Full lifecycle is loaded only by engine hosts. */
export const gundamServerAdapter: GameAdapter = {
  ...gundamApiAdapter,
  createServerEngine: gundamCreateServerEngine,
  serializeEngine: gundamSerializeEngine,
  restoreEngine: gundamRestoreEngine,
  extractCardsMapsFromSnapshot: gundamExtractCardsMapsFromSnapshot,
};

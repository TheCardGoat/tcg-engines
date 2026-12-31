import type { GameAdapter } from "@tcg/shared/game-adapter";
import { lorcanaApiAdapter } from "./api-adapter";
import {
  lorcanaCreateServerEngine,
  lorcanaExtractCardsMapsFromSnapshot,
  lorcanaRestoreEngine,
  lorcanaSerializeEngine,
} from "./lorcana-engine-lifecycle";
export * from "./api-adapter";

/** Full lifecycle is loaded only by engine hosts. */
export const lorcanaServerAdapter: GameAdapter = {
  ...lorcanaApiAdapter,
  // A single worker command can play several bot moves or build the final replay.
  // Each move must reach the replay history before the next one runs.
  persistBeforeReply: true,
  createServerEngine: lorcanaCreateServerEngine,
  serializeEngine: lorcanaSerializeEngine,
  restoreEngine: lorcanaRestoreEngine,
  extractCardsMapsFromSnapshot: lorcanaExtractCardsMapsFromSnapshot,
};

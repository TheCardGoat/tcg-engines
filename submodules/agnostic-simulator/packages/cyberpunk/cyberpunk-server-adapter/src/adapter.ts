import type { GameAdapter } from "@tcg/shared/game-adapter";
import { cyberpunkApiAdapter } from "./api-adapter";
import {
  cyberpunkCreateServerEngine,
  cyberpunkExtractCardsMapsFromSnapshot,
  cyberpunkRestoreEngine,
  cyberpunkSerializeEngine,
} from "./cyberpunk-engine-lifecycle";
export * from "./api-adapter";

/** Full lifecycle is loaded only by engine hosts. */
export const cyberpunkServerAdapter: GameAdapter = {
  ...cyberpunkApiAdapter,
  createServerEngine: cyberpunkCreateServerEngine,
  serializeEngine: cyberpunkSerializeEngine,
  restoreEngine: cyberpunkRestoreEngine,
  extractCardsMapsFromSnapshot: cyberpunkExtractCardsMapsFromSnapshot,
};

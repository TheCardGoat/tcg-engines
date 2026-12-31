import type { GameAdapter } from "@tcg/shared/game-adapter";
import { narutoApiAdapter } from "./api-adapter";
import {
  narutoCreateServerEngine,
  narutoExtractCardsMapsFromSnapshot,
  narutoRestoreEngine,
  narutoSerializeEngine,
} from "./engine";
export * from "./api-adapter";

/** Full lifecycle is loaded only by engine hosts. */
export const narutoServerAdapter: GameAdapter = {
  ...narutoApiAdapter,
  createServerEngine: narutoCreateServerEngine,
  serializeEngine: narutoSerializeEngine,
  restoreEngine: narutoRestoreEngine,
  extractCardsMapsFromSnapshot: narutoExtractCardsMapsFromSnapshot,
};

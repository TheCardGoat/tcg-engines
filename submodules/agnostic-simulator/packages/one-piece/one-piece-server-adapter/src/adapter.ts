import type { GameAdapter } from "@tcg/shared/game-adapter";
import { onePieceApiAdapter } from "./api-adapter";
import {
  onePieceCreateServerEngine,
  onePieceExtractCardsMapsFromSnapshot,
  onePieceRestoreEngine,
  onePieceSerializeEngine,
} from "./one-piece-engine-lifecycle";
export * from "./api-adapter";

/** Full lifecycle is loaded only by engine hosts. */
export const onePieceServerAdapter: GameAdapter = {
  ...onePieceApiAdapter,
  createServerEngine: onePieceCreateServerEngine,
  serializeEngine: onePieceSerializeEngine,
  restoreEngine: onePieceRestoreEngine,
  extractCardsMapsFromSnapshot: onePieceExtractCardsMapsFromSnapshot,
};

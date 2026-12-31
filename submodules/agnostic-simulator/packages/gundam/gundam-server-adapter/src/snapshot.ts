import type { CardsMaps } from "@tcg/shared/game-adapter";
import type { EngineSnapshot } from "@tcg/shared/game-engine";

export function gundamExtractCardsMapsFromSnapshot(snapshot: EngineSnapshot): CardsMaps {
  return snapshot.cardsMaps ?? { cardInstances: {}, owners: {} };
}

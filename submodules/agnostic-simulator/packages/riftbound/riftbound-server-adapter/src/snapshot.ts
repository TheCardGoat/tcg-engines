import type { CardsMaps } from "@tcg/shared/game-adapter";
import type { EngineSnapshot } from "@tcg/shared/game-engine";
export function extractRiftboundCardsMaps(snapshot: EngineSnapshot): CardsMaps {
  if (!snapshot.cardsMaps) throw new Error("Riftbound snapshot is missing cardsMaps.");
  return snapshot.cardsMaps;
}

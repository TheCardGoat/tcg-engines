import type { CardsMaps } from "@tcg/shared/game-adapter";
import type { EngineSnapshot } from "@tcg/shared/game-engine";

export function lorcanaExtractCardsMapsFromSnapshot(snapshot: EngineSnapshot): CardsMaps {
  return normalizeOptionalCardsMaps(snapshot.cardsMaps) ?? emptyCardsMaps();
}

export function emptyCardsMaps(): CardsMaps {
  return { cardInstances: {}, owners: {} };
}

export function normalizeOptionalCardsMaps(value: unknown): CardsMaps | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Partial<CardsMaps>;
  return {
    cardInstances:
      candidate.cardInstances && typeof candidate.cardInstances === "object"
        ? { ...candidate.cardInstances }
        : {},
    owners:
      candidate.owners && typeof candidate.owners === "object"
        ? Object.fromEntries(
            Object.entries(candidate.owners).map(([ownerId, instanceIds]) => [
              ownerId,
              Array.isArray(instanceIds) ? [...instanceIds] : [],
            ]),
          )
        : {},
  };
}

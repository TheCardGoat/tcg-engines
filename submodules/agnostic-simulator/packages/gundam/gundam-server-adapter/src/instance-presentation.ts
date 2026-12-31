import type { CardsMaps } from "@tcg/shared/game-adapter";

const ENGINE_INSTANCE_ZONE = /_(?:deck|resourceDeck)_/;

/** True when the id already uses the Gundam static-resources instance scheme. */
export function isGundamEngineInstanceId(instanceId: string): boolean {
  return ENGINE_INSTANCE_ZONE.test(instanceId);
}

/**
 * Rewrite platform instance ids (`owner-cardId-n`) onto the engine scheme
 * (`owner_deck|resourceDeck_definitionId_index`) so live/replay art lookup
 * matches minted zone cards. Already-reminted maps are preserved so restore
 * and a second remint do not drop presentation.
 */
export function remintGundamPresentation(
  platformMaps: CardsMaps,
): CardsMaps["presentation"] | undefined {
  const source = platformMaps.presentation?.printingIdByInstanceId;
  const setupSlots = platformMaps.presentation?.printingIdBySetupSlotByOwnerId;
  if (!source && !setupSlots) return undefined;

  const printingIdByInstanceId: Record<string, string> = {};
  if (source && !platformMaps.instanceSections) {
    Object.assign(printingIdByInstanceId, source);
  } else if (source) {
    const sections = platformMaps.instanceSections ?? {};
    for (const [playerId, ownerIds] of Object.entries(platformMaps.owners)) {
      const mainIds = ownerIds.filter((id) => sections[id] === "main");
      const resourceIds = ownerIds.filter((id) => sections[id] === "resource");
      assignEnginePrintings(
        mainIds,
        playerId,
        "deck",
        platformMaps.cardInstances,
        source,
        printingIdByInstanceId,
      );
      assignEnginePrintings(
        resourceIds,
        playerId,
        "resourceDeck",
        platformMaps.cardInstances,
        source,
        printingIdByInstanceId,
      );
    }
    for (const [instanceId, printingId] of Object.entries(source)) {
      if (
        isGundamEngineInstanceId(instanceId) &&
        printingIdByInstanceId[instanceId] === undefined
      ) {
        printingIdByInstanceId[instanceId] = printingId;
      }
    }
  }

  return {
    printingIdByInstanceId,
    ...(setupSlots ? { printingIdBySetupSlotByOwnerId: setupSlots } : {}),
  };
}

function assignEnginePrintings(
  platformIds: readonly string[],
  playerId: string,
  prefix: "deck" | "resourceDeck",
  cardInstances: Record<string, string>,
  source: Record<string, string>,
  out: Record<string, string>,
): void {
  platformIds.forEach((platformId, index) => {
    const definitionId = cardInstances[platformId];
    if (!definitionId) return;
    const printingId = source[platformId];
    if (!printingId) return;
    out[`${playerId}_${prefix}_${definitionId}_${index}`] = printingId;
  });
}

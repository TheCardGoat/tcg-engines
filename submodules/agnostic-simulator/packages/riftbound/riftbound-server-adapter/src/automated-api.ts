import { RIFTBOUND_CORRECTION_MOVE_TYPES } from "@tcg/riftbound-engine/correction-types";
import { createRiftboundCatalogIndex } from "@tcg/riftbound-cards";
import type { RiftboundBanList, RiftboundCatalog } from "@tcg/riftbound-types";
import type { CardsMaps, GameAdapter } from "@tcg/shared/game-adapter";
import { createRiftboundApiAdapter } from "./api";
import { automatedDeck } from "./automated-decks";
import { automatedSnapshotSchema } from "./automated-codecs";
import { RIFTBOUND_AUTOMATED_PROFILE } from "./automated-profile";
export { RIFTBOUND_AUTOMATED_PROFILE } from "./automated-profile";

export function registrationValidator(
  catalog: RiftboundCatalog,
  index: ReturnType<typeof createRiftboundCatalogIndex>,
  banList?: RiftboundBanList,
): GameAdapter["validateDeckForFormat"] {
  const manual = createRiftboundApiAdapter(catalog, index, banList);
  return (formatId, cards, context) => {
    const structural = manual.validateDeckForFormat(formatId, cards, context);
    try {
      automatedDeck(index, cards, context, banList);
      return structural;
    } catch (error) {
      return {
        ...structural,
        valid: false,
        rules: [
          ...structural.rules,
          {
            kind: "automated-engine",
            passed: false,
            message:
              error instanceof Error ? error.message : "Deck cannot run in the automated engine",
          },
        ],
      };
    }
  };
}

/** Profile admission and snapshot checks without loading the hosted rules runtime. */
export function createRiftboundAutomatedApiAdapter(
  catalog: RiftboundCatalog,
  index = createRiftboundCatalogIndex(catalog),
): GameAdapter {
  const manual = createRiftboundApiAdapter(catalog, index);
  return {
    slug: "riftbound",
    pregame: manual.pregame,
    derivePracticePregameDeclarations: manual.derivePracticePregameDeclarations?.bind(manual),
    executionProfile: RIFTBOUND_AUTOMATED_PROFILE,
    persistBeforeReply: true,
    correctionModePolicy: { moveTypes: RIFTBOUND_CORRECTION_MOVE_TYPES, pauseNormalPlay: true },
    createGameId: () => `riftbound-automated-game-${crypto.randomUUID()}`,
    generateUserName: manual.generateUserName.bind(manual),
    buildCardInstances: manual.buildCardInstances.bind(manual),
    getCardById: manual.getCardById.bind(manual),
    getCanonicalCardId: manual.getCanonicalCardId?.bind(manual),
    deckInterchange: manual.deckInterchange,
    validateDeckForFormat: registrationValidator(catalog, index),
    extractCardsMapsFromSnapshot(snapshot) {
      if (
        !snapshot.cardsMaps ||
        snapshot.executionProfile?.id !== RIFTBOUND_AUTOMATED_PROFILE.id ||
        snapshot.executionProfile.version !== 1 ||
        snapshot.executionProfile.authority !== "rules-engine"
      )
        throw new Error("Invalid automated Riftbound snapshot profile or cardsMaps");
      const data = automatedSnapshotSchema.parse(snapshot.state);
      validateRiftboundAutomatedMaps(
        registrationValidator(catalog, index, data.config.banList ?? "2026-09-18"),
        snapshot.cardsMaps,
        data.seats,
      );
      return structuredClone(snapshot.cardsMaps);
    },
  };
}

export function validateRiftboundAutomatedMaps(
  validate: GameAdapter["validateDeckForFormat"],
  maps: CardsMaps,
  seats: readonly string[],
): void {
  for (const owner of seats) {
    const cards = (maps.owners[owner] ?? []).map((id: string) => ({
      cardId: maps.cardInstances[id]!,
      quantity: 1,
      sectionId: maps.instanceSections?.[id],
    }));
    const result = validate("standard", cards, {
      declarations: maps.deckDeclarationsByOwnerId?.[owner],
    });
    if (!result.valid)
      throw new Error(
        result.rules
          .filter((rule) => !rule.passed)
          .map((rule) => rule.message)
          .join("; "),
      );
  }
}

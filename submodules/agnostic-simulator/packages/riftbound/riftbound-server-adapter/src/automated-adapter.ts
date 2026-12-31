import { createRiftboundCatalogIndex } from "@tcg/riftbound-cards";
import {
  createRiftboundAutomatedApiAdapter,
  registrationValidator,
  validateRiftboundAutomatedMaps,
} from "./automated-api";
import { standardGameContextSchema } from "./standard-preparation-contract";
import type { RiftboundCatalog } from "@tcg/riftbound-types";
import type { GameAdapter } from "@tcg/shared/game-adapter";
import { automatedSnapshotSchema } from "./automated-codecs";
import {
  createRiftboundAutomatedServerEngine,
  restoreRiftboundAutomatedServerEngine,
  RiftboundAutomatedServerEngine,
} from "./automated-engine";

/** Explicit opt-in. Manual tabletop remains the unprofiled Riftbound adapter. */
export function createRiftboundAutomatedGameAdapter(catalog: RiftboundCatalog): GameAdapter {
  const index = createRiftboundCatalogIndex(catalog);
  const api = createRiftboundAutomatedApiAdapter(catalog, index);
  return {
    ...api,
    async createServerEngine(input) {
      // Format and executable-card validation must also hold when a caller bypasses UI validation.
      const standard = standardGameContextSchema.safeParse(input.seriesContext);
      const prepared = standard.success
        ? {
            ...input,
            cardsMaps: {
              ...input.cardsMaps,
              deckDeclarationsByOwnerId: Object.fromEntries(
                Object.entries(standard.data.seats).map(([id, seat]) => [
                  id,
                  { chosenChampionId: seat.champion },
                ]),
              ),
            },
          }
        : input;
      const banList = standard.success
        ? (standard.data.seats[input.player1Id]?.banList ?? "2026-09-18")
        : undefined;
      validateRiftboundAutomatedMaps(
        registrationValidator(catalog, index, banList),
        prepared.cardsMaps,
        [input.player1Id, input.player2Id],
      );
      return createRiftboundAutomatedServerEngine(catalog, prepared);
    },
    serializeEngine(engine) {
      if (!(engine instanceof RiftboundAutomatedServerEngine))
        throw new Error("Expected Riftbound automated engine");
      return engine.serialize();
    },
    async restoreEngine(snapshot, context) {
      if (!snapshot.cardsMaps) throw new Error("Missing Riftbound cardsMaps");
      const data = automatedSnapshotSchema.parse(snapshot.state);
      if (data.seats[0] !== context.player1Id || data.seats[1] !== context.player2Id)
        throw new Error("Riftbound snapshot seats do not match runtime seats");
      validateRiftboundAutomatedMaps(
        registrationValidator(catalog, index, data.config.banList ?? "2026-09-18"),
        snapshot.cardsMaps,
        [context.player1Id, context.player2Id],
      );
      return restoreRiftboundAutomatedServerEngine(catalog, snapshot, context);
    },
  };
}

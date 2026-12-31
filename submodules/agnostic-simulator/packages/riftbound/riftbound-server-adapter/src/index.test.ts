import { describe, expect, it } from "vitest";
import type { RiftboundCatalog } from "@tcg/riftbound-types";
import { createRiftboundGameAdapter } from "./index";
import { createRiftboundApiAdapter } from "./api";

const catalog = {
  schemaVersion: 1,
  game: "riftbound",
  provenance: {
    source: "riot-card-gallery",
    sourceUrl: "https://playriftbound.com/",
    locale: "en-us",
    fetchedAt: new Date(0).toISOString(),
    sha256: "0".repeat(64),
    productionEligible: false,
  },
  sets: [],
  cards: [],
} as RiftboundCatalog;

describe("createRiftboundGameAdapter", () => {
  it("keeps client-authority adoption available through the lightweight API entry point", async () => {
    const api = createRiftboundApiAdapter(catalog);
    expect(api.createServerEngine).toBeUndefined();
    const cardsMaps = { cardInstances: {}, owners: { p1: [], p2: [] } };
    const snapshot = await api.adoptClientAuthoritySnapshot?.({
      serializedState: null,
      storedVersion: 0,
      player1Id: "p1",
      player2Id: "p2",
      seed: "api-adoption-test",
      cardsMaps,
    });
    expect(snapshot?.gameSlug).toBe("riftbound");
    expect(snapshot?.cardsMaps).toEqual(cardsMaps);
  });
  it("builds opaque owner maps and exposes hosted engine methods", () => {
    const riftboundServerAdapter = createRiftboundGameAdapter(catalog);
    const maps = riftboundServerAdapter.buildCardInstances([
      { owner: "p1", deck: [{ cardId: "card-1", qty: 2 }] },
    ]);
    expect(maps.owners.p1).toHaveLength(2);
    expect(Object.values(maps.cardInstances)).toEqual(["card-1", "card-1"]);
    expect(maps.owners.p1?.every((id) => !id.includes("card-1"))).toBe(true);
    expect(riftboundServerAdapter.createServerEngine).toBeTypeOf("function");
  });
});

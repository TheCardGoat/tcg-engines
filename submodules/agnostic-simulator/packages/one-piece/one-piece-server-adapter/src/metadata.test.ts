import { describe, expect, it } from "vitest";
import { getAllCards } from "@tcg/op-cards";
import { onePieceApiAdapter } from "./api-adapter";
import { onePieceServerAdapter } from "./adapter";

describe("One Piece metadata projection", () => {
  it("resolves an alternate by printing ID and preserves the base image", () => {
    expect(onePieceApiAdapter.getCardById("OP13-119_p1")?.imageUrl).toBe(
      "https://cdn.tcg.online/public/one-piece/cards/OP13/OP13-119_p1.webp",
    );
    expect(onePieceApiAdapter.getCardById("OP13-119")?.imageUrl).toBe(
      "https://cdn.tcg.online/public/one-piece/cards/OP13/OP13-119.webp",
    );
  });
  it("uses leader identity for mastery while retaining specialist color boards", () => {
    expect(onePieceServerAdapter.metadata!.facets).toEqual([
      expect.objectContaining({
        type: "leader",
        ranking: { specialistSkill: true, mastery: true },
      }),
      expect.objectContaining({
        type: "color",
        ranking: { specialistSkill: true, mastery: false },
      }),
      expect.objectContaining({
        type: "color-combination",
        ranking: { specialistSkill: true, mastery: false },
      }),
    ]);
  });

  it("uses the Leader as identity and color source", () => {
    const leader = getAllCards().find((card) => card.cardType === "leader")!;
    const projection = onePieceServerAdapter.metadata!.projectDeck([
      { cardId: leader.id, quantity: 1 },
    ]);
    expect(projection.projectionVersion).toBe(2);
    expect(projection.facets.find((facet) => facet.type === "leader")?.key).toBe(
      leader.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, ""),
    );
    expect(projection.colors).toEqual([...leader.color].sort());
  });

  it("keeps the Leader in templates and excludes it from synergies", () => {
    const leader = getAllCards().find((card) => card.cardType === "leader")!;
    const character = getAllCards().find((card) => card.cardType === "character")!;
    const deck = [
      { cardId: leader.id, quantity: 1 },
      { cardId: character.id, quantity: 4 },
    ];
    expect(onePieceServerAdapter.metadata!.normalizeTemplate(deck)).toContainEqual({
      cardId: leader.id,
      quantity: 1,
    });
    expect(onePieceServerAdapter.metadata!.normalizeSynergy(deck)).toEqual([
      { cardId: character.id, quantity: 1 },
    ]);
  });
});

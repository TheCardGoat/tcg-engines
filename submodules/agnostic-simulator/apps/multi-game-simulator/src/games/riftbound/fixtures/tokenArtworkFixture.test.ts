import { expect, it } from "vitest";
import { createTokenArtworkFixture } from "./tokenArtworkFixture";
import { boardArtworkCrop, boardCardAspect } from "../board-card-artwork";
import { riftboundTextureUrl } from "../card-art";

it("exposes ten face-up tokens with distinct printed faces on the practice board", () => {
  const state = createTokenArtworkFixture();
  const tokens = Object.values(state.cards).filter((card) => card.token);
  const urls = tokens.map((card) => {
    expect(card.face).toBe("up");
    const image = state.cardDefinitions[card.cardId]!.imageUrl!;
    expect(boardArtworkCrop(image, card.token).height).toBe(0.77);
    expect(boardCardAspect(image, 744 / 1039, false, card.token)).toBeCloseTo(
      744 / (1039 * (0.77 + 0.035)),
    );
    const url = riftboundTextureUrl(image);
    expect(url).toMatch(/^https:\/\/cdn\.tcg\.online\/public\/riftbound\/cards\/v1\//);
    return url;
  });
  expect(tokens).toHaveLength(10);
  expect(new Set(urls).size).toBe(10);
  expect(tokens.find((card) => card.cardId === "token:sand-soldier")).toMatchObject({
    zone: "play",
    rotation: 0,
  });
  expect(tokens.find((card) => card.cardId === "token:mech")?.rotation).toBe(90);
});

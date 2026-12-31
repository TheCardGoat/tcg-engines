import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadRiftboundArtwork, warmRiftboundReveals } from "./riftbound-artwork-cache";
import { riftboundTextureUrl } from "./card-art";

const decode = vi.fn<() => Promise<void>>();
class ArtworkImage {
  src = "";
  crossOrigin?: string;
  fetchPriority = "auto";
  get naturalWidth() {
    return this.src.includes("/large-artwork-") ? 3000 : 100;
  }
  get naturalHeight() {
    return this.naturalWidth;
  }
  decode() {
    return decode();
  }
}

beforeEach(() => {
  decode.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("Image", ArtworkImage);
});
afterEach(() => vi.unstubAllGlobals());

it("deduplicates pending and decoded artwork across URL forms", async () => {
  const source =
    "https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/" +
    "6cfab85030bff454262794e4fa12f11b5dc45a74-744x1039.png?accountingTag=RB";
  const first = loadRiftboundArtwork(source);
  const second = loadRiftboundArtwork(riftboundTextureUrl(source));
  expect(second).toBe(first);
  const image = await first;
  expect(new URL(image.src).origin).toBe("https://cdn.tcg.online");
  expect(image.crossOrigin).toBe("anonymous");
  expect(await loadRiftboundArtwork(image.src)).toBe(image);
  expect(decode).toHaveBeenCalledOnce();
});

it("does not retain a failed decode", async () => {
  const url = "/artwork-to-retry.png";
  decode.mockRejectedValueOnce(new Error("offline"));
  await expect(loadRiftboundArtwork(url)).rejects.toThrow("offline");
  await expect(loadRiftboundArtwork(url)).resolves.toMatchObject({
    src: new URL(url, document.baseURI).href,
  });
  expect(decode).toHaveBeenCalledTimes(2);
});

it("warms only explicit public reveal events", async () => {
  warmRiftboundReveals(
    [
      { sequence: 1, type: "draw", cardId: "private" },
      { sequence: 2, type: "lookedAtDeck", cardId: "private" },
      { sequence: 3, type: "revealed", cardId: "shown" },
    ],
    {
      cardDefinitions: {
        private: {
          name: "Private",
          cardType: "unit",
          domains: [],
          imageUrl: "/private-fixture.png",
        },
        shown: { name: "Shown", cardType: "unit", domains: [], imageUrl: "/public-fixture.png" },
      },
    },
  );
  // Join the warmed request after its scheduling microtask.
  await Promise.resolve();
  const image = await loadRiftboundArtwork("/public-fixture.png");
  expect(image.fetchPriority).toBe("high");
  expect(decode).toHaveBeenCalledOnce();
});

it("evicts older decoded artwork when the pixel budget is full", async () => {
  const first = await loadRiftboundArtwork("/large-artwork-first.png");
  await loadRiftboundArtwork("/large-artwork-second.png");
  expect(await loadRiftboundArtwork("/large-artwork-first.png")).not.toBe(first);
  expect(decode).toHaveBeenCalledTimes(3);
});

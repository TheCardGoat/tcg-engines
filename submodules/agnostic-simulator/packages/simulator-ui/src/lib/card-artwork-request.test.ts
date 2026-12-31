import { expect, test } from "vite-plus/test";
import { cardArtworkRequest } from "./card-artwork-request";

test("shares one stable anonymous-CORS cache key across asset consumers", () => {
  const request = cardArtworkRequest("https://cdn.tcg.online/public/card.webp?size=full#front");
  expect(request).toEqual({
    src: "https://cdn.tcg.online/public/card.webp?size=full&artwork-cors=1#front",
    crossOrigin: "anonymous",
  });
  expect(cardArtworkRequest(request.src)).toEqual(request);
  expect(cardArtworkRequest("https://r2.tcg.online/public/card.webp").crossOrigin).toBe(
    "anonymous",
  );
});

test("preserves relative, blob and third-party image requests", () => {
  for (const src of [
    "/card.webp",
    "blob:https://tcg.online/123",
    "https://example.com/card.webp",
  ]) {
    expect(cardArtworkRequest(src)).toEqual({ src });
  }
});

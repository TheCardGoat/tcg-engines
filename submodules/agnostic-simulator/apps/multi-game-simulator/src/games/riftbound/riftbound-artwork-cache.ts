import { riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import type { GameEvent } from "@tcg/riftbound-engine";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { cardArtworkRequest } from "@tcg/simulator-ui";
import { riftboundTextureUrl } from "./card-art";

type Artwork = { ready: Promise<HTMLImageElement>; pixels: number };

// Keep roughly 48 MiB of decoded RGBA pixels available to recent transitions.
// Mounted WebGL textures still follow the scene's existing disposal rules.
const pixelBudget = 12_000_000;
const artwork = new Map<string, Artwork>();
let retainedPixels = 0;

export function loadRiftboundArtwork(url: string, priority: "auto" | "high" = "auto") {
  const source = riftboundTextureUrl(url);
  if (!source) return Promise.reject(new Error("Card artwork source is unavailable"));
  const request = cardArtworkRequest(source);
  const src = new URL(request.src, document.baseURI);
  const previous = artwork.get(src.href);
  if (previous) {
    artwork.delete(src.href);
    artwork.set(src.href, previous);
    return previous.ready;
  }

  const image = new Image();
  // Same-origin DOM faces and texture loads use exactly the same request mode.
  if (src.origin !== location.origin) image.crossOrigin = request.crossOrigin ?? "anonymous";
  image.fetchPriority = priority;
  const entry: Artwork = {
    pixels: 0,
    ready: Promise.resolve().then(async () => {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        image.src = src.href;
        await Promise.race([
          image.decode(),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(() => {
              image.removeAttribute("src");
              reject(new Error("Card artwork timed out"));
            }, 12_000);
          }),
        ]);
        entry.pixels = image.naturalWidth * image.naturalHeight;
        retainedPixels += entry.pixels;
        for (const [key, cached] of artwork) {
          if (retainedPixels <= pixelBudget) break;
          if (!cached.pixels) continue;
          artwork.delete(key);
          retainedPixels -= cached.pixels;
        }
        return image;
      } catch (error) {
        artwork.delete(src.href);
        throw error;
      } finally {
        clearTimeout(timeout);
      }
    }),
  };
  artwork.set(src.href, entry);
  return entry.ready;
}

/** Only accepted public reveal events may start a speculative face request. */
export function warmRiftboundReveals(
  events: readonly GameEvent[],
  board: Pick<RiftboundClientMatchStateV1, "cardDefinitions">,
) {
  if (typeof Image === "undefined" || typeof Image.prototype.decode !== "function") return;
  for (const event of events) {
    if (event.type !== "revealed" || !event.cardId) continue;
    const url =
      board.cardDefinitions[event.cardId]?.imageUrl ??
      riftboundCardsByCanonicalId.get(event.cardId)?.printings[0]?.imageUrl;
    if (url)
      void Promise.resolve()
        .then(() => loadRiftboundArtwork(url, "high"))
        .catch(() => {});
  }
}

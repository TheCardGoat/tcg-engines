/** Public artwork shared by DOM images and WebGL textures. */
export function cardArtworkRequest(src: string): {
  src: string;
  crossOrigin?: "anonymous";
} {
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return { src };
  }
  if (
    url.protocol !== "https:" ||
    (url.hostname !== "cdn.tcg.online" && url.hostname !== "r2.tcg.online")
  ) {
    return { src };
  }
  // Old immutable responses were cached without CORS headers or Vary: Origin.
  // One stable version separates them; DOM and WebGL must share this cache key.
  url.searchParams.set("artwork-cors", "1");
  return { src: url.href, crossOrigin: "anonymous" };
}

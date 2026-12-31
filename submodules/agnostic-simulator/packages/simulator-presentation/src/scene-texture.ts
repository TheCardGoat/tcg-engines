import { Texture } from "three";

export type SceneArtworkLoader = (url: string) => Promise<HTMLImageElement>;

function textureFromImage(image: HTMLImageElement) {
  const texture = new Texture(image);
  texture.needsUpdate = true;
  return texture;
}

/** Let ordinary loads share the browser cache. Explicit retries can bypass stale entries. */
export async function loadSceneTexture(
  url: string,
  signal: AbortSignal,
  retry = false,
  loadArtwork?: SceneArtworkLoader,
): Promise<Texture> {
  signal.throwIfAborted();
  if (loadArtwork && !retry) {
    const image = await loadArtwork(url);
    signal.throwIfAborted();
    return textureFromImage(image);
  }
  const image = new Image();
  image.crossOrigin = "anonymous";
  let objectUrl: string | undefined;
  if (retry) {
    const response = await fetch(url, {
      mode: "cors",
      credentials: "omit",
      cache: "reload",
      signal,
    });
    if (!response.ok) throw new Error(`Asset request failed (${response.status})`);
    const blob = await response.blob();
    signal.throwIfAborted();
    objectUrl = URL.createObjectURL(blob);
  }
  const abort = () => image.removeAttribute("src");
  signal.addEventListener("abort", abort, { once: true });
  try {
    image.src = objectUrl ?? url;
    await image.decode();
    signal.throwIfAborted();
    return textureFromImage(image);
  } finally {
    signal.removeEventListener("abort", abort);
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

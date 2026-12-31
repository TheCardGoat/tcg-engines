import { loadSceneTexture } from "@tcg/simulator-presentation/three";
import { cardArtworkRequest } from "@tcg/simulator-ui";

/** Revalidate a stale non-CORS response once. Never retry after the face leaves play. */
export async function loadBoardTexture(url: string, signal: AbortSignal, retry = false) {
  const { src } = cardArtworkRequest(url);
  try {
    return await loadSceneTexture(src, signal, retry);
  } catch (error) {
    if (retry || signal.aborted) throw error;
    return loadSceneTexture(src, signal, true);
  }
}

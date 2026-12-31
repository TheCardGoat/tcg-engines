import { useEffect, useRef, useState } from "react";
import { SRGBColorSpace, type Texture } from "three";
import { loadSceneTexture, type SceneArtworkLoader } from "./scene-texture";

export interface SceneTextureRecord {
  texture?: Texture;
  failed: boolean;
  abort: AbortController;
}
export interface SceneTextureStatus {
  loading: number;
  failed: string[];
  ready: ReadonlySet<string>;
}
/** Mounted-board cache extracted from Grand Archive. Deduplicates and drops hidden faces. */
export function useSceneTextures(
  urls: readonly string[],
  {
    retryKey,
    onStatus,
    loadArtwork,
    loadTexture = loadSceneTexture,
  }: {
    retryKey?: unknown;
    onStatus?: (status: SceneTextureStatus) => void;
    loadArtwork?: SceneArtworkLoader;
    loadTexture?: typeof loadSceneTexture;
  } = {},
) {
  const records = useRef(new Map<string, SceneTextureRecord>());
  const previousRetryKey = useRef(retryKey);
  const [, refresh] = useState(0);
  const callback = useRef(onStatus);
  callback.current = onStatus;
  const signature = JSON.stringify([...new Set(urls)].sort());
  useEffect(() => {
    const liveUrls: string[] = JSON.parse(signature);
    const live = new Set(liveUrls);
    const retry = previousRetryKey.current !== retryKey;
    previousRetryKey.current = retryKey;
    const report = () => {
      if (!callback.current) return;
      const ready = new Set<string>();
      const failed: string[] = [];
      for (const [url, record] of records.current) {
        if (record.texture) ready.add(url);
        else if (record.failed) failed.push(url);
      }
      callback.current({
        loading: records.current.size - ready.size - failed.length,
        failed,
        ready,
      });
    };
    const failedRetries = new Set<string>();
    for (const [url, record] of records.current)
      if (!live.has(url) || (record.failed && retry)) {
        if (record.failed && retry) failedRetries.add(url);
        record.abort.abort();
        record.texture?.dispose();
        records.current.delete(url);
      }
    for (const url of liveUrls) {
      if (records.current.has(url)) continue;
      const record: SceneTextureRecord = { failed: false, abort: new AbortController() };
      records.current.set(url, record);
      void loadTexture(url, record.abort.signal, failedRetries.has(url), loadArtwork).then(
        (texture) => {
          if (records.current.get(url) !== record) {
            texture.dispose();
            return;
          }
          texture.colorSpace = SRGBColorSpace;
          texture.anisotropy = 4;
          record.texture = texture;
          refresh((v) => v + 1);
          report();
        },
        () => {
          if (records.current.get(url) !== record) return;
          record.failed = true;
          refresh((v) => v + 1);
          report();
        },
      );
    }
    report();
  }, [signature, retryKey, loadArtwork, loadTexture]);
  useEffect(
    () => () => {
      for (const record of records.current.values()) {
        record.abort.abort();
        record.texture?.dispose();
      }
      records.current.clear();
    },
    [],
  );
  return records.current;
}

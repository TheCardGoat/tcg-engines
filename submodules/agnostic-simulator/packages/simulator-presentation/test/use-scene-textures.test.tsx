// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vite-plus/test";
import { Texture } from "three";
import { useSceneTextures, type SceneTextureStatus } from "../src/useSceneTextures";
import type { loadSceneTexture } from "../src/scene-texture";

test("deduplicates textures and disposes a face removed from the viewer projection", async () => {
  const face = new Texture();
  const back = new Texture();
  const dispose = vi.spyOn(face, "dispose");
  const disposeBack = vi.spyOn(back, "dispose");
  const loadTexture = vi.fn<typeof loadSceneTexture>(async (url) => (url === "face" ? face : back));
  const onStatus = vi.fn<(status: SceneTextureStatus) => void>();
  const { result, rerender, unmount } = renderHook(
    ({ urls }) => useSceneTextures(urls, { loadTexture, onStatus }),
    {
      initialProps: { urls: ["face", "face", "back"] },
    },
  );
  await waitFor(() => expect(result.current.get("face")?.texture).toBe(face));
  expect(loadTexture).toHaveBeenCalledTimes(2);
  expect(onStatus).toHaveBeenNthCalledWith(1, { loading: 2, failed: [], ready: new Set() });
  expect(onStatus).toHaveBeenLastCalledWith({
    loading: 0,
    failed: [],
    ready: new Set(["face", "back"]),
  });
  const signal = result.current.get("face")?.abort.signal;
  rerender({ urls: ["back"] });
  expect(dispose).toHaveBeenCalledOnce();
  expect(signal?.aborted).toBe(true);
  expect(result.current.has("face")).toBe(false);
  expect(onStatus).toHaveBeenLastCalledWith({ loading: 0, failed: [], ready: new Set(["back"]) });
  expect(disposeBack).not.toHaveBeenCalled();
  unmount();
  expect(disposeBack).toHaveBeenCalledOnce();
});
test("disposes late face responses after a privacy change and retries failed assets", async () => {
  let finish: (texture: Texture) => void = () => {};
  const onStatus = vi.fn<(status: SceneTextureStatus) => void>();
  const loadTexture = vi.fn<typeof loadSceneTexture>((url) =>
    url === "face"
      ? new Promise<Texture>((resolve) => {
          finish = resolve;
        })
      : Promise.reject(new Error("offline")),
  );
  const { result, rerender, unmount } = renderHook(
    ({ urls, retry }) => useSceneTextures(urls, { retryKey: retry, onStatus, loadTexture }),
    { initialProps: { urls: ["face", "back"], retry: 0 } },
  );
  await waitFor(() => expect(result.current.get("back")?.failed).toBe(true));
  rerender({ urls: ["back"], retry: 0 });
  const late = new Texture();
  const dispose = vi.spyOn(late, "dispose");
  await act(async () => finish(late));
  expect(dispose).toHaveBeenCalledOnce();
  expect(onStatus).toHaveBeenLastCalledWith({ loading: 0, failed: ["back"], ready: new Set() });
  expect(loadTexture).toHaveBeenCalledWith("back", expect.any(AbortSignal), false, undefined);
  const recovered = new Texture();
  loadTexture.mockResolvedValue(recovered);
  rerender({ urls: ["back"], retry: 1 });
  await waitFor(() => expect(result.current.get("back")?.texture).toBe(recovered));
  expect(onStatus).toHaveBeenLastCalledWith({ loading: 0, failed: [], ready: new Set(["back"]) });
  expect(loadTexture).toHaveBeenLastCalledWith("back", expect.any(AbortSignal), true, undefined);
  unmount();
});

import { afterEach, expect, test, vi } from "vite-plus/test";
import { loadBoardTexture } from "./BoardTextureLoader";

const src = "https://cdn.tcg.online/public/card.webp";
const corsSrc = src + "?artwork-cors=1";

function mockImages() {
  const decode = vi.fn().mockResolvedValue(undefined);
  const fetch = vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(["image"]) });
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal(
    "Image",
    class {
      decode = decode;
      removeAttribute = vi.fn();
    },
  );
  const revoke = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = () => "blob:revalidated";
      static revokeObjectURL = revoke;
    },
  );
  return { decode, fetch, revoke };
}
afterEach(() => vi.unstubAllGlobals());

test("loads the same CORS cache variant as DOM artwork without a retry", async () => {
  const { fetch } = mockImages();
  const texture = await loadBoardTexture(src, new AbortController().signal);
  expect(texture.image).toMatchObject({ src: corsSrc, crossOrigin: "anonymous" });
  expect(fetch).not.toHaveBeenCalled();
  texture.dispose();
});

test("revalidates cached artwork once without weakening CORS and releases its temporary URL", async () => {
  const { decode, fetch, revoke } = mockImages();
  decode.mockRejectedValueOnce(new Error("stale cache"));
  const signal = new AbortController().signal;
  const texture = await loadBoardTexture(src, signal);
  expect(fetch).toHaveBeenCalledExactlyOnceWith(corsSrc, {
    mode: "cors",
    credentials: "omit",
    cache: "reload",
    signal,
  });
  expect(texture.image).toMatchObject({ src: "blob:revalidated" });
  expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:revalidated");
  texture.dispose();
});

test("reports an unavailable asset after one revalidation attempt", async () => {
  const { decode, fetch } = mockImages();
  decode.mockRejectedValueOnce(new Error("unavailable"));
  fetch.mockResolvedValueOnce({ ok: false, status: 404 });
  await expect(loadBoardTexture("missing.webp", new AbortController().signal)).rejects.toThrow(
    "404",
  );
  expect(fetch).toHaveBeenCalledOnce();
});

test("does not revalidate a face removed from the viewer's projection", async () => {
  const { fetch } = mockImages();
  const controller = new AbortController();
  const pending = loadBoardTexture(src, controller.signal);
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(fetch).not.toHaveBeenCalled();
});

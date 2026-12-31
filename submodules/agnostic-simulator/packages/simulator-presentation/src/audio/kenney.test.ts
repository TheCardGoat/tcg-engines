import { afterEach, expect, it, vi } from "vite-plus/test";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  [undefined, "https://cdn.tcg.online/public/audio/kenney"],
  ["https://mirror.example/sfx/", "https://mirror.example/sfx"],
])("resolves both Kenney packs with base %s", async (base, expected) => {
  vi.stubEnv("VITE_SIMULATOR_KENNEY_AUDIO_BASE", base);
  const { casinoAssets, sciFi, KENNEY_CATALOG } = await import("./kenney");
  expect(casinoAssets["card.draw"]).toBe(expected + "/kenney_casino-audio/Audio/card-slide-5.ogg");
  const file = KENNEY_CATALOG.sciFi[0];
  expect(sciFi(file)).toBe(expected + "/kenney_sci-fi-sounds/Audio/" + file + ".ogg");
});

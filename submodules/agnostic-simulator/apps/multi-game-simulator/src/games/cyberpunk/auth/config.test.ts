import { describe, expect, it, vi } from "vitest";
import { getAuthBaseUrl, resolveAuthBaseUrl } from "./config";

describe("Cyberpunk auth config", () => {
  it("uses the platform auth origin even when Cyberpunk runtime API is overridden", () => {
    expect(
      resolveAuthBaseUrl({
        PROD: true,
        VITE_GAME_RUNTIME_API_URLS: JSON.stringify({
          cyberpunk: "https://cyberpunk-api.example/v1",
        }),
      }),
    ).toBe("https://api.tcg.online");
  });

  it("prefers explicit platform auth config", () => {
    expect(
      resolveAuthBaseUrl({
        PROD: true,
        VITE_AUTH_BASE_URL: "https://api.example/v1",
        VITE_GAME_RUNTIME_API_URLS: JSON.stringify({
          cyberpunk: "https://cyberpunk-api.example/v1",
        }),
      }),
    ).toBe("https://api.example");
  });

  it("uses the configured platform API for auth in port-isolated local stacks", () => {
    expect(
      resolveAuthBaseUrl({
        PROD: false,
        VITE_API_URL: "http://localhost:41000/v1",
      }),
    ).toBe("http://localhost:41000");
  });
});

it("uses the current platform even if an image was built on staging", () => {
  vi.stubGlobal("window", { location: { origin: "https://tcg.online" } });
  vi.stubEnv("VITE_AUTH_BASE_URL", "https://staging.cardgoat.org");
  try {
    expect(getAuthBaseUrl()).toBe("https://tcg.online");
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});

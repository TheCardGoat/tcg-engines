import { MANUAL_TOKEN_DEFINITIONS } from "@tcg/riftbound-tabletop";
import { afterEach, describe, expect, it, vi } from "vitest";
import { riftboundArtworkSource, riftboundTextureUrl } from "./card-art";
import { loader } from "../../routes/riftbound-card-art";
const asset = "a3ddb00a2a872eaceb96469739531414aa27455d-744x1039.png";
const official = `https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/${asset}?accountingTag=RB`;
afterEach(() => vi.unstubAllGlobals());
describe("Riftbound official texture transport", () => {
  it("rewrites only official gallery assets", () => {
    expect(riftboundTextureUrl(official)).toBe(
      `https://cdn.tcg.online/public/riftbound/cards/v1/${asset}`,
    );
    expect(riftboundTextureUrl("https://cmsassets.rgpub.io/unmapped.png")).toBe("");
    expect(riftboundTextureUrl(`/riftbound/simulator/card-art?asset=${asset}`)).toBe(
      riftboundTextureUrl(official),
    );
    expect(riftboundArtworkSource(riftboundTextureUrl(official))).toBe(official.split("?")[0]);
    expect(riftboundTextureUrl(riftboundTextureUrl(official))).toBe(riftboundTextureUrl(official));
    expect(riftboundTextureUrl("/images/card.svg")).toBe("/images/card.svg");
    expect(riftboundTextureUrl("https://example.com/card.png")).toBe(
      "https://example.com/card.png",
    );
  });
  it("uses the first-party token face and redirects legacy token URLs", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const url = MANUAL_TOKEN_DEFINITIONS["manual-token-sand-soldier"]!.imageUrl!;
    expect(riftboundTextureUrl(url)).toBe(
      "https://cdn.tcg.online/public/riftbound/cards/v1/sfd-t02.webp",
    );
    const request = new Request(
      "https://tcg.online/riftbound/simulator/card-art?token=Sand+Soldier",
    );
    const response = await loader({ request });
    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBe(url);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("rejects paths and arbitrary remote URLs without fetching", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const asset of ["../secret", "https://example.com/test.png", "bad.svg"]) {
      const response = await loader({
        request: new Request(
          `https://tcg.online/riftbound/simulator/card-art?asset=${encodeURIComponent(asset)}`,
        ),
      });
      expect(response.status).toBe(400);
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it("redirects legacy card URLs to the mirror without fetching upstream", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const request = new Request(`https://tcg.online/riftbound/simulator/card-art?asset=${asset}`);
    const response = await loader({ request });
    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBe(riftboundTextureUrl(official));
    expect(fetch).not.toHaveBeenCalled();
  });
});

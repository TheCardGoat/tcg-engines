import { describe, expect, it } from "vitest";
import { getSimulatorSocialMetadata } from "@tcg/game-page-contract/simulator-social";
import { DEMO_DESTINATIONS, demoDestination, loader } from "./simulator-demo";

describe("public demo entry points", () => {
  it.each(Object.entries(DEMO_DESTINATIONS))(
    "launches %s without an account or deck",
    async (gameSlug) => {
      const response = await loader({
        params: { gameSlug },
        request: new Request("https://tcg.online"),
      });
      expect(response.status).toBe(302);
      const location = new URL(response.headers.get("Location")!, "https://tcg.online");
      expect(location.pathname).toContain(`/${gameSlug}/simulator/`);
      expect(location.searchParams.get("demo")).toBe("1");
      // Share scrapers follow redirects. The resolved page must keep the demo preview.
      expect(getSimulatorSocialMetadata(location)).toEqual(
        getSimulatorSocialMetadata(new URL(`https://tcg.online/${gameSlug}/simulator/demo`)),
      );
    },
  );

  it("keeps the requested Riftbound language when launching the bot match", async () => {
    const request = new Request("https://tcg.online/riftbound/simulator/demo?lang=pt-BR");
    const response = await loader({ params: { gameSlug: "riftbound" }, request });
    const target = new URL(response.headers.get("Location")!, request.url);
    expect(target.pathname).toBe("/riftbound/simulator/practice");
    expect(Object.fromEntries(target.searchParams)).toEqual({
      mode: "bot",
      demo: "1",
      lang: "pt-BR",
    });
  });

  it.each([
    ["gundam", "deck", "opponent"],
    ["alpha-clash", "playerDeck", "opponentDeck"],
    ["grand-archive", "playerDeck", "opponentDeck"],
    ["naruto", "deckKey", "opponentDeckKey"],
  ])("selects both %s seats independently on each launch", async (slug, playerKey, botKey) => {
    const samples = [0, 0.999];
    const destination = await demoDestination(slug, () => samples.shift() ?? 0.5);
    const params = new URL(destination!, "https://tcg.online").searchParams;
    expect(params.get(playerKey)).toBeTruthy();
    expect(params.get(botKey)).toBeTruthy();
    expect(params.get(playerKey)).not.toBe(params.get(botKey));
    const mirror = new URL((await demoDestination(slug, () => 0))!, "https://tcg.online");
    expect(mirror.searchParams.get(playerKey)).toBe(mirror.searchParams.get(botKey));
  });

  it.each(["unsupported", "__proto__"])("rejects unavailable game %s", async (gameSlug) => {
    try {
      await loader({ params: { gameSlug }, request: new Request("https://tcg.online") });
      throw new Error("Expected the demo to be unavailable");
    } catch (error) {
      expect(error).toBeInstanceOf(Response);
      if (!(error instanceof Response)) throw error;
      expect(error.status).toBe(404);
    }
  });
});

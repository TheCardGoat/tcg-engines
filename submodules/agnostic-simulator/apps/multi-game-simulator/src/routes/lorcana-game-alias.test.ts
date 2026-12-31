import { afterEach, describe, expect, it, vi } from "vitest";
import { loader } from "./lorcana-game-alias";

const origin = "https://staging.cardgoat.org";
function resolveBookmark(returnTo: string) {
  const request = new Request(
    origin +
      "/lorcana/simulator/spectate/g-1?" +
      new URLSearchParams({ returnTo, role: "player", ticket: "untrusted" }),
    {
      headers: { Cookie: "session=test", Authorization: "Bearer test" },
    },
  );
  return loader({ params: { gameId: "g-1" }, request });
}

describe("Lorcana game bookmarks", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    [origin + "/lorcana/matchmaking/room/Q1", origin + "/lorcana/matchmaking/room/Q1"],
    ["/lorcana/matchmaking?tab=recent", "/lorcana/matchmaking?tab=recent"],
    ["https://example.org/lorcana/matchmaking", null],
    ["/gundam/matchmaking", null],
  ])("resolves the game and filters the return destination %s", async (input, expected) => {
    vi.stubEnv("GAME_RUNTIME_API_INTERNAL_URLS", '{"platform":"http://internal.test"}');
    const resolve = vi.fn().mockResolvedValue(Response.json({ matchId: "m-1", gameId: "g-1" }));
    vi.stubGlobal("fetch", resolve);
    const response = await resolveBookmark(input!);
    expect(response.status).toBe(303);
    const target = new URL(response.headers.get("location")!, origin);
    expect(target.pathname).toBe("/lorcana/simulator/matches/m-1/games/g-1");
    expect([...target.searchParams]).toEqual(expected ? [["returnTo", expected]] : []);
    expect(response.headers.get("cache-control")).toContain("no-store");
    const [url, options] = resolve.mock.calls[0]!;
    expect(url).toBe("http://internal.test/v1/games/lorcana/play/matches/resolve/g-1");
    expect(options.headers.get("cookie")).toBe("session=test");
    expect(options.headers.get("authorization")).toBe("Bearer test");
  });

  it.each([401, 403, 404, 503])("handles resolver status %s", async (status) => {
    vi.stubEnv("GAME_RUNTIME_API_INTERNAL_URLS", '{"lorcana":"http://internal.test"}');
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status })));
    await expect(resolveBookmark("")).rejects.toMatchObject({ status: status === 503 ? 502 : 404 });
  });
});

import { afterEach, expect, it, vi } from "vite-plus/test";
import { launchQuickPractice, quickPosition, resumeQuickPractice } from "./quick-practice.server";
const origin = "http://localhost:5173";
const quick = origin + "/lorcana/simulator/sandbox/simulator/vs-ai/quick";
const query =
  "?playerFixtureId=amber-steel-lilo-rapunzel&opponentFixtureId=steel-amethyst-basil-genie&seed=fixed";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("retries with the same idempotency key and preserves the local game after a network failure", async () => {
  vi.stubEnv(
    "GAME_RUNTIME_API_INTERNAL_URLS",
    JSON.stringify({ lorcana: "http://localhost:3000" }),
  );
  const remote = vi.fn<typeof fetch>().mockRejectedValue(new Error("Unavailable"));
  vi.stubGlobal("fetch", remote);
  const response = await launchQuickPractice(new Request(quick + query), true);
  expect(response).toBeInstanceOf(Response);
  if (!(response instanceof Response)) throw Error("Expected fallback redirect");
  expect(remote.mock.calls).toHaveLength(2);
  const keys = remote.mock.calls.map(([, init]) =>
    new Headers(init?.headers).get("Idempotency-Key"),
  );
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  const url = new URL(response.headers.get("location")!, origin);
  const position = quickPosition(url);
  expect(position).toMatchObject({ seed: "fixed", self: false, fallback: true });
  expect(position.decks.every((deck) => deck.length > 0)).toBe(true);
});
it("uses the supplied game ID for a hosted launch and preserves the return destination", async () => {
  vi.stubEnv(
    "GAME_RUNTIME_API_INTERNAL_URLS",
    JSON.stringify({ lorcana: "http://localhost:3000" }),
  );
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ gameId: "game-1" }));
  vi.stubGlobal("fetch", fetcher);
  const response = await launchQuickPractice(
    new Request(quick + query + "&returnTo=%2Florcana%2Fmatchmaking"),
    true,
  );
  expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body)).authority).toBe("server");
  if (!(response instanceof Response)) throw Error("Expected hosted redirect");
  const url = new URL(response.headers.get("location")!, origin);
  expect(url.pathname).toBe("/lorcana/simulator/sandbox/simulator/vs-ai/quick/play/game-1");
  expect(url.searchParams.get("returnTo")).toBe("/lorcana/matchmaking");
});

it("rejects a saved configuration belonging to a different game", async () => {
  vi.stubEnv("GAME_RUNTIME_API_INTERNAL_URLS", JSON.stringify({ lorcana: origin }));
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        object: "quick_match_config",
        gameId: "other",
        matchId: "match",
        playerId: "p1",
        botPlayerId: "p2",
        playerDeckText: "1 Stitch - New Dog",
      }),
    ),
  );
  await expect(resumeQuickPractice(new Request(quick), "requested")).rejects.toMatchObject({
    status: 502,
  });
});

it("keeps the selected decks and seed when a guest session cannot be established", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  const guest = await launchQuickPractice(new Request(quick + query), false);
  if (guest instanceof Response || !guest.guestLaunch) throw Error("Expected guest launch");
  const retry = new URL(guest.guestLaunch, origin);
  const fallback = await launchQuickPractice(new Request(retry), false);
  if (!(fallback instanceof Response)) throw Error("Expected fallback redirect");
  expect(fallback.headers.get("location")).toBe(guest.fallback);
  expect(quickPosition(new URL(guest.fallback, origin))).toMatchObject({
    seed: "fixed",
    fallback: true,
  });
  expect(fetcher).not.toHaveBeenCalled();
});

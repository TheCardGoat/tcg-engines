import { pickDemoFixtures } from "./demo-fixtures";
import { z } from "zod";
import { redirectDocument } from "react-router";
import { DECK_FIXTURES } from "@tcg/lorcana-cards/practice-decks";
import { getAllCardsSync } from "@tcg/lorcana-cards/cards/sync";
import { resolveLorcanaDeckListTextFromPool } from "@tcg/lorcana-cards/deck-list-resolver";
import { getSafeAutomatedActionStrategyOption } from "@tcg/lorcana-engine";
import { playUrl, runtimeApiEnvForServer } from "../../runtime/gameRuntimeApi";
import { forwardedRequestHeaders } from "../../simulator/routeData";

const base = "/lorcana/simulator/sandbox/simulator/vs-ai/quick";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie, Authorization" };
function decode(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function sanitize(text: string) {
  const { entries, diagnostics } = resolveLorcanaDeckListTextFromPool(text, getAllCardsSync());
  const unknown = new Set(diagnostics.unresolvedNames);
  return {
    text: entries
      .filter((e) => !unknown.has(e.cardName))
      .map((e) => e.quantity + " " + e.cardName)
      .join("\n"),
    unknown: [...unknown],
  };
}

function fixture(id: string | null) {
  return DECK_FIXTURES.find((f) => f.id === id);
}
function randomFixture() {
  return DECK_FIXTURES[Math.floor(Math.random() * DECK_FIXTURES.length)]!;
}

export function quickPosition(url: URL) {
  const q = url.searchParams;
  const first = sanitize(decode(q.get("deck") ?? ""));
  const other = fixture(q.get("opponentFixtureId"));
  const second = q.get("opponentDeck")
    ? sanitize(decode(q.get("opponentDeck")!)).text
    : other?.cards;
  if (!first.text || !second || !q.get("seed") || !q.get("strategyId"))
    throw redirectDocument(base, { status: 303, headers });
  return {
    decks: [first.text, second] as [string, string],
    seed: q.get("seed")!,
    strategy: getSafeAutomatedActionStrategyOption(q.get("strategyId")!).id,
    self: q.get("mode") === "self",
    unknown: (q.get("unknownCards") ?? "").split("|").filter(Boolean),
    fallback: q.has("fallbackReason"),
  };
}

export async function launchQuickPractice(request: Request, hasSession: boolean) {
  const q = new URL(request.url).searchParams;
  const demo = q.get("demo") === "1" ? pickDemoFixtures(DECK_FIXTURES) : undefined;
  const first = demo?.player ?? fixture(q.get("playerFixtureId"));
  const deck = q.get("deck")?.trim();
  const player = sanitize(deck ? decode(deck) : (first?.cards ?? ""));
  if (!player.text)
    return {
      error:
        q.has("deck") || q.has("playerFixtureId")
          ? "Invalid player deck."
          : "Choose a player deck.",
    };
  const botDeck = q.get("opponentDeck")?.trim();
  const bot = botDeck
    ? undefined
    : (fixture(q.get("opponentFixtureId")) ?? demo?.opponent ?? randomFixture());
  const opponent = bot ? { text: bot.cards, unknown: [] } : sanitize(decode(botDeck ?? ""));
  if (!opponent.text) return { error: "Invalid opponent deck." };
  const strategy = getSafeAutomatedActionStrategyOption(q.get("strategyId") ?? undefined).id;
  const self = q.get("mode") === "self";
  const returnTo = q.get("returnTo");
  const dest = new URLSearchParams({
    deck: Buffer.from(player.text).toString("base64url"),
    strategyId: strategy,
    seed: q.get("seed") || crypto.randomUUID(),
    mode: self ? "self" : "bot",
  });
  if (bot) dest.set("opponentFixtureId", bot.id);
  else dest.set("opponentDeck", Buffer.from(opponent.text).toString("base64url"));
  if (returnTo) dest.set("returnTo", returnTo);
  const unknown = [...player.unknown, ...opponent.unknown];
  if (unknown.length) dest.set("unknownCards", unknown.join("|"));
  if (!self) {
    if (!hasSession) {
      dest.set("fallbackReason", "guest-session-unavailable");
      const fallback = base + "/play?" + dest;
      if (q.get("guestSession") === "1")
        return redirectDocument(fallback, { status: 303, headers });
      // Reuse the selected decks and seed when the browser returns with its session cookie.
      const launch = new URLSearchParams(q);
      launch.delete("demo");
      if (first) launch.set("playerFixtureId", first.id);
      if (bot) launch.set("opponentFixtureId", bot.id);
      launch.set("seed", dest.get("seed")!);
      launch.set("guestSession", "1");
      return { guestLaunch: base + "?" + launch, fallback };
    }
    const auth = forwardedRequestHeaders(request);
    auth.set("Content-Type", "application/json");
    auth.set("Idempotency-Key", crypto.randomUUID());
    for (let attempt = 0; attempt < 2; attempt++) {
      let response: Response;
      try {
        const api = playUrl("lorcana", "/quick-match", runtimeApiEnvForServer(process.env));
        response = await fetch(api, {
          method: "POST",
          headers: auth,
          signal: request.signal,
          redirect: "error",
          body: JSON.stringify({
            gameType: "lorcana",
            authority: "server",
            playerDeckText: player.text,
            botDeckText: opponent.text,
            botStrategyId: strategy,
            ...(bot ? { botFixtureId: bot.id } : {}),
          }),
        });
      } catch (error) {
        if (request.signal.aborted) throw error;
        dest.set("fallbackReason", "api-unavailable");
        continue;
      }
      const result = response.ok ? await response.json().catch(() => null) : null;
      if (typeof result?.gameId === "string" && result.gameId) {
        return redirectDocument(
          base +
            "/play/" +
            encodeURIComponent(result.gameId) +
            (returnTo ? "?" + new URLSearchParams({ returnTo }) : ""),
          { status: 303, headers },
        );
      }
      dest.set("fallbackReason", "api-status-error");
      break;
    }
  }
  return redirectDocument(base + "/play?" + dest, { status: 303, headers });
}

const savedGame = z.object({
  object: z.literal("quick_match_config"),
  gameId: z.string(),
  matchId: z.string().min(1),
  playerId: z.string().min(1),
  botPlayerId: z.string().min(1),
  playerDeckText: z.string(),
  botDeckText: z.string().nullish(),
  botFixtureId: z.string().nullish(),
  botStrategyId: z.string().nullish(),
});

export async function resumeQuickPractice(request: Request, gameId: string) {
  const url = playUrl(
    "lorcana",
    "/quick-match/" + encodeURIComponent(gameId),
    runtimeApiEnvForServer(process.env),
  );
  const result = await fetch(url, {
    headers: forwardedRequestHeaders(request),
    signal: request.signal,
    redirect: "error",
  });
  if (!result.ok)
    throw new Response("Match unavailable", { status: result.status === 404 ? 404 : 502, headers });
  const parsed = savedGame.safeParse(await result.json());
  if (!parsed.success || parsed.data.gameId !== gameId)
    throw new Response("Invalid saved match", { status: 502, headers });
  const game = parsed.data;
  const player = sanitize(game.playerDeckText);
  const opponent = game.botDeckText ? sanitize(game.botDeckText).text : "";
  const bot = opponent
    ? undefined
    : game.botFixtureId
      ? fixture(game.botFixtureId)
      : DECK_FIXTURES[0];
  if (!player.text || (!opponent && !bot))
    throw new Response("The saved deck is unavailable", { status: 422, headers });
  return {
    session: {
      gameId,
      matchId: game.matchId,
      gameProfileId: game.playerId,
      botPlayerId: game.botPlayerId,
      wsTicket: "quick-match",
      deckConfig: {
        playerOneDeckText: player.text,
        playerTwoDeckText: opponent || bot!.cards,
        ...(bot ? { playerTwoFixtureId: bot.id } : {}),
        strategyId: getSafeAutomatedActionStrategyOption(game.botStrategyId).id,
        seed: crypto.randomUUID(),
      },
    },
    unknownCards: player.unknown,
  };
}

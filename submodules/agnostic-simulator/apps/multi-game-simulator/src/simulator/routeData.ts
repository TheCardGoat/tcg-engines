import {
  MatchSessionSchema,
  MatchResolutionSchema,
  type MatchSession,
  type MatchResolution,
  type Participant,
} from "@tcg/game-page-contract";
import type { GameSlug } from "@tcg/simulator-contract";

import { playUrl, type RuntimeApiEnv } from "../runtime/gameRuntimeApi";
import { isGameSlug } from "./games";

export type SimulatorRouteKind =
  | "game-index"
  | "play-practice"
  | "practice-vs-ai"
  | "tests"
  | "test-engine-state"
  | "test-demo"
  | "test-fixture"
  | "match-landing"
  | "live-match"
  | "replay"
  | "replay-fork"
  | "matchmaking"
  | "decks"
  | "deck-detail"
  | "practice-match"
  | "vs-ai"
  | "bot-vs-bot"
  | "bot-bench-ui"
  | "other";

export interface SharedSimulatorRouteParams {
  gameSlug: GameSlug | null;
  routeKind: SimulatorRouteKind;
  matchId?: string;
  gameId?: string;
}

export interface SharedSimulatorRouteData extends SharedSimulatorRouteParams {
  session: MatchSession | null;
  matchResolution: MatchResolution | null;
  error: string | null;
  archivedReplay?: string;
}

interface FetchSharedSimulatorRouteDataInput {
  request: Request;
  env?: RuntimeApiEnv;
  fetcher?: typeof fetch;
  onSetCookie?: (cookie: string) => void;
}

interface FetchSharedSimulatorRouteDataForRouteInput extends FetchSharedSimulatorRouteDataInput {
  route: SharedSimulatorRouteParams;
}

const EMPTY_ROUTE_DATA: SharedSimulatorRouteData = {
  gameSlug: null,
  routeKind: "other",
  session: null,
  matchResolution: null,
  error: null,
};

export function parseSharedSimulatorRoute(url: URL): SharedSimulatorRouteParams {
  const segments = url.pathname.split("/").filter(Boolean).map(decodePathSegment);
  const [gameSegment, simulatorSegment, first, second, third, fourth] = segments;

  if (!gameSegment || !isGameSlug(gameSegment) || simulatorSegment !== "simulator") {
    return { gameSlug: null, routeKind: "other" };
  }

  if (!first) {
    return { gameSlug: gameSegment, routeKind: "game-index" };
  }

  if (first === "play" && second === "practice") {
    return { gameSlug: gameSegment, routeKind: "play-practice" };
  }

  if (first === "practice") {
    return { gameSlug: gameSegment, routeKind: "practice-vs-ai" };
  }

  if (first === "matches" && second && third === "games" && fourth) {
    return {
      gameSlug: gameSegment,
      routeKind: "live-match",
      matchId: second,
      gameId: fourth,
    };
  }

  if (first === "matches" && second) {
    return {
      gameSlug: gameSegment,
      routeKind: "match-landing",
      matchId: second,
    };
  }

  const legacyGameId = url.searchParams.get("gameId") ?? undefined;
  if (first === "match" && second) {
    return {
      gameSlug: gameSegment,
      routeKind: legacyGameId ? "live-match" : "match-landing",
      matchId: second,
      gameId: legacyGameId,
    };
  }

  return { gameSlug: gameSegment, routeKind: "other" };
}

export async function fetchSharedSimulatorRouteData({
  request,
  env,
  fetcher = fetch,
  onSetCookie,
}: FetchSharedSimulatorRouteDataInput): Promise<SharedSimulatorRouteData> {
  const route = parseSharedSimulatorRoute(new URL(request.url));
  return fetchSharedSimulatorRouteDataForRoute({ request, route, env, fetcher, onSetCookie });
}

export async function fetchSharedSimulatorRouteDataForRoute({
  request,
  route,
  env,
  fetcher = fetch,
  onSetCookie,
}: FetchSharedSimulatorRouteDataForRouteInput): Promise<SharedSimulatorRouteData> {
  if (!route.gameSlug) {
    return EMPTY_ROUTE_DATA;
  }

  const base: SharedSimulatorRouteData = {
    ...route,
    session: null,
    matchResolution: null,
    error: null,
  };

  try {
    if (route.routeKind === "live-match" && route.matchId && route.gameId) {
      const response = await fetchBootstrapGet(
        fetcher,
        playUrl(
          route.gameSlug,
          `/matches/${encodeURIComponent(route.matchId)}/games/${encodeURIComponent(
            route.gameId,
          )}/session`,
          env,
        ),
        { headers: forwardedRequestHeaders(request), signal: request.signal },
      );
      for (const cookie of response.headers.getSetCookie()) onSetCookie?.(cookie);
      if (!response.ok) {
        if (response.status === 404 && route.gameSlug === "lorcana") {
          const replay = await fetchBootstrapGet(
            fetcher,
            playUrl(route.gameSlug, `/replays/${encodeURIComponent(route.gameId)}`, env),
            { headers: forwardedRequestHeaders(request), signal: request.signal },
          );
          if (replay.ok) return { ...base, archivedReplay: route.gameId };
        }
        return { ...base, error: matchRequestErrorMessage(response.status) };
      }
      const session = MatchSessionSchema.parse(await response.json());
      return { ...base, session };
    }

    if (route.routeKind === "match-landing" && route.matchId) {
      const response = await fetchBootstrapGet(
        fetcher,
        playUrl(route.gameSlug, `/matches/${encodeURIComponent(route.matchId)}`, env),
        { headers: forwardedRequestHeaders(request), signal: request.signal },
      );
      if (!response.ok) {
        return { ...base, error: matchRequestErrorMessage(response.status) };
      }
      return {
        ...base,
        matchResolution: MatchResolutionSchema.parse(await response.json()),
      };
    }
  } catch (error) {
    // Deliberately omit request headers, query strings and schema values.
    console.error("[simulator-route] bootstrap failed", {
      gameSlug: route.gameSlug,
      routeKind: route.routeKind,
      matchId: route.matchId,
      gameId: route.gameId,
      cause: error instanceof Error ? error.name : "UnknownError",
      ...(transportCode(error) ? { causeCode: transportCode(error) } : {}),
    });
    return {
      ...base,
      error: matchRequestErrorMessage(),
    };
  }

  return base;
}

// Only idempotent bootstrap GETs use this policy. A long outage still returns the
// normal error screen; short development restarts must not strand a healthy match.
const BOOTSTRAP_RETRY_DELAYS_MS = [250, 750] as const;
const TRANSIENT_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_SOCKET",
]);
function transportCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const nested = "cause" in error ? error.cause : undefined;
  const code =
    nested && typeof nested === "object" && "code" in nested
      ? nested.code
      : "code" in error
        ? error.code
        : undefined;
  return typeof code === "string" && TRANSIENT_CODES.has(code) ? code : undefined;
}
function retryableTransportError(error: unknown): boolean {
  if (transportCode(error)) return true;
  // Browser fetch failures have no standardized code. Do not retry arbitrary
  // TypeErrors from configuration or application code.
  return (
    error instanceof TypeError &&
    /^(fetch failed|Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.)$/i.test(
      error.message,
    )
  );
}
async function waitForBootstrapRetry(delay: number, signal?: AbortSignal | null): Promise<void> {
  signal?.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, delay);
    signal?.addEventListener("abort", abort, { once: true });
  });
}
async function fetchBootstrapGet(
  fetcher: typeof fetch,
  url: string,
  init: RequestInit,
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    init.signal?.throwIfAborted();
    try {
      const response = await fetcher(url, init);
      if (
        ![502, 503, 504].includes(response.status) ||
        attempt === BOOTSTRAP_RETRY_DELAYS_MS.length
      )
        return response;
      // Release the discarded connection before trying again. A broken response
      // stream must not prevent recovery from its already-retryable status.
      await response.body?.cancel().catch(() => {});
    } catch (error) {
      if (
        init.signal?.aborted ||
        !retryableTransportError(error) ||
        attempt === BOOTSTRAP_RETRY_DELAYS_MS.length
      )
        throw error;
    }
    await waitForBootstrapRetry(BOOTSTRAP_RETRY_DELAYS_MS[attempt]!, init.signal);
  }
}

function matchRequestErrorMessage(status?: number): string {
  if (status === 404 || status === 410) {
    // A 404 also protects private matches. Do not claim a confirmed expiry or
    // result when the API cannot distinguish absence from restricted access.
    return "This match may have expired after inactivity, ended, or no longer be accessible to you. You can return to matchmaking to start another match.";
  }
  if (status === 401 || status === 403) {
    return "You don't have access to this match. Check that you're signed in with the account you used to join, then try again.";
  }
  return "We couldn't load this match right now. Please try again in a moment.";
}

export function participantIsPremium(participant: Participant | null | undefined): boolean {
  if (!participant) {
    return false;
  }
  if (typeof participant.isPremium === "boolean") {
    return participant.isPremium;
  }
  return Boolean(participant.subscriptionTier && participant.subscriptionTier !== "free");
}

export function forwardedRequestHeaders(request: Request): Headers {
  const headers = new Headers();
  const cookie = request.headers.get("cookie");
  const authorization = request.headers.get("authorization");
  if (cookie) {
    headers.set("cookie", cookie);
  }
  if (authorization) {
    headers.set("authorization", authorization);
  }
  return headers;
}

function decodePathSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

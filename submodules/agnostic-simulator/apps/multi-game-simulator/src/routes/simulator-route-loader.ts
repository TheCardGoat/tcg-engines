import type { LoaderFunctionArgs, Params } from "react-router";
import { data as routeResponse, redirect, redirectDocument } from "react-router";

import { practiceRedirect } from "./lorcana-practice-alias";
import { runtimeApiEnvForServer } from "../runtime/gameRuntimeApi";
import { isGameSlug } from "../simulator/games";
import {
  fetchSharedSimulatorRouteDataForRoute,
  type SharedSimulatorRouteParams,
  type SimulatorRouteKind,
} from "../simulator/routeData";

/**
 * Server-safe loader boundary for simulator routes.
 *
 * Keep game pages and the route registry out of this module. Test-fixture
 * routes import it during SSR, then load the selected game surface in the
 * browser after hydration.
 */
export function makeSimulatorRouteLoader(
  routeKind: SimulatorRouteKind,
  resumeQuickPractice?: typeof import("../games/lorcana/quick-practice.server").resumeQuickPractice,
) {
  return async function simulatorRouteLoader({ request, params }: LoaderFunctionArgs) {
    const route = buildSimulatorRouteParams(routeKind, params);
    if (
      route.gameSlug === "lorcana" &&
      routeKind === "live-match" &&
      (route.matchId === "local" || route.gameId === "local")
    )
      throw practiceRedirect(request, true);
    const headers = new Headers();
    const data = await fetchSharedSimulatorRouteDataForRoute({
      request,
      route,
      env: runtimeApiEnvForServer(process.env),
      onSetCookie: (cookie) => headers.append("Set-Cookie", cookie),
    });
    const session = data.session;
    if (route.gameSlug === "lorcana" && routeKind === "live-match") {
      if (data.archivedReplay)
        throw redirectDocument(
          `/lorcana/simulator/replay/${encodeURIComponent(data.archivedReplay)}`,
          { headers },
        );
      if (
        resumeQuickPractice &&
        session?.phase === "playing" &&
        session.game.authority === "client" &&
        session.match.matchType === "practice_vs_bot" &&
        session.viewer.role === "player"
      ) {
        // The quick-match settings can expire before a saved board. The seat
        // still restores from the authenticated gateway's full checkpoint.
        let savedPractice;
        try {
          const saved = await resumeQuickPractice(request, session.game.gameId);
          if (
            saved.session.gameProfileId === session.viewer.actorId &&
            saved.session.matchId === session.match.matchId
          )
            savedPractice = saved.session.deckConfig;
        } catch {
          /* Older saves can have only the gateway checkpoint. */
        }
        headers.set("Cache-Control", "private, no-store");
        return routeResponse({ ...data, savedPractice }, { headers });
      }
    }
    if (
      routeKind === "match-landing" &&
      route.gameSlug &&
      route.matchId &&
      data.matchResolution?.currentGameId
    ) {
      const url = new URL(request.url);
      url.pathname = `/${route.gameSlug}/simulator/matches/${encodeURIComponent(route.matchId)}/games/${encodeURIComponent(data.matchResolution.currentGameId)}`;
      throw redirect(url.pathname + url.search, { headers });
    }
    return routeResponse(data, { headers });
  };
}

export function buildSimulatorRouteParams(
  routeKind: SimulatorRouteKind,
  params: Params,
): SharedSimulatorRouteParams {
  const rawGameSlug = params.gameSlug;
  const gameSlug = rawGameSlug && isGameSlug(rawGameSlug) ? rawGameSlug : null;
  const route: SharedSimulatorRouteParams = { gameSlug, routeKind };
  if (params.matchId) {
    route.matchId = params.matchId;
  }
  if (params.gameId) {
    route.gameId = params.gameId;
  }
  return route;
}

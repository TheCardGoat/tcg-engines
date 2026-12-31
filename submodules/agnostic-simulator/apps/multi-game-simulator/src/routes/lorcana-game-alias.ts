import { redirectDocument, type LoaderFunctionArgs } from "react-router";
import { z } from "zod";
import { playUrl, runtimeApiEnvForServer } from "../runtime/gameRuntimeApi";
import { forwardedRequestHeaders } from "../simulator/routeData";

const resolutionSchema = z.object({ matchId: z.string().min(1), gameId: z.string().min(1) });
const lobby = "/lorcana/matchmaking";

function lobbyReturnPath(url: URL): string | undefined {
  const value = url.searchParams.get("returnTo");
  if (!value || !URL.canParse(value, url.origin)) return;
  const target = new URL(value, url.origin);
  // A TLS-terminating proxy can present HTTP to the app for an HTTPS bookmark.
  const sameHost =
    target.host === url.host &&
    (target.protocol === url.protocol ||
      (url.protocol === "http:" && target.protocol === "https:"));
  const sameDevHost =
    (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
    target.hostname === url.hostname &&
    target.protocol === url.protocol;
  if (
    (sameHost || sameDevHost) &&
    !target.username &&
    !target.password &&
    (target.pathname === lobby || target.pathname.startsWith(lobby + "/"))
  ) {
    return value.startsWith("/") && !value.startsWith("//")
      ? target.pathname + target.search + target.hash
      : target.href;
  }
}

export async function loader({ params, request }: Pick<LoaderFunctionArgs, "params" | "request">) {
  const gameId = params.gameId;
  if (!gameId) throw new Response("Match not found", { status: 404 });
  const api = playUrl(
    "lorcana",
    "/matches/resolve/" + encodeURIComponent(gameId),
    runtimeApiEnvForServer(process.env),
  );
  const result = await fetch(api, {
    headers: forwardedRequestHeaders(request),
    signal: request.signal,
    redirect: "error",
  });
  if (result.status === 404 || result.status === 403 || result.status === 401) {
    throw new Response("Match not found", { status: 404 });
  }
  if (!result.ok) throw new Response("Match service unavailable", { status: 502 });
  const resolution = resolutionSchema.safeParse(await result.json());
  if (!resolution.success || resolution.data.gameId !== gameId) {
    throw new Response("Invalid match resolution", { status: 502 });
  }
  const path =
    "/lorcana/simulator/matches/" +
    encodeURIComponent(resolution.data.matchId) +
    "/games/" +
    encodeURIComponent(gameId);
  const returnTo = lobbyReturnPath(new URL(request.url));
  return redirectDocument(returnTo ? path + "?" + new URLSearchParams({ returnTo }) : path, {
    status: 303,
    headers: { "Cache-Control": "private, no-store", Vary: "Authorization, Cookie" },
  });
}

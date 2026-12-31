const DEFAULT_PLATFORM_MATCHMAKING_URL = "https://tcg.online/lorcana/matchmaking";
const PLATFORM_MATCHMAKING_PATH = "/lorcana/matchmaking";

export function configuredPlatformLobby(configuredUrl?: string): URL {
  try {
    const candidate = new URL(configuredUrl?.trim() || DEFAULT_PLATFORM_MATCHMAKING_URL);
    if (
      (candidate.protocol === "http:" || candidate.protocol === "https:") &&
      candidate.pathname.replace(/\/$/, "") === PLATFORM_MATCHMAKING_PATH
    ) {
      candidate.pathname = PLATFORM_MATCHMAKING_PATH;
      candidate.search = "";
      candidate.hash = "";
      return candidate;
    }
  } catch {
    // Fall through to the production default.
  }

  return new URL(DEFAULT_PLATFORM_MATCHMAKING_URL);
}

function isAllowedReturnUrl(candidate: URL, platformBase: URL): boolean {
  const isSameLoopbackHostAcrossDevPorts =
    candidate.protocol === platformBase.protocol &&
    candidate.hostname === platformBase.hostname &&
    (candidate.hostname === "localhost" || candidate.hostname === "127.0.0.1");

  return (
    (candidate.origin === platformBase.origin || isSameLoopbackHostAcrossDevPorts) &&
    (candidate.pathname === PLATFORM_MATCHMAKING_PATH ||
      candidate.pathname.startsWith(`${PLATFORM_MATCHMAKING_PATH}/`))
  );
}

export function resolvePlatformMatchmakingReturnUrl(
  currentUrl: URL,
  configuredUrl?: string,
  fallbackSuffix = "",
): string {
  // Simulator and matchmaking are mounted behind the same platform origin.
  // Deriving the lobby from the active page prevents a stale `returnTo` value
  // (or a production value in a staging configuration) from crossing domains.
  // Keep the configured value only as a defensive fallback for non-web URLs.
  const platformBase =
    currentUrl.protocol === "http:" || currentUrl.protocol === "https:"
      ? new URL(`${currentUrl.origin}${PLATFORM_MATCHMAKING_PATH}`)
      : configuredPlatformLobby(configuredUrl);

  // Explicit subroutes (atelier, replays, …) are intentional CTAs. Prefer them
  // over a generic matchmaking `returnTo`, which would otherwise send the
  // player back to the lobby root after a hosted match.
  const suffix = fallbackSuffix.replace(/^\/+|\/+$/g, "");
  if (suffix) {
    platformBase.pathname = `${PLATFORM_MATCHMAKING_PATH}/${suffix}`;
    return platformBase.toString();
  }

  const returnTo = currentUrl.searchParams.get("returnTo");
  if (returnTo) {
    try {
      const candidate = new URL(returnTo);
      if (isAllowedReturnUrl(candidate, platformBase)) return candidate.toString();
    } catch {
      // Ignore malformed return targets and use the configured platform URL.
    }
  }

  return platformBase.toString();
}

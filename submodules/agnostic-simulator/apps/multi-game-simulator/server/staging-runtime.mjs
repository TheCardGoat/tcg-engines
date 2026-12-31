/**
 * Staging's consolidated API hosts the Riftbound runtime alongside platform.
 * @param {Record<string, string | undefined>} current
 * @returns {Record<string, string | undefined>}
 */
export function simulatorRuntimeEnvironment(current) {
  if (current.RAILWAY_ENVIRONMENT_NAME !== "staging") return current;
  const raw = current.GAME_RUNTIME_API_INTERNAL_URLS?.trim();
  let urls;
  try {
    urls = JSON.parse(raw ?? "");
  } catch (cause) {
    throw new Error("Staging simulator requires an internal runtime API origin map", { cause });
  }
  if (!urls || Array.isArray(urls) || typeof urls !== "object") {
    throw new Error("Staging simulator requires an internal runtime API origin map");
  }
  if (typeof urls.riftbound === "string" && urls.riftbound.trim()) return current;
  if (typeof urls.platform !== "string" || !urls.platform.trim()) {
    throw new Error("Staging simulator requires the private platform API origin for Riftbound");
  }
  return {
    ...current,
    GAME_RUNTIME_API_INTERNAL_URLS: JSON.stringify({ ...urls, riftbound: urls.platform }),
  };
}

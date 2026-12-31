export const GATEWAY_PACKET_LOG_STORAGE_KEY = "tcg:gateway-packet-log";

/**
 * ?gatewayLog=1 (or gatewayDebug=1) enables packet logging; =0 disables it.
 * Explicit query preferences persist across navigation and override storage.
 * Otherwise logging is on when the localStorage flag is "1", off when it is "0",
 * and otherwise defaults to ON on staging hosts so QA sees every gateway
 * packet (both directions) without manual setup.
 */
export function isGatewayPacketLoggingEnabled(): boolean {
  try {
    const params = new URLSearchParams(globalThis.location?.search ?? "");
    for (const name of ["gatewayLog", "gatewayDebug"]) {
      const value = params.get(name)?.trim().toLowerCase();
      const enabled = ["1", "true", "on"].includes(value ?? "")
        ? true
        : ["0", "false", "off"].includes(value ?? "")
          ? false
          : undefined;
      if (enabled === undefined) continue;
      try {
        globalThis.localStorage?.setItem(GATEWAY_PACKET_LOG_STORAGE_KEY, enabled ? "1" : "0");
      } catch {
        // An explicit URL preference still works when browser storage is blocked.
      }
      return enabled;
    }
  } catch {
    // Fall back to the stored preference outside a browser.
  }
  try {
    const flag = globalThis.localStorage?.getItem(GATEWAY_PACKET_LOG_STORAGE_KEY);
    if (flag === "1") return true;
    if (flag === "0") return false;
    return isStagingHost();
  } catch {
    return false;
  }
}

export function isStagingHost(): boolean {
  try {
    const hostname = globalThis.location?.hostname ?? "";
    return hostname === "staging.cardgoat.org" || hostname.startsWith("staging.");
  } catch {
    return false;
  }
}

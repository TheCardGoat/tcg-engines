import { afterEach, describe, expect, it, vi } from "vitest";
import { GATEWAY_PACKET_LOG_STORAGE_KEY, isGatewayPacketLoggingEnabled } from "./debug";

afterEach(() => vi.unstubAllGlobals());

function setup(search = "", stored: string | null = null, hostname = "tcg.online") {
  vi.stubGlobal("location", { search, hostname });
  const storage = { getItem: vi.fn(() => stored), setItem: vi.fn() };
  vi.stubGlobal("localStorage", storage);
  return storage;
}

describe("gateway packet logging", () => {
  it.each(["1", "true", "on"])("enables logging with gatewayLog=%s", (value) => {
    const storage = setup(`?gatewayLog=${value}`, "0");
    expect(isGatewayPacketLoggingEnabled()).toBe(true);
    expect(storage.setItem).toHaveBeenCalledWith(GATEWAY_PACKET_LOG_STORAGE_KEY, "1");
  });

  it.each(["0", "false", "off"])("disables logging with gatewayLog=%s", (value) => {
    const storage = setup(`?gatewayLog=${value}`, "1", "staging.cardgoat.org");
    expect(isGatewayPacketLoggingEnabled()).toBe(false);
    expect(storage.setItem).toHaveBeenCalledWith(GATEWAY_PACKET_LOG_STORAGE_KEY, "0");
  });

  it("supports the existing gatewayDebug alias", () => {
    setup("?gatewayDebug=TRUE");
    expect(isGatewayPacketLoggingEnabled()).toBe(true);
  });

  it("ignores invalid query values and preserves the stored preference", () => {
    const storage = setup("?gatewayLog=maybe", "1");
    expect(isGatewayPacketLoggingEnabled()).toBe(true);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("honors an explicit query when storage is unavailable", () => {
    setup("?gatewayLog=1");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("Storage blocked");
      },
    });
    expect(isGatewayPacketLoggingEnabled()).toBe(true);
  });

  it("retains staging defaults and production opt-in", () => {
    setup("", null, "staging.cardgoat.org");
    expect(isGatewayPacketLoggingEnabled()).toBe(true);
    setup();
    expect(isGatewayPacketLoggingEnabled()).toBe(false);
  });
});

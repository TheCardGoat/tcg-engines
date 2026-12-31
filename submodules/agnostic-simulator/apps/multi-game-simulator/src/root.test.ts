import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ClientLoaderFunctionArgs, LoaderFunctionArgs } from "react-router";

const resolveGatewayTicketMock = vi.hoisted(() => vi.fn());
const initRootSocketMock = vi.hoisted(() => vi.fn());
const fetchSharedSimulatorRouteDataMock = vi.hoisted(() => vi.fn());

vi.mock("../server/gateway-ticket", () => ({
  resolveGatewayTicket: resolveGatewayTicketMock,
}));

vi.mock("./lib/gateway/root-socket", () => ({
  initRootSocket: initRootSocketMock,
}));

vi.mock("./simulator/routeData", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./simulator/routeData")>()),
  fetchSharedSimulatorRouteData: fetchSharedSimulatorRouteDataMock,
}));

type RootModule = typeof import("./root");

let loader: RootModule["loader"];
let clientLoader: RootModule["clientLoader"];

function makeLoaderArgs(
  url: string,
  authResult: unknown = {
    status: "session_missing",
    reason: "no_cookie",
  },
): LoaderFunctionArgs {
  return {
    request: new Request(url),
    params: {},
    context: {
      get: vi.fn(() => authResult),
    },
  } as unknown as LoaderFunctionArgs;
}

function makeClientLoaderArgs(
  serverData: Awaited<ReturnType<RootModule["loader"]>>,
): ClientLoaderFunctionArgs {
  return {
    serverLoader: vi.fn(async () => serverData),
  } as unknown as ClientLoaderFunctionArgs;
}

beforeEach(async () => {
  vi.clearAllMocks();
  initRootSocketMock.mockReturnValue(undefined);
  fetchSharedSimulatorRouteDataMock.mockResolvedValue({ matchPageData: null });
  resolveGatewayTicketMock.mockResolvedValue({
    status: "ticket_failed",
    reason: "missing_credentials",
  });
  const mod = await import("./root");
  loader = mod.loader;
  clientLoader = mod.clientLoader;
});

describe("root auth bootstrap", () => {
  it("smoke-tests the root routing surface", async () => {
    const root = await import("./root");
    // Server-rendered responses opt out of shared caching.
    const responseHeaders = root.headers();
    expect(responseHeaders["Cache-Control"]).toBeTruthy();
    expect(Object.keys(responseHeaders).length).toBeGreaterThan(0);
    // The root loader resolves a plain simulator request into route data.
    const serverData = await loader(makeLoaderArgs("https://tcg.online/simulator"));
    expect(serverData).toBeDefined();
  });

  it("opens the Naruto gateway namespace for multiplayer", async () => {
    const serverData = await loader(makeLoaderArgs("https://tcg.online/naruto/simulator"));

    await clientLoader(makeClientLoaderArgs(serverData));

    expect(initRootSocketMock).toHaveBeenCalledWith(
      expect.objectContaining({ gameSlug: "naruto" }),
    );
  });

  it("initializes the active Riftbound root gateway", async () => {
    const serverData = await loader(makeLoaderArgs("https://tcg.online/riftbound/simulator"));

    const clientData = await clientLoader(makeClientLoaderArgs(serverData));

    expect(initRootSocketMock).toHaveBeenCalledWith(
      expect.objectContaining({ gameSlug: "riftbound" }),
    );
    expect(clientData.rootSocketReady).toBe(true);
  });

  it("leaves live-session identity and connection ownership to the route", async () => {
    const serverData = await loader(
      makeLoaderArgs(
        "https://tcg.online/flesh-and-blood/simulator/matches/m1/games/g1?playerId=forged&ticket=forged",
      ),
    );
    expect(fetchSharedSimulatorRouteDataMock).not.toHaveBeenCalled();
    expect(resolveGatewayTicketMock).not.toHaveBeenCalled();
    expect(serverData.sessionRoute).toBe(true);
    await clientLoader(makeClientLoaderArgs(serverData));
    expect(initRootSocketMock).not.toHaveBeenCalled();
  });
});

describe("root share metadata", () => {
  it.each([
    ["/riftbound/simulator/practice?mode=bot", "Riftbound Practice vs Bot | TCG Online"],
    ["/cyberpunk/simulator/tutorial", "Cyberpunk Tutorial | TCG Online"],
    ["/riftbound/simulator/practice?demo=1", "Riftbound Free Demo | TCG Online"],
  ])("renders metadata without authenticated loader data for %s", async (path, title) => {
    const { meta } = await import("./root");
    const url = new URL(path, "https://tcg.online");
    const tags = meta({
      data: undefined,
      loaderData: undefined,
      params: {},
      location: {
        pathname: url.pathname,
        search: url.search,
        hash: "",
        state: null,
        key: "default",
      },
      matches: [],
    });
    expect(tags).toContainEqual({ property: "og:title", content: title });
    expect(tags).toContainEqual({ name: "twitter:card", content: "summary_large_image" });
  });
});

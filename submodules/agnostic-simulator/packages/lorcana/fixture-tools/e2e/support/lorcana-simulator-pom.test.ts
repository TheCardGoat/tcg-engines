import { describe, expect, it } from "bun:test";

import { resolveBrowserRouteState } from "../../src/lib/features/simulator-devtools/harness/browser-route.js";
import { buildLorcanaHarnessPath } from "./lorcana-simulator-pom.js";

describe("lorcana-simulator-pom", () => {
  it("uses the mounted simulator test route by default", () => {
    const path = buildLorcanaHarnessPath({
      fixtureId: "pre-game",
      view: "playerOne",
    });

    expect(path.startsWith("/lorcana/simulator/tests/test?")).toBe(true);
    expect(path).toContain("fixtureId=pre-game");
    expect(path).toContain("view=playerOne");
    expect(path).not.toContain("aiPlayMode");
  });

  it("can keep the bot paused when a test plays both seats", () => {
    const path = buildLorcanaHarnessPath({ fixtureId: "pre-game", aiPlayMode: "step" });
    expect(new URL(path, "http://example.test").searchParams.get("aiPlayMode")).toBe("step");
  });

  it("round-trips async transport params through the browser route parser", async () => {
    const path = buildLorcanaHarnessPath({
      fixtureId: "pre-game",
      view: "playerTwo",
      transport: "async",
      latencyMs: 250,
      latencyModel: "rtt",
    });
    const state = await resolveBrowserRouteState(new URL(`http://example.test${path}`));

    expect(state.fixtureId).toBe("pre-game");
    expect(state.view).toBe("playerTwo");
    expect(state.browserTransport).toEqual({
      mode: "async",
      latencyMs: 250,
      latencyModel: "rtt",
    });
  });
});

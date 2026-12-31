import { afterEach, describe, expect, it } from "bun:test";
import { parseRuntimeExecutionProfile, type RuntimeExecutionProfile } from "./execution-profile.js";
import {
  __resetGameAdapterRegistryForTests,
  getGameAdapter,
  registerGameAdapter,
  registerGameAdapterProfile,
} from "./registry.js";
import type { GameAdapter } from "./types.js";

const profile: RuntimeExecutionProfile = {
  id: "riftbound-automated",
  version: 1,
  authority: "rules-engine",
};
function adapter(executionProfile?: RuntimeExecutionProfile): GameAdapter {
  return {
    slug: "riftbound",
    executionProfile,
    createGameId: () => "game",
    generateUserName: (id) => id,
    buildCardInstances: () => ({ cardInstances: {}, owners: {} }),
    getCardById: () => null,
    validateDeckForFormat: (formatId) => ({ formatId, label: "test", valid: true, rules: [] }),
  };
}

afterEach(__resetGameAdapterRegistryForTests);

describe("versioned execution profiles", () => {
  it("keeps manual/default play and explicit execution independent", () => {
    const manual = adapter();
    const automated = adapter(profile);
    registerGameAdapter(manual);
    registerGameAdapterProfile(automated);
    expect(getGameAdapter("riftbound")).toBe(manual);
    expect(getGameAdapter("riftbound", profile)).toBe(automated);
  });

  it("rejects absent versions and authority downgrades without selecting the default", () => {
    registerGameAdapter(adapter());
    registerGameAdapterProfile(adapter(profile));
    expect(() => getGameAdapter("riftbound", { ...profile, version: 2 })).toThrow();
    expect(() => getGameAdapter("riftbound", { ...profile, authority: "manual" })).toThrow();
    expect(() => getGameAdapter("lorcana", profile)).toThrow();
    expect(() =>
      registerGameAdapterProfile(adapter({ ...profile, authority: "manual" })),
    ).toThrow();
    expect(() => registerGameAdapter(adapter(profile))).toThrow();
    expect(() => registerGameAdapterProfile(adapter())).toThrow();
  });

  it.each([
    null,
    {},
    { ...profile, version: 0 },
    { ...profile, version: 1.5 },
    { ...profile, id: "../../manual" },
    { ...profile, authority: "client" },
    { ...profile, fallback: true },
  ])("rejects malformed stored profile %j", (value) => {
    expect(() => parseRuntimeExecutionProfile(value)).toThrow();
  });
});

import { describe, expect, it } from "vitest";
import { riftboundBoardProfiles } from "./board-layout";
import { battlefieldEnvironment, battlefieldEnvironments } from "./battlefield-environments";

describe("battlefield environments", () => {
  it("provides proportional WebP resolutions for every board profile and location", () => {
    for (const environment of battlefieldEnvironments) {
      for (const profile of riftboundBoardProfiles(2)) {
        const sources = environment.artwork[profile.id];
        expect(sources).toHaveLength(2);
        expect(sources[1]!.width).toBeGreaterThan(sources[0].width);
        for (const source of sources) {
          expect(source.width / source.height).toBeCloseTo(profile.fieldAspect);
          expect(source.src).toBe(
            `https://cdn.tcg.online/public/riftbound/simulator/battlefields/${environment.slug}/profile-v1/${profile.id}-${source.width}.webp`,
          );
        }
      }
    }
  });
  it("covers 76 distinct environments with unambiguous printing aliases", () => {
    expect(battlefieldEnvironments).toHaveLength(76);
    const ids = battlefieldEnvironments.flatMap((environment) => [...environment.cardIds]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const environment of battlefieldEnvironments) {
      for (const id of environment.cardIds) expect(battlefieldEnvironment(id)).toBe(environment);
    }
  });
  it("resolves alternate printings to the same environment", () => {
    const alternate = battlefieldEnvironments.find(
      (environment) => environment.cardIds.length > 1,
    )!;
    expect(battlefieldEnvironment(alternate.cardIds[0]!)).toBe(
      battlefieldEnvironment(alternate.cardIds[1]!),
    );
    expect(battlefieldEnvironment("unl-t01")?.slug).toBe("baron-pit");
    expect(battlefieldEnvironment("unl-t03")?.slug).toBe("brush");
    expect(battlefieldEnvironment("unknown")).toBeUndefined();
  });
});

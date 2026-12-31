import { describe, expect, it } from "vitest";
import { createRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { arenaZones } from "./arena-layout";
import {
  isLandscapePhone,
  riftboundBoardLayout,
  riftboundBoardProfiles,
  riftboundPhoneLayout,
} from "./board-layout";
import { fitBoardProfiles } from "@tcg/simulator-presentation/board-layout";

describe("Riftbound landscape phone", () => {
  it.each([
    [568, 320],
    [667, 375],
    [844, 390],
    [932, 430],
  ])("keeps both hands, bases, piles and fields inside %i × %i", (width, height) => {
    expect(isLandscapePhone({ width, height })).toBe(true);
    expect(isLandscapePhone({ width: height, height: width })).toBe(false);
    const state = createRiftboundClientMatchStateV1(
      ["p1", "p2"],
      { cardInstances: {}, owners: { p1: [], p2: [] } },
      {},
    );
    const multiplayer: typeof state = { ...state, players: ["p1", "p2", "p3"] };
    for (const table of [state, multiplayer]) {
      const { rect, profile, scale, opponentBand, localBand } = riftboundPhoneLayout(
        { width, height },
        table.players.length,
      );
      expect(rect.left).toBe(0);
      expect(rect.width).toBe(width);
      expect(profile.baseInset! * scale).toBeGreaterThanOrEqual(104);
      expect(rect.left * 2 + rect.width).toBe(width);
      expect(rect.height + opponentBand + localBand).toBe(height);
      expect(profile.width * scale).toBeCloseTo(rect.width);
      expect(profile.height * scale).toBeCloseTo(rect.height);
      const zones = arenaZones(table, "p1", profile, scale);
      expect(zones.filter((zone) => zone.ownerId === "shared")).toHaveLength(table.players.length);
      for (const zone of zones.filter((zone) => zone.zone !== "battlefields")) {
        expect(Math.abs(zone.x) + zone.width / 2).toBeLessThanOrEqual(profile.width / 2);
        expect(Math.abs(zone.z) + zone.depth / 2).toBeLessThanOrEqual(profile.height / 2);
        expect(zone.depth * scale).toBeGreaterThan(40);
      }
    }
  });
});

describe("Riftbound fitted board", () => {
  it("uses tighter margins for the fields while keeping readable bases and the card scale", () => {
    const size = { width: 1113, height: 832 };
    const layout = riftboundBoardLayout(size, 2);
    const original = fitBoardProfiles(riftboundBoardProfiles(2), {
      left: 0,
      top: layout.identityOpponentBand - 24,
      width: size.width,
      height: size.height - layout.identityOpponentBand - layout.identityLocalBand + 48,
    });
    expect(layout.scale).toBe(original.scale);
    expect(layout.profile.fieldWidth).toBe(original.profile.fieldWidth);
    expect(layout.profile.fieldDepth).toBeGreaterThan(original.profile.fieldDepth);
    expect(layout.rect.top + layout.rect.height / 2).toBeCloseTo(
      (size.height + layout.opponentBand - layout.localBand) / 2,
    );
    expect(layout.profile.baseDepth * layout.scale).toBeCloseTo(164);
    expect(layout.handOverlap).toBe(20);
    expect(layout.rect.top + layout.rect.height).toBeCloseTo(
      size.height - layout.localBand + layout.handOverlap,
    );
  });
  it.each([390, 650, 980, 1296])(
    "extends the base between runes and deck piles at %s px",
    (width) => {
      const state = createRiftboundClientMatchStateV1(
        ["p1", "p2"],
        { cardInstances: {}, owners: { p1: [], p2: [] } },
        {},
      );
      const layout = riftboundBoardLayout({ width, height: 796 }, 2);
      const bases = arenaZones(state, "p1", layout.profile, layout.scale).filter(
        (zone) => zone.zone === "base",
      );
      const local = bases[0]!;
      const rival = bases[1]!;
      const boardWidth = layout.profile.width;
      expect(local.x - local.width / 2 + boardWidth / 2).toBeCloseTo(boardWidth * 0.27);
      expect((boardWidth / 2 - local.x - local.width / 2) * layout.scale).toBeGreaterThanOrEqual(
        Math.min(96, boardWidth * layout.scale * 0.25) - 0.01,
      );
      expect(rival.x).toBeCloseTo(-local.x);
      expect(rival.width).toBe(local.width);
    },
  );
  it("uses the narrow desktop width without distorting the fields", () => {
    const layout = riftboundBoardLayout({ width: 773, height: 832 }, 2);
    expect(layout.profile.id).toBe("balanced");
    expect(layout.rect.width / 773).toBeGreaterThan(0.95);
    expect(layout.profile.fieldWidth / layout.profile.fieldDepth).toBe(1);
    expect(layout.profile.baseDepth).toBeGreaterThanOrEqual(1.15);
  });
  it.each([
    [1672, 941, "wide"],
    [768, 1024, "balanced"],
    [390, 844, "portrait"],
  ])("uses the available space at %s × %s", (width, height, profile) => {
    expect(
      riftboundBoardLayout({ width: Number(width), height: Number(height) }, 2).profile.id,
    ).toBe(profile);
  });

  it("keeps every playing zone within the camera across sizes and field counts", () => {
    const duel = createRiftboundClientMatchStateV1(
      ["p1", "p2"],
      { cardInstances: {}, owners: { p1: [], p2: [] } },
      {},
    );
    const multiplayer: typeof duel = { ...duel, players: ["p1", "p2", "p3"] };
    for (const width of [280, 320, 390, 540, 679, 680, 768, 999, 1000, 1280, 1920, 3440]) {
      for (const height of [300, 390, 540, 720, 844, 1024, 1200, 2160]) {
        for (const state of [duel, multiplayer]) {
          const count = state.players.length;
          const { rect, profile, scale, opponentBand, localBand, handOverlap } =
            riftboundBoardLayout({ width, height }, count);
          expect(rect.left).toBeGreaterThanOrEqual(-1e-8);
          expect(rect.top).toBeGreaterThanOrEqual(opponentBand - handOverlap - 1e-8);
          expect(rect.left + rect.width).toBeLessThanOrEqual(width + 1e-8);
          expect(rect.top + rect.height).toBeLessThanOrEqual(
            height - localBand + handOverlap + 1e-8,
          );
          expect(rect.width / profile.width).toBeCloseTo(rect.height / profile.height);
          for (const zone of arenaZones(state, "p1", profile).filter(
            (zone) => zone.zone !== "battlefields",
          )) {
            expect(Math.abs(zone.x) + zone.width / 2).toBeLessThanOrEqual(profile.width / 2 + 1e-8);
            expect(Math.abs(zone.z) + zone.depth / 2).toBeLessThanOrEqual(
              profile.height / 2 + 1e-8,
            );
            if (zone.ownerId === "shared")
              expect(zone.width / zone.depth).toBeCloseTo(profile.fieldAspect);
          }
          // DOM resource rows and the camera's central field have identical edges.
          expect(profile.rowDepth * scale).toBeCloseTo(
            (rect.height - profile.fieldDepth * scale) / 2,
          );
        }
      }
    }
  });
  it("keeps field proportions fixed when a third battlefield arrives", () => {
    for (const count of [2, 3]) {
      expect(
        riftboundBoardProfiles(count).map((profile) => profile.fieldWidth / profile.fieldDepth),
      ).toEqual([2, 1, 2 / 3]);
    }
  });
});

it("reserves the left column once and aligns the bases with the counters in a duel", () => {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    { cardInstances: {}, owners: { p1: [], p2: [] } },
    {},
  );
  for (const width of [480, 568, 667, 844, 932]) {
    const { rect, profile, scale } = riftboundPhoneLayout({ width, height: 320 }, 2, true);
    expect(rect.left).toBeGreaterThanOrEqual(54);
    expect(rect.left + rect.width).toBe(width);
    const bases = arenaZones(state, "p1", profile, scale).filter((zone) => zone.zone === "base");
    expect(bases).toHaveLength(2);
    for (const zone of bases) {
      const midpoint = rect.left + rect.width / 2 + zone.x * scale;
      expect(midpoint - (zone.width * scale) / 2).toBeCloseTo(
        rect.left + Math.round(width * 0.085),
      );
      expect(midpoint + (zone.width * scale) / 2).toBeCloseTo(width - Math.round(width * 0.35));
    }
  }
});

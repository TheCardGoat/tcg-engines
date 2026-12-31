import { describe, expect, it } from "vitest";
import { fitBoard, fitBoardProfiles } from "./board-layout";

describe("uniform board fitting", () => {
  it("contains the complete board and centers unused space", () => {
    const fitted = fitBoard(
      { width: 20, height: 10 },
      { left: 12, top: 24, width: 300, height: 400 },
    );
    expect(fitted).toEqual({ scale: 15, rect: { left: 12, top: 149, width: 300, height: 150 } });
    const portrait = fitBoard(
      { width: 10, height: 20 },
      { left: 0, top: 0, width: 400, height: 100 },
    );
    expect(portrait.rect).toEqual({ left: 175, top: 0, width: 50, height: 100 });
  });
  it("has finite, non-negative geometry before measurement and in collapsed containers", () => {
    expect(
      fitBoard({ width: 10, height: 20 }, { left: 0, top: 0, width: 0, height: 0 }).scale,
    ).toBe(0);
    expect(() =>
      fitBoard({ width: 0, height: 20 }, { left: 0, top: 0, width: 300, height: 400 }),
    ).toThrow();
  });
  it("selects by useful playing area, not browser/device labels", () => {
    const profiles = [
      { id: "wide", width: 20, height: 10, playArea: 180 },
      { id: "tall", width: 10, height: 20, playArea: 180 },
    ];
    expect(
      fitBoardProfiles(profiles, { left: 0, top: 0, width: 800, height: 400 }).profile.id,
    ).toBe("wide");
    expect(
      fitBoardProfiles(profiles, { left: 0, top: 0, width: 400, height: 800 }).profile.id,
    ).toBe("tall");
  });
});

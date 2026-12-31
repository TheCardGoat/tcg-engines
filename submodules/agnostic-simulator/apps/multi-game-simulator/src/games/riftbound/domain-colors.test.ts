import { expect, it } from "vitest";
import { legendColors, scoreProgress } from "./domain-colors";
it("uses printed domain order and normalizes domain casing", () => {
  expect(legendColors(["Calm", "Mind"])).toEqual({ turn: "#4c8734", focus: "#2878a5" });
  expect(legendColors(["Fury", "Chaos"])).toEqual({ turn: "#b13c39", focus: "#7f509c" });
  expect(legendColors(["Mind", "Mind"])).toEqual({ turn: "#2878a5", focus: "#2878a5" });
  expect(legendColors([])).toEqual({ turn: "#b99c60", focus: "#8ca9ae" });
});
it("fills towards the actual victory target without overflow", () => {
  expect(scoreProgress(4, 8)).toBe(0.5);
  expect(scoreProgress(6, 8)).toBe(0.75);
  expect(scoreProgress(4, 12)).toBe(1 / 3);
  expect(scoreProgress(9, 8)).toBe(1);
  expect(scoreProgress(-1, 8)).toBe(0);
  expect(scoreProgress(0, 0)).toBe(0);
});

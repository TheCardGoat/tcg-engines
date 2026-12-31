import { expect, test } from "vitest";
import { coverArtworkCrop, joinedArtworkAspect } from "./artwork-crop";

test.each([0.5, 5 / 7, 1, 2])("preserves image proportions at target aspect %s", (aspect) => {
  const region = { x: 0.12, y: 0.14, width: 0.76, height: 0.36 };
  const crop = coverArtworkCrop(region, 744 / 1039, aspect);
  expect((crop.width * 744) / (crop.height * 1039)).toBeCloseTo(aspect);
  expect(crop.x).toBeGreaterThanOrEqual(region.x);
  expect(crop.y).toBeGreaterThanOrEqual(region.y);
  expect(crop.x + crop.width).toBeLessThanOrEqual(region.x + region.width);
  expect(crop.y + crop.height).toBeLessThanOrEqual(region.y + region.height);
  expect(coverArtworkCrop(region, 1488 / 2078, aspect)).toEqual(crop);
});
test("focal point selects the visible side without changing scale", () => {
  const region = { x: 0.1, y: 0.1, width: 0.8, height: 0.8 };
  const left = coverArtworkCrop({ ...region, focusX: 0 }, 2, 1);
  const right = coverArtworkCrop({ ...region, focusX: 1 }, 2, 1);
  expect(left.x).toBe(0.1);
  expect(right.x).toBeCloseTo(0.5);
  expect(left.width).toBe(right.width);
});
test("rejects invalid bounds instead of stretching an invalid crop", () => {
  expect(() => coverArtworkCrop({ x: 0.9, y: 0, width: 0.5, height: 1 }, 1, 1)).toThrow(RangeError);
});

test("joined original frame sections retain the same pixel scale", () => {
  const body = { x: 0, y: 0, width: 1, height: 0.64 };
  const footer = { x: 0, y: 0.925, width: 1, height: 0.035 };
  const aspect = joinedArtworkAspect(744 / 1039, [body, footer]);
  const footerFraction = footer.height / (body.height + footer.height);
  expect(coverArtworkCrop(body, 744 / 1039, aspect / (1 - footerFraction))).toEqual(body);
  const result = coverArtworkCrop(footer, 744 / 1039, aspect / footerFraction);
  expect(result.width).toBeCloseTo(footer.width);
  expect(result.height).toBeCloseTo(footer.height);
  expect(aspect).toBeCloseTo(744 / (1039 * 0.675));
});

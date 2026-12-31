import { expect, it } from "vitest";
import { cardFaceGeometry, cardOutline, fitCardFace } from "./card-geometry";

it.each([
  [1, 1.4, 5 / 7],
  [126, 175, 0.6],
  [126, 175, 1.6],
  [116, 121, 734 / 766],
])("fits a %s × %s slot and keeps the entire face at aspect %s", (w, h, aspect) => {
  const { width, height } = fitCardFace(w, h, aspect);
  expect(width / height).toBeCloseTo(aspect);
  expect(Math.max(width / w, height / h)).toBeCloseTo(1);
  const geometry = cardFaceGeometry(cardOutline(width, height, width * 0.07), width, height);
  const uv = geometry.getAttribute("uv");
  for (const axis of ["getX", "getY"] as const) {
    const values = Array.from({ length: uv.count }, (_, i) => uv[axis](i));
    expect(Math.min(...values)).toBeCloseTo(0);
    expect(Math.max(...values)).toBeCloseTo(1);
  }
  geometry.dispose();
});

it("uses the slot proportions when the image has no valid dimensions", () => {
  for (const aspect of [NaN, Infinity, -1, 0]) {
    expect(fitCardFace(80, 120, aspect)).toEqual({ width: 80, height: 120 });
  }
});

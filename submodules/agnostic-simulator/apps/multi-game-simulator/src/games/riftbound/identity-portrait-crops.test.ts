import { expect, it } from "vitest";
import { identityCropAspect, identityPortraitCrop } from "./identity-portrait-crops";
it.each(["legend", "champion"] as const)(
  "shows the complete %s window without a second cover crop",
  (kind) => {
    const crop = identityPortraitCrop(kind);
    for (const sourceAspect of [744 / 1039, 1, 0.7]) {
      const targetAspect = identityCropAspect(kind, sourceAspect);
      expect(targetAspect).toBeCloseTo((sourceAspect * crop.width) / crop.height);
      expect(crop.x + crop.width).toBeLessThanOrEqual(1);
      expect(crop.y + crop.height).toBeLessThanOrEqual(1);
    }
  },
);
it("uses a wider window for champions and retains the legend's right side", () => {
  expect(identityPortraitCrop("legend").x + identityPortraitCrop("legend").width).toBeGreaterThan(
    0.95,
  );
  expect(identityCropAspect("champion")).toBeGreaterThan(identityCropAspect("legend"));
});

/** Source coordinates are normalized, with their origin at the image's top left. */
export interface ArtworkCrop {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Position in the excess cropped area: 0 = left/top, 1 = right/bottom. */
  focusX?: number;
  focusY?: number;
}

/** Uniform cover crop. Independent of screen size, renderer, and game rules. */
export function coverArtworkCrop(
  crop: ArtworkCrop,
  sourceAspect: number,
  targetAspect: number,
): ArtworkCrop {
  const values = [crop.x, crop.y, crop.width, crop.height, sourceAspect, targetAspect];
  if (
    values.some((value) => !Number.isFinite(value)) ||
    crop.x < 0 ||
    crop.y < 0 ||
    crop.width <= 0 ||
    crop.height <= 0 ||
    crop.x + crop.width > 1 ||
    crop.y + crop.height > 1 ||
    sourceAspect <= 0 ||
    targetAspect <= 0
  ) {
    throw new RangeError("Artwork crop must fit within a valid source image");
  }
  const width = Math.min(crop.width, (crop.height * targetAspect) / sourceAspect);
  const height = Math.min(crop.height, (crop.width * sourceAspect) / targetAspect);
  const focus = (value = 0.5) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.5);
  return {
    x: crop.x + (crop.width - width) * focus(crop.focusX),
    y: crop.y + (crop.height - height) * focus(crop.focusY),
    width,
    height,
  };
}

/** Aspect of vertically joined image sections at a common width and uniform scale. */
export function joinedArtworkAspect(sourceAspect: number, regions: readonly ArtworkCrop[]) {
  if (!regions.length) throw new RangeError("At least one artwork section is required");
  for (const region of regions)
    coverArtworkCrop(region, sourceAspect, (sourceAspect * region.width) / region.height);
  return (
    sourceAspect / regions.reduce((height, region) => height + region.height / region.width, 0)
  );
}

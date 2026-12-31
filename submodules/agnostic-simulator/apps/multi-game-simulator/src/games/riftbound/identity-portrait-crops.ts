import type { ArtworkCrop } from "@tcg/simulator-presentation/artwork-crop";

export type IdentityKind = "legend" | "champion";
export const identityPortraitAspect = 744 / 1039;
// Fixed source windows, shared by every printing. Never apply a cover crop afterward.
const windows: Readonly<Record<IdentityKind, ArtworkCrop>> = {
  legend: { x: 0.18, y: 0.035, width: 0.79, height: 0.61 },
  champion: { x: 0.04, y: 0.04, width: 0.92, height: 0.5 },
};
export function identityPortraitCrop(kind: IdentityKind) {
  return windows[kind];
}
export function identityCropAspect(kind: IdentityKind, sourceAspect = identityPortraitAspect) {
  const crop = windows[kind];
  return (sourceAspect * crop.width) / crop.height;
}

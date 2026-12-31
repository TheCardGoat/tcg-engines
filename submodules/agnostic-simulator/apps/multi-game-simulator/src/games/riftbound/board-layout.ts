import { fitBoardProfiles, type BoardSize } from "@tcg/simulator-presentation/board-layout";

/** Riftbound composition, in world units. The generic fitter has no game rules.
 * Bases need one card row in every profile; spare height expands them after fitting. */
export function riftboundBoardProfiles(fieldCount: number) {
  return (
    [
      { id: "wide", fieldAspect: 2, fieldDepth: 4.2, baseDepth: 1.3 },
      { id: "balanced", fieldAspect: 1, fieldDepth: 3.6, baseDepth: 1.15 },
      { id: "portrait", fieldAspect: 2 / 3, fieldDepth: 3.6, baseDepth: 1.3 },
    ] as const
  ).map((profile) => {
    const gutter = 0.14;
    const baseGap = 0.2;
    const fieldWidth = profile.fieldAspect * profile.fieldDepth;
    const height = profile.fieldDepth + 2 * (profile.baseDepth + baseGap + gutter);
    return {
      ...profile,
      baseDepth: Number(profile.baseDepth),
      gutter,
      baseGap,
      fieldWidth,
      height,
      width: fieldWidth * fieldCount + gutter * (fieldCount + 1),
      playArea: fieldWidth * profile.fieldDepth * fieldCount,
      baseCenter: profile.fieldDepth / 2 + baseGap + profile.baseDepth / 2,
      rowDepth: profile.baseDepth + baseGap + gutter,
    };
  });
}

type FittedProfile = ReturnType<typeof riftboundBoardProfiles>[number];
type Layout = {
  profile: Omit<FittedProfile, "fieldDepth" | "fieldAspect"> & {
    fieldDepth: number;
    fieldAspect: number;
    baseInset?: number;
    baseStart?: number;
  };
  scale: number;
  rect: { left: number; top: number; width: number; height: number };
  opponentBand: number;
  localBand: number;
  identityOpponentBand: number;
  identityLocalBand: number;
  handOverlap: number;
};
/** Keep the same world coordinates for the camera, drop zones and DOM overlays.
 * Only the bases reserve horizontal space for identities and piles. */
export function isLandscapePhone({ width, height }: BoardSize) {
  return width >= 480 && width <= 1100 && height >= 200 && height <= 540 && width / height >= 1.35;
}

export function riftboundPhoneLayout(
  { width, height }: BoardSize,
  fieldCount: number,
  openEdge = false,
): Layout {
  // Subtract the identity column once, before projecting fields and drop targets.
  const rail = openEdge ? Math.max(54, Math.round(width * 0.096)) : 0;
  const start = Math.round(width * 0.085);
  const end = Math.round(width * 0.35);
  const inset = Math.min(175, Math.max(104, Math.round(width * 0.18)));
  const opponentBand = openEdge ? 3 : Math.round(height * 0.085);
  const localBand = Math.round(height * (openEdge ? 0.26 : 0.18));
  const rect = {
    left: rail,
    top: opponentBand,
    width: width - rail,
    height: height - opponentBand - localBand,
  };
  const scale = height / 10;
  const gutter = 2 / scale;
  const baseGap = 2 / scale;
  const rowDepth = openEdge ? Math.max(1.32, 40 / scale) : 1.45;
  const baseDepth = rowDepth - gutter - baseGap;
  const fieldDepth = rect.height / scale - 2 * rowDepth;
  const fieldWidth = (rect.width / scale - (fieldCount + 1) * gutter) / fieldCount;
  return {
    profile: {
      id: fieldWidth >= fieldDepth * 1.4 ? "wide" : "balanced",
      baseInset: (openEdge ? end : inset) / scale,
      baseStart: openEdge ? start / scale : undefined,
      width: rect.width / scale,
      height: rect.height / scale,
      fieldDepth,
      fieldWidth,
      fieldAspect: fieldWidth / fieldDepth,
      playArea: fieldDepth * fieldWidth * fieldCount,
      gutter,
      baseGap,
      baseDepth,
      baseCenter: fieldDepth / 2 + baseGap + baseDepth / 2,
      rowDepth,
    },
    scale,
    rect,
    opponentBand,
    localBand,
    identityOpponentBand: opponentBand,
    identityLocalBand: localBand,
    handOverlap: 0,
  };
}

export function riftboundBoardLayout(available: BoardSize, fieldCount: number): Layout {
  // Container space, not browser viewport units: safe areas have already been
  // removed by SimulatorViewportShell. No second safe-area deduction here.
  const identityOpponentBand = Math.min(96, Math.max(58, available.height * 0.13));
  const identityLocalBand = identityOpponentBand * 1.45;
  const opponentBand = Math.min(80, identityOpponentBand);
  const localBand = Math.min(110, identityLocalBand);
  const handOverlap = Math.min(24, opponentBand / 4, localBand / 4);
  const height = Math.max(0, available.height - opponentBand - localBand + handOverlap * 2);
  // Choose the same board proportions and card scale as before tightening the
  // bands. Extra height must not select a narrower profile with smaller units.
  const identityOverlap = Math.min(24, identityOpponentBand / 4, identityLocalBand / 4);
  const fitted = fitBoardProfiles(riftboundBoardProfiles(fieldCount), {
    left: 0,
    top: identityOpponentBand - identityOverlap,
    width: Math.max(0, available.width),
    height: Math.max(
      0,
      available.height - identityOpponentBand - identityLocalBand + identityOverlap * 2,
    ),
  });
  // Keep the fitted battlefield scale. Give unused vertical space to the bases
  // instead of leaving it outside the board. Hands may cover a small outer strip.
  const growth = fitted.scale > 0 ? Math.max(0, height - fitted.rect.height) / fitted.scale / 2 : 0;
  // Wide fields otherwise take nearly all the height, leaving equipped base
  // units smaller than their battlefield counterparts. Keep enough room for
  // a readable unit, its gear and the hand overlap without changing board width.
  const baseRoom =
    fitted.profile.id === "wide" && fitted.scale > 0
      ? Math.min(
          Math.max(0, 164 / fitted.scale - fitted.profile.baseDepth - growth),
          fitted.profile.fieldDepth * 0.16,
        )
      : 0;
  const fieldDepth = fitted.profile.fieldDepth - baseRoom * 2;
  const profile = {
    ...fitted.profile,
    fieldDepth,
    fieldAspect: fitted.profile.fieldWidth / fieldDepth,
    baseDepth: fitted.profile.baseDepth + growth + baseRoom,
    baseCenter: fitted.profile.baseCenter + growth / 2 - baseRoom / 2,
    rowDepth: fitted.profile.rowDepth + growth + baseRoom,
    height: fitted.profile.height + growth * 2,
  };
  // Once a wide base fits a readable equipped unit, give surplus height to the
  // battlefield instead of creating more padding above and below the base row.
  const spareBase =
    fitted.profile.id === "wide" && fitted.scale > 0
      ? Math.max(0, profile.baseDepth - 164 / fitted.scale)
      : 0;
  profile.baseDepth -= spareBase;
  profile.rowDepth -= spareBase;
  profile.fieldDepth += spareBase * 2;
  profile.fieldAspect = profile.fieldWidth / profile.fieldDepth;
  profile.baseCenter += spareBase / 2;
  return {
    ...fitted,
    profile,
    rect: {
      ...fitted.rect,
      top: opponentBand - handOverlap,
      height: profile.height * fitted.scale,
    },
    opponentBand,
    localBand,
    identityOpponentBand,
    identityLocalBand,
    handOverlap,
  };
}
export type RiftboundBoardProfile = ReturnType<typeof riftboundBoardLayout>["profile"];

/** All sizes use the same units within a layout. Rectangles are top-left based. */
export interface BoardSize {
  width: number;
  height: number;
}
export interface BoardRect extends BoardSize {
  left: number;
  top: number;
}
export interface BoardProfile extends BoardSize {
  id: string;
  /** Area of useful playing space, excluding decorative margins. */
  playArea: number;
}

/** Uniform fit: never distort or crop a board, including very narrow containers. */
export function fitBoard(size: BoardSize, available: BoardRect) {
  if (!(size.width > 0 && size.height > 0)) throw new Error("Board dimensions must be positive");
  const scale = Math.max(0, Math.min(available.width / size.width, available.height / size.height));
  const width = size.width * scale;
  const height = size.height * scale;
  return {
    scale,
    rect: {
      left: available.left + (available.width - width) / 2,
      top: available.top + (available.height - height) / 2,
      width,
      height,
    },
  };
}

/** Choose the composition that provides the largest visible playing area.
 * Input order breaks ties. Profiles and their rules remain owned by the game. */
export function fitBoardProfiles<T extends BoardProfile>(
  profiles: readonly T[],
  available: BoardRect,
) {
  if (!profiles.length) throw new Error("At least one board profile is required");
  return profiles
    .map((profile) => ({ profile, ...fitBoard(profile, available) }))
    .reduce((best, next) =>
      next.profile.playArea * next.scale ** 2 > best.profile.playArea * best.scale ** 2
        ? next
        : best,
    );
}

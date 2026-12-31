import { useMediaQuery } from "@mantine/hooks";

/** Keep portaled surfaces aligned with the board's orientation policy. */
export function useRiftboundNeedsLandscape() {
  return useMediaQuery(
    "(orientation: portrait) and (max-width: 920px), (orientation: portrait) and (pointer: coarse)",
    false,
  );
}

import type { CSSProperties } from "react";
import { fitBoard, type BoardSize } from "./board-layout";

export interface BoardArtworkSource extends BoardSize {
  src: string;
}

/** Resolution variants must share a composition and aspect ratio. Containers
 * may have any shape: contain preserves the complete artwork without distortion.
 * Keep borders/text outside the raster so they remain crisp at every density. */
export function BoardArtwork({
  sources,
  bounds,
  mirrored = false,
  onLoad,
  onError,
  style,
}: {
  sources: readonly [BoardArtworkSource, ...BoardArtworkSource[]];
  bounds: BoardSize;
  mirrored?: boolean;
  onLoad?: () => void;
  onError?: () => void;
  style?: CSSProperties;
}) {
  const source = sources[0];
  const { rect } = fitBoard(source, { ...bounds, left: 0, top: 0 });
  return (
    <img
      src={source.src}
      srcSet={
        sources.length > 1
          ? sources.map((image) => `${image.src} ${image.width}w`).join(", ")
          : undefined
      }
      sizes={`${rect.width}px`}
      width={source.width}
      height={source.height}
      alt=""
      draggable={false}
      decoding="async"
      onLoad={onLoad}
      onError={onError}
      style={{
        ...style,
        position: "absolute",
        maxWidth: "none",
        ...rect,
        objectFit: "contain",
        transform: mirrored ? "scaleX(-1)" : undefined,
      }}
    />
  );
}

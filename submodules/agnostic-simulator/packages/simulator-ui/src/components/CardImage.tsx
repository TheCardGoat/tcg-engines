import type { CSSProperties, ImgHTMLAttributes, Ref } from "react";
export { STANDARD_CARD_IMAGE_ASPECT_RATIO } from "@tcg/simulator-contract";

import { cardArtworkRequest } from "../lib/card-artwork-request";

import { cx } from "../class-names";

export interface CardImageProps extends Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  "src" | "alt" | "loading" | "draggable" | "onLoad" | "onError"
> {
  src: string;
  alt: string;
  loading?: "eager" | "lazy";
  className?: string;
  imageRef?: Ref<HTMLImageElement>;
  style?: CSSProperties;
  onImageLoad?: () => void;
  onImageError?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export function CardImage({
  src,
  alt,
  loading = "lazy",
  className,
  imageRef,
  style,
  onImageLoad,
  onImageError,
  onMouseEnter,
  onMouseLeave,
  crossOrigin,
  ...rest
}: CardImageProps) {
  const request = cardArtworkRequest(src);
  return (
    <img
      {...rest}
      ref={imageRef}
      crossOrigin={crossOrigin ?? request.crossOrigin}
      src={request.src}
      alt={alt}
      loading={loading}
      className={cx("sim-card-image block h-full w-full select-none object-contain", className)}
      style={style}
      draggable={false}
      onLoad={onImageLoad}
      onError={onImageError}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    />
  );
}

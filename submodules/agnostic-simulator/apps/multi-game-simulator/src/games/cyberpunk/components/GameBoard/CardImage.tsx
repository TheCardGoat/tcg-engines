import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
} from "react";
import { AspectRatio } from "@mantine/core";
import { STANDARD_CARD_IMAGE_ASPECT_RATIO } from "@tcg/simulator-contract";
import { CyberpunkCardFace, cyberpunkCardEntity } from "./CyberpunkCardFace";
import { useHasHover } from "../../../../lib/media-query";
import { useCardPreview, type CardPreviewDetails } from "../CardPreview/CardPreviewContext";
import { useCardInspect } from "./CardInspectContext";
import classes from "./CardImage.module.css";
import type { Side } from "../../engine/sides";

export const CARD_BACK = "https://cdn.tcg.online/public/cyberpunk/cards/back/card-back.webp";
export const LEGEND_CARD_BACK =
  "https://cdn.tcg.online/public/cyberpunk/cards/back/legend-card-back.webp";
export const CARD_ASPECT_RATIO = STANDARD_CARD_IMAGE_ASPECT_RATIO;

const CardBackContext = createContext<Partial<Record<Side, string>>>({});

export function CardBackProvider({
  children,
  urls,
}: {
  children: ReactNode;
  urls: Partial<Record<Side, string>>;
}) {
  return <CardBackContext.Provider value={urls}>{children}</CardBackContext.Provider>;
}

interface CardImageProps {
  imageUrl?: string;
  faceDown?: boolean;
  alt?: string;
  /** Card type — used to select the correct card-back image when face-down. */
  cardType?: "legend" | "unit" | "gear" | "program";
  /** Owner side of a face-down card. */
  side?: Side;
  /** Disable the global hover preview (e.g. for the card-back of an opponent's hand). */
  disablePreview?: boolean;
  /** Card frame color, forwarded to the hover preview as an accent border. */
  color?: "blue" | "green" | "red" | "yellow";
  /** Face-up card facts shown while the hover preview image is loading or unavailable. */
  previewDetails?: CardPreviewDetails;
  /** On touch-only devices, tap the image itself to open the card inspect modal. */
  inspectOnTap?: boolean;
  className?: string;
  onImageLoad?: () => void;
  onImageError?: () => void;
}

export function CardImage({
  imageUrl,
  faceDown = false,
  alt = "",
  cardType,
  side,
  disablePreview = false,
  color,
  previewDetails,
  inspectOnTap = false,
  className,
  onImageLoad,
  onImageError,
}: CardImageProps) {
  const cardBacks = useContext(CardBackContext);
  const backImageUrl =
    cardType === "legend" ? LEGEND_CARD_BACK : ((side ? cardBacks[side] : undefined) ?? CARD_BACK);
  const entity = cyberpunkCardEntity({
    name: alt,
    cardType,
    imageUrl,
    backImageUrl,
    face: faceDown ? "hidden" : "public",
  });
  const imageRef = useRef<HTMLImageElement | null>(null);
  const { show, hide } = useCardPreview();
  const { inspect } = useCardInspect();
  const hasHover = useHasHover();
  // Face-down cards (deck/eddies/legend backs) don't reveal the actual card,
  // so previewing them adds no information.
  const previewable = !disablePreview && !faceDown && Boolean(imageUrl || previewDetails || alt);
  const hoverPreviewable = previewable && hasHover;
  const tapInspectable = previewable && inspectOnTap && !hasHover;
  const showPreview = useCallback(() => {
    if (!previewable) return;

    show({
      imageUrl,
      face: "public",
      alt,
      color,
      details: previewDetails ?? { name: alt },
    });
  }, [alt, color, previewDetails, previewable, show, imageUrl]);
  const openInspect = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (!tapInspectable) return;

      event.preventDefault();
      event.stopPropagation();
      hide();
      inspect({
        imageUrl,
        face: "public",
        name: previewDetails?.name ?? alt,
        details: previewDetails,
        color,
      });
    },
    [alt, color, hide, inspect, previewDetails, imageUrl, tapInspectable],
  );

  useEffect(() => {
    if (!onImageLoad && !onImageError) return;

    const image = imageRef.current;
    if (!image?.complete) return;

    if (image.naturalWidth > 0) {
      onImageLoad?.();
    } else {
      onImageError?.();
    }
  });

  return (
    <AspectRatio
      ratio={CARD_ASPECT_RATIO}
      className={`sim-card-image-frame ${classes.wrap} ${className ?? ""}`}
      onMouseEnter={hoverPreviewable ? showPreview : undefined}
      onMouseLeave={hoverPreviewable ? () => hide() : undefined}
      onFocus={hoverPreviewable ? showPreview : undefined}
      onBlur={hoverPreviewable ? () => hide() : undefined}
      onClick={tapInspectable ? openInspect : undefined}
    >
      <CyberpunkCardFace
        entity={entity}
        imageLoading="lazy"
        details={previewDetails}
        imageRef={imageRef}
        onImageLoad={onImageLoad}
        onImageError={onImageError}
      />
    </AspectRatio>
  );
}

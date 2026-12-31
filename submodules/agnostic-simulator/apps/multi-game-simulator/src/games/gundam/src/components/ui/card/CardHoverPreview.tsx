import { useCardInspect } from "./card-inspect-context.tsx";
import { CARD_IMAGE_DIMENSIONS, CARD_SIZE_SCALES, type CardSize } from "./card-image-format.ts";
import { CardFace } from "./CardFace.tsx";

const PREVIEW_SIZE: CardSize = "medium";
const { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT } = {
  width: Math.round(CARD_IMAGE_DIMENSIONS.full.width * CARD_SIZE_SCALES[PREVIEW_SIZE]),
  height: Math.round(CARD_IMAGE_DIMENSIONS.full.height * CARD_SIZE_SCALES[PREVIEW_SIZE]),
};

export function CardHoverPreview() {
  const ctx = useCardInspect();
  const card = ctx?.hovered?.card;
  if (!card || card.faceDown) return null;

  return (
    <div
      data-testid="card-hover-preview"
      data-card-id={card.id}
      className="absolute top-4 left-4 z-[28] pointer-events-none max-[767px]:hidden [@media(min-width:768px)_and_(max-width:1023px)_and_(min-height:521px)]:fixed [@media(max-height:520px)]:hidden [--zone-card-width:100%] [--zone-card-height:100%] [animation:gd-fade-in_.12s_ease]"
      style={{
        width: `min(${PREVIEW_WIDTH}px, calc(100% - 32px))`,
        aspectRatio: `${PREVIEW_WIDTH} / ${PREVIEW_HEIGHT}`,
        filter: "drop-shadow(0 8px 24px rgba(0,0,0,.6)) drop-shadow(0 0 18px rgba(45,107,255,.25))",
      }}
      aria-hidden
    >
      <CardFace
        card={{ ...card, exerted: false, selected: false, highlight: false }}
        width={PREVIEW_WIDTH}
        height={PREVIEW_HEIGHT}
        useContainerSize
        imageLoading="eager"
      />
    </div>
  );
}

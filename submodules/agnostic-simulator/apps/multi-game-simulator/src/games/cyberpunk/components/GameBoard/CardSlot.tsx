import { CyberpunkCardFace, cyberpunkCardEntity } from "./CyberpunkCardFace";
import { CARD_BACK } from "./CardImage";

import classes from "./CardSlot.module.css";

interface CardSlotProps {
  imageUrl?: string;
  label?: string;
  faceDown?: boolean;
  size?: "sm" | "md" | "lg" | "fill" | "fillHeight";
  dashed?: boolean;
}

export function CardSlot({
  imageUrl,
  label,
  faceDown = false,
  size = "md",
  dashed = false,
}: CardSlotProps) {
  const slotClass = [
    classes.slot,
    classes[size],
    dashed ? classes.dashed : "",
    imageUrl || label || faceDown ? classes.occupied : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={slotClass}>
      {(faceDown || imageUrl || label) && (
        <div className={classes.image}>
          <CyberpunkCardFace
            entity={cyberpunkCardEntity({
              name: label,
              imageUrl,
              backImageUrl: CARD_BACK,
              face: faceDown ? "hidden" : "public",
            })}
            imageLoading="lazy"
            fullImageFit="cover"
          />
        </div>
      )}
    </div>
  );
}

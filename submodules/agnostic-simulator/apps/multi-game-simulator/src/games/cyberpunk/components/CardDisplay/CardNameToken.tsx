import { CardReference } from "@tcg/simulator-presentation/card-reference";
import type { CSSProperties, HTMLAttributes } from "react";
import { useCardPreview } from "../CardPreview/CardPreviewContext";
import { useCardView, useCardViewByName, type CardColor } from "../../engine/zoneViews";
import { cyberpunkZoneCardDetails } from "../GameBoard/CyberpunkCardFace";
import { useHasHover } from "../../../../lib/media-query";
import classes from "./CardNameToken.module.css";

const CARD_ACCENT: Record<CardColor, string> = {
  blue: "#4ad9ff",
  green: "#4af58a",
  red: "#ff4a6b",
  yellow: "#f5e642",
};

interface CardNameTokenProps {
  cardId?: string | null;
  fallbackName?: string | null;
  className?: string;
  interactive?: boolean;
}

interface CardNameTextProps extends HTMLAttributes<HTMLSpanElement> {
  name: string;
  color?: CardColor;
}

/** Shared card-name presentation for live cards and pregame deck lists. */
export function CardNameText({ name, color, className, style, ...props }: CardNameTextProps) {
  const accent = color ? CARD_ACCENT[color] : undefined;
  const tokenStyle = {
    ...style,
    ["--card-name-accent" as string]: accent ?? "#dce8ea",
  } as CSSProperties;
  return (
    <span className={`${classes.token} ${className ?? ""}`} style={tokenStyle} {...props}>
      {name}
    </span>
  );
}

export function CardNameToken({
  cardId,
  fallbackName,
  className,
  interactive = true,
}: CardNameTokenProps) {
  const card = useCardView(cardId);
  const cardByName = useCardViewByName(card ? null : (fallbackName ?? null));
  const { show, hide } = useCardPreview();
  const hasHover = useHasHover();
  const resolvedCard = card ?? cardByName;

  if (!resolvedCard) {
    return (
      <span className={`${classes.missing} ${className ?? ""}`}>{fallbackName ?? cardId}</span>
    );
  }

  const namedReferenceIsRevealed = fallbackName === resolvedCard.name;
  const showPreview = () => {
    if (resolvedCard.identityHidden || (resolvedCard.faceDown && !namedReferenceIsRevealed)) return;

    show({
      imageUrl: resolvedCard.imageUrl,
      face: "public",
      alt: resolvedCard.name,
      color: resolvedCard.color,
      details: cyberpunkZoneCardDetails(resolvedCard),
    });
  };

  if (!interactive) {
    return (
      <CardNameText
        name={resolvedCard.name}
        color={resolvedCard.color}
        className={className}
        onMouseEnter={showPreview}
        onMouseLeave={hide}
      />
    );
  }

  return (
    <CardReference
      card={{
        id: resolvedCard.cardId,
        label: resolvedCard.name,
        imageUrl: resolvedCard.imageUrl,
        identity: [{ label: resolvedCard.color, color: CARD_ACCENT[resolvedCard.color] }],
      }}
      previewMode="external"
      className={className}
      onMouseEnter={showPreview}
      onMouseLeave={hide}
      onFocus={showPreview}
      onBlur={hide}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        showPreview();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        showPreview();
      }}
      aria-label={`${hasHover ? "Preview" : "Inspect"} ${resolvedCard.name}`}
    />
  );
}

import { STANDARD_CARD_IMAGE_ASPECT_RATIO, type SimulatorEntity } from "@tcg/simulator-contract";
import {
  forwardRef,
  memo,
  useCallback,
  useState,
  type ImgHTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";

import { cx } from "../class-names";
import { entityDataAttributes, projectSimulatorEntityForFace } from "./entity-visibility";
import { ViewerSafeCardImage } from "./ViewerSafeCardImage";
import styles from "./CardFace.module.css";

export const CARD_FACE_WIDTH: Record<NonNullable<CardFaceProps["density"]>, number> = {
  mini: 60,
  compact: 96,
  normal: 112,
  large: 136,
  full: 180,
};

interface CardFaceBaseProps {
  entity: SimulatorEntity;
  /** A surrounding board card already owns the entity ID and animation anchors. */
  embedded?: boolean;
  as?: "button" | "div";
  density?: "mini" | "compact" | "normal" | "large" | "full";
  fill?: boolean;
  fullImageChrome?: "default" | "edge-to-edge";
  fullImageFit?: "cover" | "contain";
  crossOrigin?: ImgHTMLAttributes<HTMLImageElement>["crossOrigin"];
  imageLoading?: "eager" | "lazy";
  imageRef?: Ref<HTMLImageElement>;
  /** Printed reading view while public artwork is pending, missing, or unavailable. */
  renderTextFace?: (entity: SimulatorEntity, status: "loading" | "error" | "none") => ReactNode;
  selected?: boolean;
  draggable?: boolean;
  targetable?: boolean;
  illegal?: boolean;
  highlighted?: boolean;
  dimmed?: boolean;
  accessibleLabel?: string;
  tabIndex?: number;
  onClick?: (entity: SimulatorEntity) => void;
  onDblClick?: (entity: SimulatorEntity) => void;
  onContextMenu?: (entity: SimulatorEntity, event: React.MouseEvent) => void;
  onDragStart?: (entity: SimulatorEntity, event: React.DragEvent) => void;
  onDragEnd?: (entity: SimulatorEntity, event: React.DragEvent) => void;
  onHoverEnter?: (entity: SimulatorEntity) => void;
  onHoverLeave?: (entity: SimulatorEntity) => void;
  onImageLoad?: (entity: SimulatorEntity) => void;
  onImageError?: (entity: SimulatorEntity) => void;
}

type CardFaceImageProps =
  | {
      imageMode?: "full";
      textBoxStart?: never;
      textBoxEnd?: never;
    }
  | {
      /** Remove one horizontal source-image band and join the remaining slices. */
      imageMode: "no-text";
      /** Top edge of the omitted band, expressed as a proportion of source height. */
      textBoxStart: number;
      /** Bottom edge of the omitted band, expressed as a proportion of source height. */
      textBoxEnd: number;
    };

export type CardFaceProps = CardFaceBaseProps & CardFaceImageProps;

function validateNoTextBounds(start: number, end: number) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || start <= 0 || end >= 1 || start >= end) {
    throw new Error("CardFace no-text bounds must satisfy 0 < textBoxStart < textBoxEnd < 1.");
  }
  return { start, end };
}

export const CardFace = memo(
  forwardRef<HTMLButtonElement | HTMLDivElement, CardFaceProps>(function CardFace(
    {
      entity,
      embedded = false,
      as = "button",
      density = "normal",
      fill = false,
      fullImageChrome = "default",
      fullImageFit = "contain",
      crossOrigin,
      imageLoading = "eager",
      imageRef,
      renderTextFace,
      imageMode = "full",
      textBoxStart,
      textBoxEnd,
      selected = false,
      draggable = false,
      targetable = false,
      illegal = false,
      highlighted = false,
      dimmed = false,
      accessibleLabel,
      tabIndex,
      onClick,
      onDblClick,
      onContextMenu,
      onDragStart,
      onDragEnd,
      onHoverEnter,
      onHoverLeave,
      onImageLoad,
      onImageError,
    },
    ref,
  ) {
    const renderedEntity = projectSimulatorEntityForFace(entity);
    const isHidden = renderedEntity.face === "hidden";
    const title = renderedEntity.title;
    const displayKind = renderedEntity.kind;
    const frameColor = renderedEntity.frameStyle?.color;
    const cardImageUrl = isHidden ? renderedEntity.backImageUrl : renderedEntity.imageUrl;
    // Changing sources must never reuse the previous image's load or failure.
    // Only the image remounts so a focused or dragged card stays in place.
    const requestKey = JSON.stringify([cardImageUrl, crossOrigin, isHidden]);
    const [art, setArt] = useState<{
      key: string;
      status: "loading" | "error" | "ready";
    }>({ key: requestKey, status: "loading" });
    if (art.key !== requestKey) setArt({ key: requestKey, status: "loading" });
    const status = !cardImageUrl ? "none" : art.key === requestKey ? art.status : "loading";
    const hasImage = Boolean(cardImageUrl) && status !== "error";
    const faceState = isHidden
      ? "hidden"
      : status === "error" || status === "none"
        ? "unavailable"
        : status;
    const sourceAspectRatio = renderedEntity.imageAspectRatio ?? STANDARD_CARD_IMAGE_ASPECT_RATIO;
    const noTextBounds =
      imageMode === "no-text"
        ? validateNoTextBounds(textBoxStart ?? Number.NaN, textBoxEnd ?? Number.NaN)
        : null;
    const renderedAspectRatio = noTextBounds
      ? sourceAspectRatio / (noTextBounds.start + 1 - noTextBounds.end)
      : sourceAspectRatio;
    const visibleDecorations = renderedEntity.decorations ?? [];
    const decorationLabels = visibleDecorations
      .map((decoration) => decoration.ariaLabel)
      .filter((label): label is string => Boolean(label));
    const ariaLabel =
      accessibleLabel ??
      (isHidden
        ? "Hidden card"
        : [
            title,
            displayKind,
            renderedEntity.ownerId,
            renderedEntity.accessibilityDescription,
            ...decorationLabels,
          ]
            .filter(Boolean)
            .join(", "));
    const cardId = !embedded && !isHidden ? renderedEntity.id : undefined;
    const cardClass = cx(
      "sim-card-face relative grid select-none overflow-hidden rounded-md border bg-[var(--card-bg)] text-[var(--board-text)] transition-colors",
      density === "compact" && "flex-[0_1_138px]",
      density === "normal" && "flex-[0_1_156px]",
      density === "large" && "flex-[0_1_176px]",
      density === "full" && "flex-[0_1_240px]",
      displayKind === "leader" || displayKind === "unit"
        ? "border-[var(--game-accent)]"
        : "border-[var(--card-border)]",
      (displayKind === "die" || displayKind === "resource" || displayKind === "token") &&
        "bg-[var(--pill-bg)]",
      selected &&
        "is-selected border-[var(--game-accent)] shadow-[0_0_0_2px_color-mix(in_srgb,var(--game-accent)_22%,transparent)]",
      draggable && "cursor-grab active:cursor-grabbing",
      targetable && "cursor-crosshair ring-2 ring-[var(--game-accent)]/40",
      illegal && "opacity-40 grayscale",
      highlighted && "ring-2 ring-yellow-400/70 shadow-lg shadow-yellow-400/20",
      dimmed && "opacity-50",
      fullImageChrome === "edge-to-edge" && "border-0",
    );

    const handleClick = useCallback(() => onClick?.(entity), [entity, onClick]);
    const handleDblClick = useCallback(() => onDblClick?.(entity), [entity, onDblClick]);
    const handleContextMenu = useCallback(
      (e: React.MouseEvent) => {
        e.preventDefault();
        onContextMenu?.(entity, e);
      },
      [entity, onContextMenu],
    );
    const handleDragStart = useCallback(
      (e: React.DragEvent) => {
        if (!draggable) {
          e.preventDefault();
          return;
        }
        e.dataTransfer?.setData("text/plain", isHidden ? "hidden-card" : entity.id);
        e.dataTransfer?.setData(
          "application/json",
          JSON.stringify({ entityId: isHidden ? "hidden-card" : entity.id }),
        );
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
        onDragStart?.(entity, e);
      },
      [entity, isHidden, draggable, onDragStart],
    );
    const handleDragEnd = useCallback(
      (e: React.DragEvent) => onDragEnd?.(entity, e),
      [entity, onDragEnd],
    );
    const handleMouseEnter = useCallback(() => onHoverEnter?.(entity), [entity, onHoverEnter]);
    const handleMouseLeave = useCallback(() => onHoverLeave?.(entity), [entity, onHoverLeave]);
    const handleImageError = () => {
      setArt({ key: requestKey, status: "error" });
      onImageError?.(entity);
    };
    const handleImageLoad = () => {
      setArt({ key: requestKey, status: "ready" });
      onImageLoad?.(entity);
    };
    const cachedImage = useCallback(
      (image: HTMLImageElement | null) => {
        // A server-rendered or cached image may already have fired its load event.
        if (image?.complete && image.naturalWidth > 0) {
          setArt((previous) =>
            previous.key === requestKey && previous.status === "ready"
              ? previous
              : { key: requestKey, status: "ready" },
          );
        }
        if (typeof imageRef === "function") return imageRef(image);
        if (imageRef) imageRef.current = image;
      },
      [requestKey, imageRef],
    );
    const imageProps = {
      crossOrigin,
      entity: renderedEntity,
      loading: imageLoading,
      imageRef: cachedImage,
      onImageLoad: handleImageLoad,
      onImageError: handleImageError,
    };

    const Element = as;
    return (
      <Element
        ref={ref as Ref<HTMLButtonElement> & Ref<HTMLDivElement>}
        {...(as === "button" ? { type: "button" as const } : {})}
        className={cardClass}
        data-testid={embedded ? undefined : "card"}
        data-card-density={density}
        data-card-image-mode={hasImage ? imageMode : undefined}
        data-card-face-state={faceState}
        data-card-kind={displayKind}
        data-card-id={cardId}
        data-face={isHidden ? "hidden" : "public"}
        id={cardId ? `entity-${cardId}` : undefined}
        data-entity-id={cardId}
        data-sim-entity-id={cardId}
        {...(embedded ? undefined : entityDataAttributes(renderedEntity))}
        aria-label={ariaLabel}
        tabIndex={tabIndex ?? (as === "button" ? -1 : undefined)}
        draggable={draggable}
        onClick={handleClick}
        onDoubleClick={handleDblClick}
        onContextMenu={handleContextMenu}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          aspectRatio: renderedAspectRatio,
          borderColor: frameColor,
          justifySelf: fill ? undefined : "start",
          maxWidth: "100%",
          minHeight: 0,
          padding: 0,
          width: fill || imageMode === "no-text" ? "100%" : CARD_FACE_WIDTH[density],
        }}
      >
        {status !== "ready" && (
          <div className={styles.textLayer}>
            {isHidden ? (
              <span className={styles.hidden}>Hidden card</span>
            ) : (
              (renderTextFace?.(renderedEntity, status) ?? (
                <PrintedCardText entity={renderedEntity} />
              ))
            )}
          </div>
        )}
        {hasImage && (
          <div
            key={requestKey}
            aria-hidden="true"
            className={
              noTextBounds
                ? "sim-card-image-slices absolute inset-0 flex flex-col"
                : "absolute inset-0"
            }
            style={{ opacity: status === "ready" ? 1 : 0 }}
          >
            {noTextBounds ? (
              <>
                <span
                  className={styles.slice}
                  data-slice="top"
                  style={{ aspectRatio: sourceAspectRatio / noTextBounds.start }}
                >
                  <ViewerSafeCardImage {...imageProps} alt={title} />
                </span>
                <span
                  className={styles.slice}
                  data-slice="bottom"
                  style={{ aspectRatio: sourceAspectRatio / (1 - noTextBounds.end) }}
                >
                  <ViewerSafeCardImage
                    entity={renderedEntity}
                    crossOrigin={crossOrigin}
                    loading={imageLoading}
                    alt=""
                  />
                </span>
              </>
            ) : (
              <ViewerSafeCardImage
                {...imageProps}
                alt={title}
                className={cx(
                  "absolute inset-0 rounded-[5px] bg-black",
                  fullImageFit === "cover" ? "object-cover" : "object-contain",
                )}
              />
            )}
          </div>
        )}
        {visibleDecorations.map((decoration) => (
          <span
            key={decoration.id}
            aria-label={decoration.ariaLabel}
            className={cx(
              "absolute inline-flex min-h-[18px] items-center rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none text-white shadow-sm",
              decoration.slot === "top-start" && "left-1 top-1",
              decoration.slot === "top-end" && "right-1 top-1",
              decoration.slot === "bottom-start" && "bottom-1 left-1",
              decoration.slot === "bottom-end" && "bottom-1 right-1",
              decoration.tone === "positive" && "bg-emerald-600",
              decoration.tone === "negative" && "bg-red-600",
              decoration.tone === "warning" && "bg-amber-500",
              (!decoration.tone || decoration.tone === "neutral") && "bg-slate-600",
            )}
            data-decoration-id={decoration.id}
          >
            {decoration.content.kind === "text" ? decoration.content.text : "●"}
          </span>
        ))}
      </Element>
    );
  }),
);

CardFace.displayName = "CardFace";

function PrintedCardText({ entity }: { entity: SimulatorEntity }) {
  const typeLine = Array.from(
    new Set(
      [entity.subtitle, ...entity.traits]
        .flatMap((part) => part.split("·").map((word) => word.trim()))
        .filter(Boolean),
    ),
  ).join(" · ");
  return (
    <div className={styles.printed}>
      <strong className={styles.name}>{entity.title}</strong>
      {typeLine && <span className={styles.typeLine}>{typeLine}</span>}
      {entity.stats.length > 0 && (
        <div className={styles.stats}>
          {entity.stats.map(({ label, value }) => (
            <span key={label}>
              {label} <b>{value}</b>
            </span>
          ))}
        </div>
      )}
      {entity.details?.rules.map((rule) => (
        <p key={rule.id}>
          {rule.label && rule.label !== rule.text && <b>{rule.label} </b>}
          {rule.text}
        </p>
      ))}
    </div>
  );
}

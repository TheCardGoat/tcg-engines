import { CloseButton, Modal, type ModalProps } from "@mantine/core";
import { useReducedMotion } from "@mantine/hooks";
import type { CSSProperties, ReactNode } from "react";
import { CARD_PRESENTATION_LAYERS } from "./CardPresentationPlane";
import classes from "./CardInspectionDialog.module.css";

/** Shared focus plane; the game retains its card details and inspection actions. */
export function CardInspectionDialog({
  landscapeColumns = false,
  presentation = "dialog",
  accent = "#c8ae78",
  closeAdornment,
  className,
  children,
  ...props
}: Omit<ModalProps, "zIndex"> & {
  /** Pair with CardInspectionLayout to keep artwork visible beside scrollable details. */
  landscapeColumns?: boolean;
  /** A card floating over the board, with shared dismissal and responsive layout. */
  presentation?: "dialog" | "immersive";
  accent?: string;
  closeAdornment?: ReactNode;
}) {
  const reducedMotion = useReducedMotion();
  if (presentation === "immersive") {
    return (
      <Modal
        {...props}
        title={props.title ?? props["aria-label"] ?? "Card inspection"}
        fullScreen
        padding={0}
        withCloseButton={false}
        overlayProps={{ backgroundOpacity: 0.8, blur: 6, ...props.overlayProps }}
        transitionProps={{
          transition: "fade",
          duration: reducedMotion ? 0 : 140,
          ...props.transitionProps,
        }}
        className={[className, classes.immersive].filter(Boolean).join(" ")}
        zIndex={CARD_PRESENTATION_LAYERS.focus}
      >
        <div
          className={classes.stage}
          data-testid="card-inspect-stage"
          style={{ "--inspection-accent": accent } as CSSProperties}
        >
          <div
            className={classes.dismissLayer}
            data-testid="card-inspect-dismiss-layer"
            aria-hidden="true"
            onPointerDown={props.onClose}
          />
          <div className={classes.shell} data-testid="card-inspect-modal">
            {children}
            <div className={classes.closeDock}>
              <CloseButton
                {...props.closeButtonProps}
                className={classes.close}
                aria-label={props.closeButtonProps?.["aria-label"] ?? "Close card inspection"}
                onClick={props.onClose}
              />
              {closeAdornment}
            </div>
          </div>
        </div>
      </Modal>
    );
  }
  return (
    <Modal
      {...props}
      className={[className, landscapeColumns && classes.landscape].filter(Boolean).join(" ")}
      zIndex={CARD_PRESENTATION_LAYERS.focus}
    >
      {children}
    </Modal>
  );
}

/** An inspection keeps the complete artwork visible while long actions and rules scroll. */
export function CardInspectionLayout({
  artwork,
  children,
  aspectRatio = 5 / 7,
}: {
  artwork: ReactNode;
  children?: ReactNode;
  aspectRatio?: number;
}) {
  return (
    <div
      className={classes.layout}
      data-has-details={Boolean(children) || undefined}
      style={{ "--inspection-card-aspect": aspectRatio } as CSSProperties}
    >
      <div className={classes.artwork}>{artwork}</div>
      {children && (
        <div
          className={classes.details}
          tabIndex={0}
          role="region"
          aria-label="Card details and actions"
        >
          {children}
        </div>
      )}
    </div>
  );
}

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { useCallback, useEffect, useRef, useState } from "react";

import type { SimulatorEntity } from "@tcg/simulator-contract";

import { cx } from "../class-names";
import { GameCardFace } from "../animation/components/SimulatorEntityVisual";
import { projectSimulatorEntityForFace } from "./entity-visibility";
import { CARD_PRESENTATION_LAYERS } from "./CardPresentationPlane";

export interface CardInspectorProps {
  entity: SimulatorEntity;
  children: React.ReactNode;
}

export function CardInspector({ entity: source, children }: CardInspectorProps) {
  const entity = projectSimulatorEntityForFace(source);
  const [isOpen, setIsOpen] = useState(false);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const open = useCallback(() => {
    clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => setIsOpen(true), 350);
  }, []);

  const openNow = useCallback(() => {
    clearTimeout(hoverTimeoutRef.current);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => setIsOpen(false), 150);
  }, []);

  useEffect(() => {
    const handleKeydown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      clearTimeout(hoverTimeoutRef.current);
      setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeydown);
    return () => {
      clearTimeout(hoverTimeoutRef.current);
      window.removeEventListener("keydown", handleKeydown);
    };
  }, []);

  return (
    <PopoverPrimitive.Root open={isOpen} onOpenChange={setIsOpen} modal={false}>
      <PopoverPrimitive.Trigger asChild>
        <span
          className="card-inspector-reference inline-block"
          onMouseEnter={open}
          onMouseLeave={close}
          onFocus={openNow}
          onBlur={close}
          onClick={(event) => {
            event.stopPropagation();
            openNow();
          }}
          onPointerDown={(event) => {
            event.stopPropagation();
            if (event.pointerType === "touch" || event.pointerType === "pen") {
              openNow();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openNow();
            }
          }}
          role="button"
          tabIndex={0}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          style={{ pointerEvents: "auto", touchAction: "manipulation" }}
        >
          {children}
        </span>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          className={cx(
            "card-inspector-popover z-[1100] w-[260px] rounded-lg border border-[var(--board-border)] bg-[var(--board-surface)] p-3 shadow-xl",
            "pointer-events-auto",
          )}
          role="dialog"
          tabIndex={-1}
          data-testid="card-inspector-popover"
          style={{ zIndex: CARD_PRESENTATION_LAYERS.focus }}
          aria-label={`${entity.title} inspection`}
          onMouseEnter={open}
          onMouseLeave={close}
          side="right"
          align="start"
          sideOffset={12}
          collisionPadding={12}
          avoidCollisions
          sticky="always"
          // A preview never takes focus. Returning it to the trigger on close
          // would run onFocus and immediately open the preview again.
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <GameCardFace entity={entity} density="large" />
          {entity.traits.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {entity.traits.map((trait, index) => (
                <span
                  key={`${trait}:${index}`}
                  className="inline-flex min-h-6 items-center rounded-full border border-[var(--pill-border)] bg-[var(--pill-bg)] px-2 py-1 text-[11px] font-extrabold leading-none text-[var(--pill-text)]"
                >
                  {trait}
                </span>
              ))}
            </div>
          )}
          {entity.stats.length > 0 && (
            <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(68px,1fr))] gap-1.5">
              {entity.stats.map((stat) => (
                <span
                  key={`${stat.label}:${stat.value}`}
                  className="inline-grid min-w-16 gap-0.5 rounded-md border border-[var(--board-border)] bg-[var(--board-surface-soft)] px-2 py-1.5"
                >
                  <span className="text-[11px] font-extrabold uppercase leading-none text-[var(--board-muted)]">
                    {stat.label}
                  </span>
                  <strong className="text-sm leading-none text-[var(--board-text)]">
                    {stat.value}
                  </strong>
                </span>
              ))}
            </div>
          )}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

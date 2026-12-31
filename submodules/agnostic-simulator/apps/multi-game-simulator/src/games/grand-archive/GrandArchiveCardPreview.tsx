import type { SimulatorEntity } from "@tcg/simulator-contract";
import { GrandArchiveCardFace } from "./GrandArchiveCardFace";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface GrandArchiveCardPreviewContextValue {
  readonly previewedEntityId?: string;
  readonly show: (entity: SimulatorEntity) => void;
  readonly hide: () => void;
}

const GrandArchiveCardPreviewContext = createContext<GrandArchiveCardPreviewContextValue | null>(
  null,
);

export function GrandArchiveCardPreviewProvider({ children }: { readonly children: ReactNode }) {
  const [preview, setPreview] = useState<SimulatorEntity>();
  useEffect(() => {
    if (!preview) return;
    const dismiss = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest(".ga-history-card-reference, [data-sim-entity-id]")
      )
        return;
      setPreview(undefined);
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreview(undefined);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [preview]);
  const show = useCallback((entity: SimulatorEntity) => {
    setPreview(entity.face === "public" ? entity : undefined);
  }, []);
  const hide = useCallback(() => setPreview(undefined), []);
  const value = useMemo<GrandArchiveCardPreviewContextValue>(
    () => ({ previewedEntityId: preview?.id, show, hide }),
    [preview?.id, show, hide],
  );

  return (
    <GrandArchiveCardPreviewContext.Provider value={value}>
      {children}
      {preview ? (
        <div
          id="ga-card-preview"
          className="ga-hand-preview"
          data-testid="ga-card-preview"
          data-ga-overlay="card-preview"
          role="dialog"
          aria-label={`Card preview: ${preview.title}`}
        >
          <GrandArchiveCardFace
            embedded
            crossOrigin="anonymous"
            as="div"
            entity={preview}
            printed
            density="full"
            fill
            fullImageFit="contain"
          />
        </div>
      ) : null}
    </GrandArchiveCardPreviewContext.Provider>
  );
}

export function useGrandArchiveCardPreview(): GrandArchiveCardPreviewContextValue {
  const context = useContext(GrandArchiveCardPreviewContext);
  if (!context) throw new Error("useGrandArchiveCardPreview must be used inside its provider.");
  return context;
}

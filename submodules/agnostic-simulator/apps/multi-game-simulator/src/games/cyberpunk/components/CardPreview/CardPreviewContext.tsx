import {
  createContext,
  useContext,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { IconX } from "@tabler/icons-react";
import {
  CyberpunkCardFace,
  cyberpunkCardEntity,
  type CardPreviewDetails,
} from "../GameBoard/CyberpunkCardFace";
export type { CardPreviewDetails } from "../GameBoard/CyberpunkCardFace";
import { useHasHover } from "../../../../lib/media-query";
import { CARD_PRESENTATION_LAYERS } from "@tcg/simulator-ui";
import { useCardInspect, type InspectCard } from "../GameBoard/CardInspectContext";
import classes from "./CardPreview.module.css";

type CardAccent = "blue" | "green" | "red" | "yellow";

interface CardPreviewState {
  imageUrl?: string;
  /** Explicit authorization; hidden input is rejected even if it carries an image URL. */
  face: "public" | "hidden";
  alt?: string;
  color?: CardAccent;
  details?: CardPreviewDetails;
  attachments?: InspectCard[];
}

const ACCENT_HEX: Record<CardAccent, string> = {
  blue: "#4ad9ff",
  green: "#4af58a",
  red: "#ff4a6b",
  yellow: "#f5e642",
};

interface CardPreviewContextValue {
  show: (state: CardPreviewState) => void;
  hide: () => void;
}

const CardPreviewContext = createContext<CardPreviewContextValue | null>(null);

export function CardPreviewProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CardPreviewState | null>(null);
  const hasHover = useHasHover();
  const { inspect } = useCardInspect();
  const value = useMemo<CardPreviewContextValue>(
    () => ({
      show: (next) => {
        if (next.face !== "public") {
          setState(null);
          return;
        }
        if (!hasHover) {
          setState(null);
          inspect({
            imageUrl: next.imageUrl,
            face: "public",
            name: next.details?.name ?? next.alt,
            color: next.color,
            attachments: next.attachments,
            details: next.details,
          });
          return;
        }
        setState(next);
      },
      hide: () => {
        if (!hasHover) {
          return;
        }
        setState(null);
      },
    }),
    [hasHover, inspect],
  );

  return (
    <CardPreviewContext.Provider value={value}>
      {children}
      <div
        className={`${classes.preview} ${state ? classes.visible : ""}`}
        style={
          state
            ? ({
                zIndex: CARD_PRESENTATION_LAYERS.focus,
                border: `2px solid ${state.color ? ACCENT_HEX[state.color] : "#f5e642"}`,
                boxShadow: `0 0 0 1px rgb(0 0 0 / 80%), 0 0 24px ${
                  state.color ? ACCENT_HEX[state.color] : "#f5e642"
                }55, 0 20px 50px rgb(0 0 0 / 90%)`,
                backgroundColor: "#08070c",
                ["--accent" as string]: state.color ? ACCENT_HEX[state.color] : "#f5e642",
              } as CSSProperties)
            : undefined
        }
      >
        {state ? (
          <>
            <CyberpunkCardFace
              entity={cyberpunkCardEntity({ ...state, name: state.details?.name ?? state.alt })}
              details={state.details}
            />
            <button
              type="button"
              aria-label="Close preview"
              className={classes.close}
              onClick={() => setState(null)}
            >
              <IconX size={18} stroke={2.5} aria-hidden="true" />
            </button>
          </>
        ) : null}
      </div>
    </CardPreviewContext.Provider>
  );
}

export function useCardPreview(): CardPreviewContextValue {
  const ctx = useContext(CardPreviewContext);
  // Outside the provider, the hooks are no-ops so cards can still render.
  if (!ctx) {
    return { show: () => {}, hide: () => {} };
  }
  return ctx;
}

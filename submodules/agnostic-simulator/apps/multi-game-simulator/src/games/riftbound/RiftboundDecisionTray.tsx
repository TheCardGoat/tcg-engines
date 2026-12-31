import { m } from "../../i18n/messages";
import { riftboundTextureUrl } from "./card-art";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { RiftboundCardPreviewContext } from "./RiftboundCardInspection";
import { createPortal } from "react-dom";
import { AnimatePresence } from "motion/react";
import {
  ArrowDownToLine,
  ArrowUpToLine,
  BookOpen,
  Crosshair,
  Gem,
  Layers3,
  Minus,
  PanelBottomOpen,
  Sparkles,
  Swords,
  X,
  type LucideIcon,
} from "lucide-react";
import type { GameState } from "@tcg/riftbound-engine";
import "./decision-tray.css";

// Read the measured arena size even when decisions are portaled into the tabletop.
export const PhoneWidth = createContext(0);
const decisionSeals: Partial<Record<NonNullable<GameState["prompt"]>["type"], LucideIcon>> = {
  damage: Swords,
  damageReplacement: Swords,
  splitDamage: Swords,
  payPower: Gem,
  payEnergy: Gem,
  effectPayment: Gem,
  replacementPayment: Gem,
  equipPayment: Gem,
  targets: Crosshair,
  selectCards: Crosshair,
  targetSubset: Crosshair,
  triggerSubject: Crosshair,
  orderTriggers: Layers3,
  recycleOrder: Layers3,
  playOrder: Layers3,
  inspectDeck: Layers3,
};

/** Keep the playfield coordinates while drawing choices above the pending spell and its arrows. */
export function RiftboundDecisionLayer({
  children,
  combat = false,
}: {
  children: ReactNode;
  combat?: boolean;
}) {
  const [tabletop, setTabletop] = useState<Element | null>();
  const locate = useCallback((node: HTMLSpanElement | null) => {
    if (node) setTabletop(node.closest(".riftbound-tabletop"));
  }, []);
  // An exiting tray must not intercept the next grab from the hand.
  const phone = useContext(PhoneWidth);
  const presence = phone ? children : <AnimatePresence>{children}</AnimatePresence>;
  return (
    <>
      <span hidden ref={locate} />
      {tabletop
        ? createPortal(
            <div
              className={
                combat
                  ? "riftbound-decision-layer riftbound-showdown-hud"
                  : "riftbound-decision-layer"
              }
            >
              {presence}
            </div>,
            tabletop,
          )
        : tabletop === null && presence}
    </>
  );
}

export function RiftboundDecisionTray({
  prompt,
  compact,
  phoneContent,
  sourceId,
  title,
  titleSource,
  onClose,
  inspection,
  onMinimize,
  preferredDock = "bottom",
  instruction,
  rulesText,
  illustration,
  children,
}: {
  prompt: GameState["prompt"];
  compact?: ReactNode;
  phoneContent?: ReactNode;
  sourceId?: string;
  title: string;
  titleSource?: { id: string; cardId: string };
  onClose?: () => void;
  inspection: boolean;
  onMinimize?: () => void;
  preferredDock?: "top" | "bottom";
  instruction?: string;
  rulesText?: string;
  illustration?: string;
  children: ReactNode;
}) {
  const [chosenDock, setDock] = useState<"top" | "bottom">();
  const dock = chosenDock ?? preferredDock;
  const decision = prompt ?? sourceId;
  const [collapsedPrompt, setCollapsedPrompt] = useState<typeof decision>();
  const [rulesFor, setRulesFor] = useState<typeof decision>();
  const rulesOpen = !!rulesText && !!decision && rulesFor === decision;
  const startY = useRef<number | null>(null);
  const dragged = useRef(false);
  const width = useContext(PhoneWidth);
  const [expanded, setExpanded] = useState<typeof decision>();
  const compactDefault = !!width && !!compact;
  const collapsed =
    !!decision && (compactDefault ? expanded !== decision : collapsedPrompt === decision);
  const moveLabel = dock !== "top" ? m.move_decision_to_top() : m.move_decision_to_bottom();
  const titleNode = <strong aria-live="polite">{title}</strong>;
  const getPreview = useContext(RiftboundCardPreviewContext);
  const openPreview = titleSource && getPreview(titleSource);
  const close = onClose && (
    <button type="button" onClick={onClose} aria-label={m.close_card_action()}>
      <X size={15} aria-hidden="true" />
    </button>
  );
  if (!decision)
    return (
      <>
        <header>
          {titleNode}
          {close}
        </header>
        {children}
      </>
    );
  const Seal = (prompt && decisionSeals[prompt.type]) || Sparkles;
  const heading = (
    <>
      <span className="riftbound-decision-seal" aria-hidden="true">
        <Seal size={18} />
      </span>
      {collapsed && compactDefault && illustration ? (
        <img
          className="riftbound-pick-art"
          src={riftboundTextureUrl(illustration)}
          alt={title}
          draggable={false}
        />
      ) : (
        titleNode
      )}
    </>
  );
  return (
    <div
      className="riftbound-decision-tray"
      data-decision-kind={prompt?.type === "cards" ? prompt.reason : prompt?.type}
      data-dock={dock}
      data-collapsed={collapsed}
      data-inspection={inspection}
    >
      <header className="riftbound-tray-heading">
        {illustration && (
          <img className="riftbound-heading-art" alt="" src={riftboundTextureUrl(illustration)} />
        )}
        {openPreview ? (
          <button
            className="riftbound-tray-title"
            type="button"
            title={m.preview_title({ title })}
            aria-label={m.preview_title({ title })}
            onClick={openPreview}
          >
            {heading}
          </button>
        ) : (
          <div className="riftbound-tray-title">{heading}</div>
        )}
        <div className="riftbound-tray-tools">
          <button
            type="button"
            title={moveLabel + " (or drag)"}
            aria-label={moveLabel}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              startY.current = event.clientY;
              dragged.current = false;
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerCancel={() => {
              startY.current = null;
            }}
            onPointerUp={(event) => {
              if (startY.current === null) return;
              const delta = event.clientY - startY.current;
              startY.current = null;
              if (Math.abs(delta) < 12) return;
              dragged.current = true;
              setDock(delta < 0 ? "top" : "bottom");
            }}
            onClick={(event) => {
              if (!dragged.current || event.detail === 0)
                setDock(dock !== "top" ? "top" : "bottom");
              dragged.current = false;
            }}
          >
            {dock !== "top" ? <ArrowUpToLine size={18} /> : <ArrowDownToLine size={18} />}
          </button>
          <button
            type="button"
            aria-expanded={!collapsed}
            title={collapsed ? m.restore_decision() : m.minimize_decision()}
            aria-label={collapsed ? m.restore_decision() : m.minimize_decision()}
            onClick={
              onMinimize ??
              (() => {
                if (compactDefault) setExpanded(collapsed ? decision : undefined);
                else setCollapsedPrompt(collapsed ? undefined : decision);
              })
            }
          >
            {collapsed ? <PanelBottomOpen size={18} /> : <Minus size={18} />}
          </button>
          {!collapsed && rulesText && (
            <button
              type="button"
              aria-label={m.card_rules()}
              title={m.card_rules()}
              aria-expanded={rulesOpen}
              onClick={() => setRulesFor(rulesOpen ? undefined : decision)}
            >
              <BookOpen size={16} aria-hidden="true" />
            </button>
          )}
          {collapsed && compactDefault && compact}
          {!(collapsed && compactDefault) && close}
        </div>
      </header>
      <div className="riftbound-tray-content" hidden={collapsed}>
        {instruction && instruction !== title && (
          <p className="riftbound-tray-instruction">{instruction}</p>
        )}
        {rulesOpen && rulesText && (
          <div className="riftbound-tray-rules">
            <RiftboundRulesText text={rulesText} omitReminderText />
          </div>
        )}
        {width && phoneContent ? phoneContent : children}
      </div>
    </div>
  );
}

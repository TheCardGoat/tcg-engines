import { RiftboundCardFace } from "./RiftboundCardFace";
import { riftboundPrintedEntity } from "./riftbound-entity";
import { m } from "../../i18n/messages";
import { useEffect, useMemo, useState } from "react";
import { riftboundCardsByCanonicalId } from "@tcg/riftbound-cards";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { ChevronRight, ScrollText } from "lucide-react";
import { EventLogPanel } from "@tcg/simulator-ui";
import type { SimulatorEventLogEntry } from "@tcg/simulator-contract";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { projectRiftboundMoveLog } from "./move-log-projection";
import "./riftbound-move-log.css";

interface RiftboundMoveLogProps {
  state: RiftboundClientMatchStateV1;
  viewerId: string;
  floating?: boolean;
  spectating?: boolean;
}

/** Match-log section for the match menu (hamburger) sidebar: collapsed until
 * opened, with an unread badge in the summary. Entries already carry the
 * viewer's projection — private details appear only on the viewer's own moves. */
export function RiftboundMoveLog({ state, viewerId, floating, spectating }: RiftboundMoveLogProps) {
  const moveLog = state.moveLog ?? [];
  const [open, setOpen] = useState(false);
  const [seenThrough, setSeenThrough] = useState(0);
  const entries = useMemo(() => projectRiftboundMoveLog(state, viewerId), [state, viewerId]);
  const lastReveal =
    floating &&
    moveLog.findLast(
      (entry) => entry.revealedCardId && (spectating || entry.playerId !== viewerId),
    );
  const revealedCard =
    lastReveal && lastReveal.revealedCardId
      ? riftboundCardsByCanonicalId.get(lastReveal.revealedCardId)
      : undefined;
  const revealFace = revealedCard && (
    <RiftboundCardFace
      entity={riftboundPrintedEntity(revealedCard)}
      as="div"
      embedded
      fill
      fullImageChrome="edge-to-edge"
    />
  );
  const printedRules = revealedCard?.rulesTextPlain || revealedCard?.effectTextPlain;
  const latest = moveLog.length ? moveLog[moveLog.length - 1]!.sequence : 0;
  useEffect(() => {
    if (open) setSeenThrough(latest);
  }, [open, latest]);
  if (!floating && !moveLog.length) return null;
  const unread = Math.min(moveLog.filter((entry) => entry.sequence > seenThrough).length, 9);
  const seatLabels = spectating
    ? { player: m.player_1(), opponent: m.player_2() }
    : { player: m.you(), opponent: m.rival() };
  return (
    <details
      className={floating ? "riftbound-combat-log" : "riftbound-menu-log"}
      open={open}
      onToggle={(event) => setOpen((event.target as HTMLDetailsElement).open)}
    >
      <summary>
        <ScrollText size={20} aria-hidden="true" />
        <span>{floating ? m.log() : m.match_log()}</span>
        {revealedCard && (
          <span className="riftbound-last-reveal">
            <span aria-hidden="true" className="riftbound-reveal-face">
              {revealFace}
            </span>
            <span>
              <small>{m.last_reveal()}</small>
              <strong>{revealedCard.name}</strong>
            </span>
          </span>
        )}
        {!floating && unread > 0 && (
          <span
            className="riftbound-menu-log-badge"
            aria-label={m.unread_new_log_entries({ unread })}
          >
            {unread}
          </span>
        )}
        {!floating && <ChevronRight size={18} aria-hidden="true" />}
      </summary>
      {open && (
        <div className="riftbound-statements-log" aria-label={m.match_log()}>
          {revealedCard && (
            <figure className="riftbound-log-reveal">
              <span aria-hidden="true" className="riftbound-reveal-face">
                {revealFace}
              </span>
              <figcaption>
                <strong>{revealedCard.name}</strong>
                <small>{revealedCard.cardType}</small>
                {printedRules && (
                  <p>
                    <RiftboundRulesText text={printedRules} />
                  </p>
                )}
              </figcaption>
            </figure>
          )}
          <EventLogPanel
            entries={entries}
            density="compact"
            embedded={!floating}
            showHeader={false}
            autoScroll="when-near-bottom"
            seatLabels={seatLabels}
            readableCopy
            renderMessage={(entry: SimulatorEventLogEntry) => (
              <>
                <strong className="riftbound-log-speaker">
                  {entry.seatId === "player" ? seatLabels.player : seatLabels.opponent}
                </strong>
                {" · "}
                <span className="riftbound-move-log-message">{entry.message}</span>
                {entry.sourceKey?.endsWith(".actor") && (
                  <span className="riftbound-move-log-private">{m.only_you()}</span>
                )}
              </>
            )}
          />
        </div>
      )}
    </details>
  );
}

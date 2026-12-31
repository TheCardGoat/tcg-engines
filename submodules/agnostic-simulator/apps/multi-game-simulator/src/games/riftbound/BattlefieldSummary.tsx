import { Info, Swords } from "lucide-react";
import { m } from "../../i18n/messages";
import { cardDisplayText, useRiftboundPresentation } from "./card-localization";
import { RiftboundRulesText } from "./RiftboundRulesText";
import { actionStateDescription } from "./card-availability";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";
import { RiftboundCardFace as CardFace } from "./RiftboundCardFace";
import { cardController, sameTableSide } from "@tcg/riftbound-tabletop";
import type { CardGesture } from "./manual-interactions";
import { Popover } from "@mantine/core";
import { useState, type ReactNode } from "react";
import { ZoneMightPreviewRows, zoneMightPreview } from "./ZoneMightPreview";
import { PointerDroppable } from "@tcg/simulator-ui";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { RiftboundUnitGlyph } from "./RiftboundUnitCount";
import { RiftboundCardTarget } from "./RiftboundCardTarget";

import { arenaZoneCards, arenaZoneId, battlefieldTotals, battlefieldCard } from "./arena-layout";
import { cardMight, mightBreakdown } from "./card-might";
const GLYPHS = "https://cdn.tcg.online/public/riftbound/icons/v1/";

export function BattlefieldSummary({
  state,
  phone = false,
  owner,
  viewerId,
  zone,
  selected,
  disabled,
  onSelect,
  onGesture,
  onInspect,
  onBrowse,
  boardInteraction,
}: {
  state: RiftboundClientMatchStateV1;
  phone?: boolean;
  owner: string;
  viewerId: string;
  zone: "play" | "battlefieldTwo" | "battlefieldThree";
  selected: string | null;
  disabled: boolean;
  onSelect: (id: string | null) => void;
  onGesture?: CardGesture;
  onInspect: (id: string) => void;
  onBrowse: () => void;
  boardInteraction?: RiftboundBoardInteraction;
}) {
  const { entityFor, cardName, locale } = useRiftboundPresentation();
  const card = battlefieldCard(state, zone);
  const combat = boardInteraction?.combat;
  const fieldCombat = combat?.zone === arenaZoneId(owner, zone) ? combat : undefined;
  const cards =
    state.runtimeProfile === "automated-practice" || state.runtimeProfile === "automated-hosted"
      ? card
        ? [card]
        : []
      : card?.battlefieldZone
        ? [card]
        : arenaZoneCards(state, owner, "battlefields");
  const publicCard = card?.face === "up";
  // The damage-position menu can close over the battlefield title. During assignment
  // the title and rules still open inspection explicitly without obscuring the rank controls.
  const passivePreview = !phone && boardInteraction?.damageBoardControls?.zone !== `shared:${zone}`;

  const name = card && publicCard ? (cardName(card.cardId, state) ?? "Battlefield") : "Battlefield";
  const text = card && publicCard ? cardDisplayText(card.cardId, state, locale) : undefined;
  const rules = text?.rulesTextPlain || text?.effectTextPlain;
  const controller = state.manual?.fields[zone]?.controllerId;
  const controlLabel = controller
    ? sameTableSide(state, controller, viewerId)
      ? "controlled by you"
      : "controlled by opponent"
    : undefined;
  return (
    <section
      className="riftbound-field-summary"
      aria-label={`${name} battlefield summary${controlLabel ? `, ${controlLabel}` : ""}`}
    >
      {card && publicCard && (
        <BattlefieldPreviewTrigger
          className="riftbound-field-name"
          passivePreview={passivePreview}
          state={state}
          card={card}
          onInspect={onInspect}
        >
          {phone ? (
            <>
              <Info size={18} aria-hidden="true" />
              <span className="sr-only">{name}</span>
            </>
          ) : (
            name
          )}
        </BattlefieldPreviewTrigger>
      )}
      {!phone && card && publicCard && rules && (
        <BattlefieldPreviewTrigger
          className="riftbound-field-rules"
          passivePreview={passivePreview}
          state={state}
          card={card}
          onInspect={onInspect}
        >
          <RiftboundRulesText text={rules} locale={locale} omitReminderText />
        </BattlefieldPreviewTrigger>
      )}
      <PointerDroppable id={`zone:${owner}:battlefields`} disabled={disabled || owner !== viewerId}>
        {({ isOver }) => (
          <div className="riftbound-field-identity" data-over={isOver || undefined}>
            {card && !phone && (
              <div className="riftbound-field-card-tab">
                <RiftboundCardTarget
                  id={`card:${card.id}`}
                  inspectable={publicCard}
                  disabled={disabled || owner !== viewerId}
                  transformBehavior="overlay-only"
                  className="riftbound-field-thumbnail"
                  data-action-state={boardInteraction?.actionState(card.id)}
                  aria-description={actionStateDescription(boardInteraction?.actionState(card.id))}
                  aria-label={publicCard ? name : "Hidden battlefield"}
                  onClick={(event) => {
                    if (event.shiftKey && !disabled && owner === viewerId) {
                      if (onGesture) onGesture(card.id, event);
                      else onSelect(selected === card.id ? null : card.id);
                    } else if (publicCard) onInspect(card.id);
                  }}
                  onDoubleClick={() => publicCard && onInspect(card.id)}
                  onContextMenu={(event) => {
                    if (publicCard) {
                      event.preventDefault();
                      onInspect(card.id);
                    }
                  }}
                  onKeyDownCapture={(event) => {
                    if ((event.key === "Enter" || event.key === " ") && publicCard) {
                      event.preventDefault();
                      event.stopPropagation();
                      onInspect(card.id);
                    }
                  }}
                >
                  {({ isDragging }) => (
                    <div style={{ opacity: isDragging ? 0 : 1 }}>
                      <CardFace
                        entity={entityFor(card, state, publicCard)}
                        fill
                        as="div"
                        fullImageChrome="edge-to-edge"
                        selected={selected === card.id}
                      />
                    </div>
                  )}
                </RiftboundCardTarget>
              </div>
            )}
            {cards.length > 1 && (
              <button className="riftbound-field-more" type="button" onClick={onBrowse}>
                View {cards.length} cards
              </button>
            )}
          </div>
        )}
      </PointerDroppable>
      {state.manual?.fields[zone]?.brush && (
        <div className="riftbound-field-declarations" role="status">
          {state.manual.fields[zone]?.brush && <span>{state.manual.fields[zone]!.brush}</span>}
        </div>
      )}
      <div className="riftbound-field-score-lines">
        {[...state.players]
          .filter(
            (player, index, players) =>
              !state.teams?.[player] ||
              players.findIndex((other) => state.teams?.[other] === state.teams?.[player]) ===
                index,
          )
          .sort((a, b) => Number(a === viewerId) - Number(b === viewerId))
          .map((player) => {
            return (
              <RiftboundZoneTotals
                key={player}
                state={state}
                player={player}
                viewerId={viewerId}
                zone={zone}
                aggregateTeam={!!state.teams?.[player]}
                projectedDamage={
                  sameTableSide(state, player, viewerId) ? fieldCombat?.yours : fieldCombat?.theirs
                }
              />
            );
          })}
      </div>
    </section>
  );
}

/** Public unit totals shared by battlefield rows and each player's base. */
export function RiftboundZoneTotals({
  state,
  player,
  viewerId,
  zone,
  grouped = false,
  aggregateTeam = false,
  projectedDamage,
}: {
  state: RiftboundClientMatchStateV1;
  player: string;
  viewerId: string;
  zone: "play" | "battlefieldTwo" | "battlefieldThree" | "base";
  grouped?: boolean;
  aggregateTeam?: boolean;
  projectedDamage?: number;
}) {
  const { cardName } = useRiftboundPresentation();
  const [disclosure, setDisclosure] = useState<"preview" | "details" | null>(null);
  const members =
    aggregateTeam && state.teams?.[player]
      ? state.players.filter((id) => state.teams?.[id] === state.teams?.[player])
      : [player];
  const local = sameTableSide(state, player, viewerId);
  const sideCards = Object.values(state.cards).filter(
    (c) => members.includes(cardController(c)) && c.zone === zone,
  );
  if (!grouped && !sideCards.length && projectedDamage === undefined) return null;
  const parts = members.map((id) => battlefieldTotals(state, id, zone));
  const totals = {
    units: parts.reduce((n, t) => n + t.units, 0),
    might: parts.some((t) => t.might === null)
      ? null
      : parts.reduce((n, t) => n + (t.might ?? 0), 0),
    unknownUnits: parts.some((t) => t.unknownUnits),
  };
  const side = aggregateTeam
    ? (state.teams?.[player] ?? player)
    : player === viewerId
      ? zone === "base"
        ? "Your base"
        : "You"
      : state.players.length > 2
        ? `Seat ${state.players.indexOf(player) + 1}${zone === "base" ? " base" : ""}`
        : zone === "base"
          ? "Opponent base"
          : "Opponent";
  const peers = state.players.filter((id) => sameTableSide(state, id, viewerId) === local);
  const position =
    !aggregateTeam && state.players.length > 2 && zone !== "base"
      ? { left: `${((peers.indexOf(player) + 0.5) / peers.length) * 100}%` }
      : undefined;
  const publicUnits = sideCards.filter(
    (entry) =>
      !entry.attachedTo &&
      !entry.hiddenAt &&
      entry.face === "up" &&
      (entry.animationOverride?.cardType ?? state.cardDefinitions[entry.cardId]?.cardType ?? "")
        .toLowerCase()
        .endsWith("unit"),
  );
  const preview = zoneMightPreview(state, player, zone);
  const damageLabel =
    projectedDamage === undefined
      ? undefined
      : m.projected_combat_damage_amount({ amount: projectedDamage });
  return (
    <Popover
      position={local ? "top" : "bottom"}
      withinPortal
      shadow="md"
      width="auto"
      opened={disclosure !== null}
      onChange={(opened) => {
        if (!opened) setDisclosure(null);
      }}
    >
      <Popover.Target>
        <button
          type="button"
          className="riftbound-field-score-line"
          onMouseEnter={() => {
            if (preview) setDisclosure((value) => (value === "details" ? value : "preview"));
          }}
          onMouseLeave={() => setDisclosure((value) => (value === "preview" ? null : value))}
          onFocus={() => {
            if (preview) setDisclosure((value) => (value === "details" ? value : "preview"));
          }}
          onBlur={() => setDisclosure((value) => (value === "preview" ? null : value))}
          onClick={() => setDisclosure((value) => (value === "details" ? null : "details"))}
          aria-expanded={disclosure !== null}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setDisclosure(null);
              event.stopPropagation();
            }
          }}
          data-local={local || undefined}
          style={position}
          aria-label={`${side}: ${totals.might ?? "unknown"} might, ${totals.units}${totals.unknownUnits ? " plus unknown" : ""} units. ${damageLabel ? `${damageLabel}. ` : ""}Show calculation`}
        >
          <span
            data-combat-side={projectedDamage === totals.might ? player : undefined}
            title={projectedDamage === totals.might ? damageLabel : undefined}
          >
            {grouped ? <Swords size={16} aria-hidden /> : <img src={`${GLYPHS}might.svg`} alt="" />}
            {totals.might ?? "?"}
          </span>
          <span>
            <RiftboundUnitGlyph />
            {totals.units}
            {totals.unknownUnits ? "+?" : ""}
          </span>
          {projectedDamage !== undefined && projectedDamage !== totals.might && (
            <small className="riftbound-field-damage" title={damageLabel}>
              {m.damage_label()} <b data-combat-side={player}>{projectedDamage}</b>
            </small>
          )}
        </button>
      </Popover.Target>
      <Popover.Dropdown>
        {damageLabel && <strong>{damageLabel}</strong>}
        {disclosure === "preview" ? (
          <ZoneMightPreviewRows state={state} preview={preview} />
        ) : (
          <div style={{ width: 280, maxWidth: "75vw" }}>
            <strong>
              {side} · Might {totals.might ?? "?"}
            </strong>
            <p className="riftbound-might-explanation">
              {preview
                ? "Current Might comes from the combat calculation, including active buffs, gear, reductions and passive effects."
                : "Printed Might + Buff + gear + recorded adjustments. Combat estimates require an automated match."}
            </p>
            <ZoneMightPreviewRows state={state} preview={preview} detailed />
            {preview && (
              <p className="riftbound-might-explanation">
                Sword: attacking. Shield: defending. Includes all units in this zone, even exhausted
                units. Base units are placed together at each battlefield; allies already there
                affect conditions but are not added to the total. Movement and combat triggers,
                choices and future responses are not resolved. This is Might, not damage dealt.
              </p>
            )}
            {publicUnits.map((unit) => (
              <div key={unit.id} className="riftbound-might-contribution">
                <span>
                  {cardName(unit.cardId, state)}
                  <small style={{ display: "block", opacity: 0.75 }}>
                    {Object.entries(mightBreakdown(unit, state.cardDefinitions[unit.cardId], state))
                      .filter(([key, value]) => key === "printed" || value)
                      .map(([key, value]) => `${key}: ${value ?? "?"}`)
                      .join(" · ")}
                  </small>
                </span>
                <strong>{cardMight(unit, state.cardDefinitions[unit.cardId], state) ?? "?"}</strong>
              </div>
            ))}
            {!publicUnits.length && <p>No public units.</p>}
            {totals.unknownUnits && <p>Face-down units are excluded; total might is unknown.</p>}
          </div>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}

/** Printed battlefield information belongs to the mat, below the unit canvas. */
export function BattlefieldText({
  state,
  zone,
}: {
  state: RiftboundClientMatchStateV1;
  zone: "play" | "battlefieldTwo" | "battlefieldThree";
}) {
  const { cardName, locale } = useRiftboundPresentation();
  const card = battlefieldCard(state, zone);
  if (!card || card.face !== "up") return null;
  const text = cardDisplayText(card.cardId, state, locale);
  const rules = text?.rulesTextPlain || text?.effectTextPlain;
  return (
    <>
      <strong className="riftbound-field-name">
        {cardName(card.cardId, state) ?? "Battlefield"}
      </strong>
      {rules && (
        <p className="riftbound-field-rules">
          <RiftboundRulesText text={rules} locale={locale} omitReminderText />
        </p>
      )}
    </>
  );
}

/** Full printed face; board crop profiles never apply to this inspection surface. */
function BattlefieldPreviewTrigger({
  state,
  card,
  className,
  passivePreview,
  children,
  onInspect,
}: {
  state: RiftboundClientMatchStateV1;
  card: RiftboundClientMatchStateV1["cards"][string];
  className: string;
  passivePreview: boolean;
  children: ReactNode;
  onInspect: (id: string) => void;
}) {
  const { entityFor } = useRiftboundPresentation();
  const [opened, setOpened] = useState(false);
  return (
    <Popover
      opened={passivePreview && opened}
      onChange={setOpened}
      position="bottom"
      width="min(420px, calc(100vw - 32px))"
      withinPortal
      zIndex={400}
      shadow="lg"
    >
      <Popover.Target>
        <button
          type="button"
          className={`${className} riftbound-field-preview-trigger`}
          onMouseEnter={() => setOpened(passivePreview)}
          onMouseLeave={() => setOpened(false)}
          onFocus={() => setOpened(passivePreview)}
          onBlur={() => setOpened(false)}
          onClick={() => {
            setOpened(false);
            onInspect(card.id);
          }}
        >
          {children}
        </button>
      </Popover.Target>
      <Popover.Dropdown className="riftbound-field-card-preview">
        <CardFace
          entity={entityFor(card, state, true)}
          as="div"
          fill
          imageMode="full"
          fullImageChrome="edge-to-edge"
        />
      </Popover.Dropdown>
    </Popover>
  );
}

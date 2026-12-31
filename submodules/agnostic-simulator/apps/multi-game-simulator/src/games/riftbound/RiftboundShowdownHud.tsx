import { RiftboundChoiceCard } from "./RiftboundChoiceCard";
import { m } from "../../i18n/messages";
import { RiftboundCardFace as CardFace } from "./RiftboundCardFace";
import { useMemo } from "react";
import { riftboundDecisionEntities } from "./RiftboundActionSummary";
import { RiftboundDecisionLayer, RiftboundDecisionTray } from "./RiftboundDecisionTray";
import { RiftboundPrimaryButton } from "./RiftboundPrimaryButton";
import { RiftboundTimingIndicator } from "./RiftboundTimingIndicator";
import type { MoveShowdownTiming } from "./move-showdown-timing";
import type { ReactNode } from "react";
import { useState } from "react";
import { Tooltip } from "@mantine/core";
import { IconCheck, IconArrowBackUp, IconRefresh } from "@tabler/icons-react";
import type { GameState, CombatDamagePreview, DamagePreventionOption } from "@tcg/riftbound-engine";
import { RiftboundDamagePriorityRows } from "./RiftboundDamageOrderRows";
import type { DamagePriorityChoice } from "./damage-priority-choice";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";
import { showdownView } from "./showdown-view";
import { RiftboundPassTimerButton } from "./RiftboundPassTimer";
import type { RiftboundPassTimerControl } from "./use-auto-pass-timer";
import "./riftbound-showdown.css";

function DamageOrderDisclosure({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="riftbound-damage-order-disclosure"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{m.set_damage_order()}</summary>
      {open && <div className="riftbound-damage-order-editor">{children}</div>}
    </details>
  );
}

/** Screen-anchored controls. No state in this component changes the board bounds. */
export function RiftboundShowdownHud({
  state,
  timing,
  viewerId = "p1",
  showCombatControls,
  waitingReason,
  busy,
  advance,
  priorityControl,
  damage,
  damageAutomatic,
  damageChangeable,
  damageSurvivalChoice,
  damageChoiceGroup,
  damageChanged,
  damageOrderEditor,
  damagePriority,
  damageOrder,
  damageBoardControls,
  onPrioritizeDamage,
  onReorderDamage,
  takeback,
  passTimer,
  onConfirmDamage,
  onResetDamage,
  onReplacement,
  replacementOnCard,
}: {
  replacementOnCard?: (option: DamagePreventionOption) => boolean;
  state: GameState;
  timing?: MoveShowdownTiming;
  viewerId?: "p1" | "p2";
  showCombatControls: boolean;
  waitingReason?: string;
  busy: boolean;
  advance?: { disabled: boolean; run: () => void };
  priorityControl: ReactNode;
  damage?: CombatDamagePreview;
  damageAutomatic?: boolean;
  damageChangeable?: boolean;
  damageSurvivalChoice?: boolean;
  damageChoiceGroup?: string;
  damageChanged?: boolean;
  damageOrderEditor?: ReactNode;
  damagePriority?: DamagePriorityChoice;
  damageOrder?: string[];
  damageBoardControls?: RiftboundBoardInteraction["damageBoardControls"];
  onPrioritizeDamage?: (id: string) => void;
  onReorderDamage?: (order: string[]) => string | undefined;
  takeback?: { run: () => void; disabled: boolean };
  passTimer?: RiftboundPassTimerControl;
  onConfirmDamage: () => void;
  onResetDamage: () => void;
  onReplacement: (id: string) => void;
}) {
  const view = showdownView(state, viewerId);
  const assigning = damage && view.local;
  const resolving = busy && view.local;
  const replacement =
    state.prompt?.type === "damageReplacement" && view.local ? state.prompt : undefined;
  const entities = useMemo(
    () => (assigning || replacement ? riftboundDecisionEntities(state, viewerId) : undefined),
    [state, assigning, replacement, viewerId],
  );
  const combatControls = (
    <div className="riftbound-showdown-action" data-busy={busy || undefined}>
      <div
        className={timing && !assigning && !replacement ? "sr-only" : "riftbound-showdown-caption"}
        role="status"
        aria-live="polite"
      >
        {resolving
          ? m.resolving()
          : replacement
            ? m.choose_the_effect_to_apply_first()
            : assigning
              ? damageAutomatic
                ? m.assigning_damage()
                : damage.status === "choice"
                  ? m.effect_choice_follows()
                  : damageChangeable
                    ? damageSurvivalChoice
                      ? damageChoiceGroup
                        ? m.tap_a_damagechoicegroup_unit_to_change_its_outcome({
                            damageChoiceGroup,
                          })
                        : m.tap_a_unit_to_change_its_outcome()
                      : m.tap_a_unit_to_choose_who_takes_damage()
                    : m.confirm_damage()
              : view.title}
        <span className="sr-only">
          {" "}
          {assigning ? m.preview_only_select_a_unit_to_change_the_legal_damage() : view.hint}{" "}
          {view.consequence}
        </span>
      </div>
      {assigning &&
      damage.status === "ready" &&
      damagePriority &&
      damageOrder &&
      onPrioritizeDamage ? (
        <RiftboundDamagePriorityRows
          state={state}
          priority={damagePriority}
          progress={damageBoardControls?.progress}
          order={damageOrder}
          preview={damage}
          entities={entities}
          disabled={busy || !!damageBoardControls?.editingDisabled}
          onPrioritize={onPrioritizeDamage}
          onReorder={busy || damageBoardControls?.editingDisabled ? undefined : onReorderDamage}
        />
      ) : (
        assigning &&
        damage.status === "ready" && (
          <details className="riftbound-damage-breakdown">
            <summary>{m.damage_breakdown()}</summary>
            <ul className="riftbound-combat-outcome">
              {damage.entries.map((entry) => {
                const entity = entities?.get(entry.id);
                return (
                  <li key={entry.id} data-lethal={entry.defeat}>
                    {entity && (
                      <span aria-hidden="true" className="riftbound-roster-portrait">
                        <CardFace entity={entity} as="div" fill fullImageChrome="edge-to-edge" />
                      </span>
                    )}
                    <span>
                      <strong>{entity?.title ?? m.unit()}</strong>
                      <small>
                        {entry.defeat === "yes"
                          ? m.defeated()
                          : entry.defeat === "uncertain"
                            ? m.replacement_possible()
                            : m.survives_assignment()}
                      </small>
                    </span>
                    <b>
                      {entry.damage}
                      <small>{m.damage()}</small>
                    </b>
                  </li>
                );
              })}
            </ul>
          </details>
        )
      )}
      <div className="riftbound-showdown-buttons">
        <div className="riftbound-showdown-tools">
          {passTimer ? (
            <RiftboundPassTimerButton timer={passTimer} />
          ) : takeback ? (
            <Tooltip
              label={m.take_back_last_move()}
              events={{ hover: true, focus: true, touch: true }}
              withinPortal
            >
              <button
                className="riftbound-sigil-button"
                aria-label={m.take_back_last_move()}
                disabled={busy || takeback.disabled}
                onClick={takeback.run}
              >
                <IconArrowBackUp size={20} />
              </button>
            </Tooltip>
          ) : null}
          {assigning && damageChanged && (
            <Tooltip
              label={m.reset_assignment()}
              events={{ hover: true, focus: true, touch: true }}
              withinPortal
            >
              <button
                className="riftbound-sigil-button"
                aria-label={m.reset_suggestion()}
                disabled={busy}
                onClick={onResetDamage}
              >
                <IconRefresh size={20} />
              </button>
            </Tooltip>
          )}
          {priorityControl}
        </div>
        {assigning ? (
          <RiftboundPrimaryButton
            className="riftbound-showdown-primary"
            aria-label={damageBoardControls?.confirmationLabel ?? m.assign_damage()}
            title={
              damage.status === "invalid"
                ? damage.reason
                : damage.status === "choice"
                  ? m.confirm_order_replacement_choice_follows()
                  : m.confirm_damage_assignment()
            }
            disabled={
              busy ||
              damageAutomatic ||
              damage.status === "invalid" ||
              damageBoardControls?.disabled
            }
            onClick={onConfirmDamage}
          >
            <IconCheck size={20} />
            <span>{damageBoardControls?.confirmationLabel ?? m.assign_damage()}</span>
          </RiftboundPrimaryButton>
        ) : replacement ? null : (
          <RiftboundTimingIndicator
            timing={timing}
            viewerId={viewerId}
            label={view.passLabel}
            fallbackStatus={view.title}
            waitingReason={waitingReason}
            advance={advance && { disabled: busy || advance.disabled, run: advance.run }}
            timer={passTimer}
          />
        )}
      </div>
      {assigning && damageOrderEditor && !busy && (
        <DamageOrderDisclosure>{damageOrderEditor}</DamageOrderDisclosure>
      )}
      {damage?.status === "invalid" && (
        <span role="alert" className="riftbound-showdown-warning">
          {damage.reason}
        </span>
      )}
    </div>
  );
  return (
    <aside
      className="riftbound-showdown-hud"
      aria-label={m.showdown_controls()}
      data-stage={view.stage}
      data-local={view.local && !busy}
    >
      {view.yours !== undefined && (
        <span className="sr-only">
          {m.current_potential_damage_you()} {view.yours}
          {m.opponent_label()} {view.theirs}
          {m.before_pending_effects()}
        </span>
      )}
      {showCombatControls && (assigning || replacement) && (
        <div className="riftbound-showdown-action">
          <div className="riftbound-showdown-buttons">
            <RiftboundTimingIndicator
              timing={timing}
              viewerId={viewerId}
              label={view.passLabel}
              fallbackStatus={view.title}
              waitingReason={m.complete_your_choice_before_passing()}
            />
          </div>
        </div>
      )}
      {showCombatControls &&
        (assigning && damageBoardControls && !damageBoardControls.detailsOpen ? (
          <span className="sr-only" role="status">
            {damageBoardControls.confirmationHint}
          </span>
        ) : assigning || replacement ? (
          <RiftboundDecisionLayer combat>
            <div className="riftbound-combat-decision" data-damage-drawer={assigning || undefined}>
              <RiftboundDecisionTray
                prompt={state.prompt}
                title={
                  replacement ? m.choose_the_effect_to_apply_first() : m.assign_combat_damage()
                }
                inspection={false}
                onMinimize={assigning ? damageBoardControls?.toggleDetails : undefined}
              >
                {showCombatControls && replacement && (
                  <div
                    className="riftbound-replacement-options"
                    role="group"
                    aria-label={m.damage_effects()}
                  >
                    <p className="riftbound-tray-instruction">
                      {m.incoming_damage({
                        amount: replacement.amount,
                        unit: entities?.get(replacement.unit)?.title ?? m.unit(),
                      })}
                    </p>
                    {replacement.options.map((option, index) => {
                      if (replacementOnCard?.(option)) return null;
                      const effect =
                        option.kind === "double"
                          ? `${m.double_damage()} · ${replacement.amount} → ${replacement.amount * 2}`
                          : option.kind === "effectDamage"
                            ? m.prevent_effect_damage()
                            : m.prevent_next_damage();
                      const entity = option.source && entities?.get(option.source.id);
                      const choose = () => onReplacement(option.id);
                      if (!entity)
                        return (
                          <button
                            key={option.id}
                            type="button"
                            className="riftbound-game-button"
                            disabled={busy}
                            onClick={choose}
                          >
                            {effect} · {index + 1}
                          </button>
                        );
                      return (
                        <div key={option.id} className="riftbound-replacement-card">
                          <RiftboundChoiceCard
                            entity={entity}
                            disabled={busy}
                            label={`${entity.title} · ${index + 1} · ${effect}`}
                            badge={index + 1}
                            onChoose={choose}
                          />
                          <small>{effect}</small>
                        </div>
                      );
                    })}
                  </div>
                )}
                {replacement ? priorityControl : combatControls}
              </RiftboundDecisionTray>
            </div>
          </RiftboundDecisionLayer>
        ) : (
          combatControls
        ))}
    </aside>
  );
}

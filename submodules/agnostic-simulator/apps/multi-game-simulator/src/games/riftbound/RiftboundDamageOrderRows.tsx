import { pointerWithin, rectIntersection } from "@dnd-kit/core";
import { IconGripVertical, IconSwords } from "@tabler/icons-react";
import { useId, useMemo, useState } from "react";
import {
  damageImmune,
  damageRanks,
  type CombatDamagePreview,
  type GameState,
} from "@tcg/riftbound-engine";
import {
  cardArtworkRequest,
  PointerDragDropSurface,
  PointerDraggable,
  PointerDroppable,
  type DropDisposition,
} from "@tcg/simulator-ui";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { riftboundTextureUrl } from "./card-art";
import { damageUnitLabels } from "./damage-unit-labels";
import type { RiftboundBoardInteraction } from "./automated-board-interactions";
import type { DamagePriorityChoice } from "./damage-priority-choice";

type DamageProgress = NonNullable<RiftboundBoardInteraction["damageBoardControls"]>["progress"];

const arrowOffsets: Record<string, number> = {
  ArrowUp: -1,
  ArrowLeft: -1,
  ArrowDown: 1,
  ArrowRight: 1,
};

function damageRole(state: GameState, id: string) {
  const card = state.cards[id];
  if (damageImmune(state, card)) return "Damage immune";
  const ranks = damageRanks(state, card, card.controller === "p1" ? "p2" : "p1");
  if (ranks.length > 1) return "Tank or Backline";
  if (ranks[0] === 0) return "Tank";
  if (ranks[0] === 2) return "Backline";
}

export function damagePriorityTitle({ group, kind }: DamagePriorityChoice) {
  if (kind === "order") {
    const units = group === "Backline" ? "Backline units" : group === "Tank" ? "Tanks" : "units";
    return `Order ${units} for damage`;
  }
  const subject = group === "Backline" ? "Backline unit" : group === "Tank" ? "Tank" : "unit";
  return `Which ${subject} takes damage first?`;
}

export function RiftboundDamagePriorityRows({
  state,
  priority,
  progress,
  order,
  preview,
  entities,
  disabled,
  onPrioritize,
  onReorder,
}: {
  state: GameState;
  priority: DamagePriorityChoice;
  progress?: DamageProgress;
  order: string[];
  preview: Extract<CombatDamagePreview, { status: "ready" }>;
  entities: ReadonlyMap<string, SimulatorEntity> | undefined;
  disabled: boolean;
  onPrioritize: (id: string) => void;
  onReorder?: (ids: string[]) => string | undefined;
}) {
  const radioName = useId();
  const labels = damageUnitLabels(state, order);
  const eligible = new Set(priority.unitIds);
  const first = progress ? progress.assigned[0] : order.find((id) => eligible.has(id));
  const fixed = preview.entries.filter((unit) => !eligible.has(unit.id));
  const allDefeated = fixed.length > 0 && fixed.every((unit) => unit.defeat === "yes");
  const amount =
    priority.group === "Backline"
      ? `${priority.damage} damage reaches Backline`
      : priority.group === "Tank"
        ? `${priority.damage} damage reaches Tanks`
        : `${priority.damage} damage to assign`;

  return (
    <div className="riftbound-damage-priorities">
      <div className="riftbound-damage-budget">
        <IconSwords size={15} aria-hidden="true" />
        {amount}
      </div>
      {priority.kind === "order" ? (
        <RiftboundDamageOrderRows
          state={state}
          order={order.filter((id) => eligible.has(id))}
          preview={preview}
          entities={entities}
          numbered
          progress={progress}
          onSelect={disabled ? undefined : onPrioritize}
          onReorder={onReorder}
        />
      ) : (
        <div
          className="riftbound-priority-options"
          role="radiogroup"
          aria-label={damagePriorityTitle(priority)}
        >
          {priority.unitIds.map((id) => {
            const unit = preview.entries.find((entry) => entry.id === id)!;
            const title = labels.get(id)!;
            const art = entities?.get(id)?.imageUrl;
            const outcome = unit.defeat === "yes" ? "Defeated" : "Survives";
            return (
              <label
                key={id}
                className="riftbound-priority-option"
                data-damage-unit={id}
                data-damage-outcome={outcome}
                data-first={first === id || undefined}
              >
                <input
                  type="radio"
                  name={radioName}
                  checked={first === id}
                  disabled={disabled}
                  aria-label={title}
                  aria-description={`${unit.damage} damage. ${outcome}.`}
                  onChange={() => onPrioritize(id)}
                />
                {art && (
                  <span className="riftbound-roster-portrait riftbound-priority-portrait">
                    <img {...cardArtworkRequest(riftboundTextureUrl(art))} alt="" />
                  </span>
                )}
                <span className="riftbound-priority-identity">
                  <strong>{title}</strong>
                  <small>{outcome}</small>
                </span>
                <span className="riftbound-priority-amount">
                  {unit.damage}
                  <small>damage</small>
                </span>
              </label>
            );
          })}
        </div>
      )}
      {fixed.length > 0 && (
        <div className="riftbound-fixed-damage">
          <div className="riftbound-fixed-heading">
            <strong>Fixed damage · {fixed.reduce((sum, unit) => sum + unit.damage, 0)}</strong>
            {allDefeated && <small>All defeated</small>}
          </div>
          <ul aria-label="Fixed damage">
            {fixed.map((unit) => {
              const role = damageRole(state, unit.id);
              const outcome = unit.defeat === "yes" ? "Defeated" : "Survives";
              return (
                <li key={unit.id} data-damage-unit={unit.id} data-damage-outcome={outcome}>
                  <span>
                    {labels.get(unit.id)}
                    {role && <small> · {role}</small>}
                  </span>
                  {!allDefeated && <small>{outcome}</small>}
                  <b>
                    {unit.damage}
                    <span className="sr-only"> damage</span>
                  </b>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export function RiftboundDamageOrderRows({
  state,
  order,
  preview,
  entities,
  numbered,
  progress,
  onSelect,
  onReorder,
}: {
  state: GameState;
  order: string[];
  preview: Exclude<CombatDamagePreview, { status: "invalid" }>;
  entities: ReadonlyMap<string, SimulatorEntity> | undefined;
  numbered?: boolean;
  progress?: DamageProgress;
  onSelect?: (id: string) => void;
  onReorder?: (next: string[]) => string | undefined;
}) {
  const targets = state.prompt?.type === "damage" ? state.prompt.targets : order;
  const labels = useMemo(() => damageUnitLabels(state, targets), [state, targets]);
  const [rejection, setRejection] = useState<{ order: string[]; reason: string }>();
  function move(source: string | null, target: string | null): DropDisposition {
    if (!onReorder || !source || !target || source === target) return { kind: "rejected" };
    const destination = order.indexOf(target);
    if (destination < 0 || !order.includes(source)) return { kind: "rejected" };
    const next = order.filter((id) => id !== source);
    next.splice(destination, 0, source);
    const reason = onReorder(next);
    setRejection(reason ? { order, reason } : undefined);
    return { kind: reason ? "rejected" : "accepted" };
  }

  const rows = (
    <ol className="riftbound-combat-outcome" aria-label="Damage order">
      {order.map((id, index) => {
        const entity = entities?.get(id);
        const entry =
          preview.status === "ready" ? preview.entries.find((unit) => unit.id === id) : undefined;
        const title = labels.get(id) ?? entity?.title ?? "Unit";
        const outcome = !entry
          ? "Effect pending"
          : entry.defeat === "yes"
            ? "Defeated"
            : entry.defeat === "uncertain"
              ? "Replacement possible"
              : "Survives assignment";
        const role = damageRole(state, id);
        const description = role ? `${role} · ${outcome}` : outcome;
        const picked = progress?.assigned.includes(id);
        const contents = (
          <>
            {numbered ? (
              <span className="riftbound-order-handle" aria-hidden="true">
                {onReorder && <IconGripVertical size={12} />}
                <span>{picked === false ? "–" : index + 1}</span>
              </span>
            ) : (
              onReorder && (
                <IconGripVertical className="riftbound-damage-grip" size={15} aria-hidden="true" />
              )
            )}
            {entity?.imageUrl && (
              <span aria-hidden="true" className="riftbound-roster-portrait">
                <img
                  {...cardArtworkRequest(riftboundTextureUrl(entity.imageUrl))}
                  alt=""
                  draggable={false}
                />
              </span>
            )}
            <span className="riftbound-damage-unit">
              <strong>{title}</strong>
              <small>{description}</small>
            </span>
            <b>
              {entry?.damage ?? "?"}
              <small>damage</small>
            </b>
          </>
        );
        return (
          <li key={id} data-lethal={entry?.defeat} data-damage-unit={id} data-order-picked={picked}>
            {onReorder ? (
              <PointerDroppable id={id}>
                <PointerDraggable
                  id={id}
                  className="riftbound-damage-row"
                  aria-label={`Move ${title}, position ${index + 1} of ${order.length}`}
                  aria-pressed={picked}
                  onClick={onSelect && (() => onSelect(id))}
                  aria-describedby={undefined}
                  aria-description={`${entry ? entry.damage + " damage. " : ""}${description}. ${onSelect ? "Select to set the next position. " : ""}Use the arrow keys to move this unit.`}
                  onKeyDownCapture={(event) => {
                    if (event.currentTarget.dataset.dragging) return;
                    if (onSelect && (event.key === "Enter" || event.key === " ")) {
                      event.preventDefault();
                      event.stopPropagation();
                      if (!event.repeat) onSelect(id);
                      return;
                    }
                    const offset = arrowOffsets[event.key];
                    if (!offset) return;
                    event.preventDefault();
                    event.stopPropagation();
                    move(id, order[index + offset] ?? null);
                  }}
                >
                  {contents}
                </PointerDraggable>
              </PointerDroppable>
            ) : (
              <div className="riftbound-damage-row">{contents}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
  if (!onReorder) return rows;
  return (
    <>
      <PointerDragDropSurface
        id="riftbound-damage-order"
        cancelKey={order.join("|")}
        presentation="external"
        decodeSource={(id) => id}
        renderOverlay={() => null}
        collisionDetection={(args) =>
          args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args)
        }
        touchActivationConstraint={{ delay: 150, tolerance: 6 }}
        onDragEnd={move}
      >
        {rows}
      </PointerDragDropSurface>
      {rejection?.order === order && (
        <span role="alert" className="riftbound-showdown-warning">
          {rejection.reason}
        </span>
      )}
    </>
  );
}

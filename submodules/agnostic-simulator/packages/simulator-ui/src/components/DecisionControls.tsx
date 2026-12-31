import { pointerWithin, rectIntersection } from "@dnd-kit/core";
import { IconGripVertical } from "@tabler/icons-react";
import { useId, type CSSProperties, type ReactNode } from "react";
import { PointerDragDropSurface } from "./PointerDragDropSurface";
import { PointerDraggable } from "./PointerDraggable";
import { PointerDroppable } from "./PointerDroppable";
import "../styles/decision-controls.css";

export interface DecisionOption {
  id: string;
  label: string;
  detail?: string;
  visual?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  subdued?: boolean;
  accessibleLabel?: string;
}

/** Each tile is a complete action. The adapter supplies public names and consequences. */
export function DecisionOptions({
  label,
  options,
  onChoose,
}: {
  label: string;
  options: readonly DecisionOption[];
  onChoose: (id: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="sim-decision-options">
      {options.map((option) => (
        <button
          type="button"
          key={option.id}
          disabled={option.disabled}
          data-subdued={option.subdued || undefined}
          aria-label={option.accessibleLabel}
          className="sim-decision-option"
          onClick={() => onChoose(option.id)}
        >
          {option.visual && (
            <span className="sim-decision-art" aria-hidden="true">
              {option.visual}
            </span>
          )}
          {option.icon && (
            <span aria-hidden="true" className="sim-decision-icon">
              {option.icon}
            </span>
          )}
          <span>
            <strong>{option.label}</strong>
            {option.detail && <small>{option.detail}</small>}
          </span>
        </button>
      ))}
    </div>
  );
}

export function DecisionOrder({
  items,
  label,
  firstLabel,
  confirmLabel,
  moveLabel = (name, direction) => `Move ${name} ${direction}`,
  quickFirst = true,
  inline = false,
  onChange,
  onSubmit,
  canSubmit,
}: {
  items: readonly DecisionOption[];
  label: string;
  firstLabel: string;
  quickFirst?: boolean;
  /** Keep a pair draggable like longer orders on a horizontal strip. */
  inline?: boolean;
  confirmLabel: string;
  moveLabel?: (name: string, direction: "earlier" | "later") => string;
  onChange: (ids: string[]) => void;
  onSubmit: (ids: string[]) => void;
  canSubmit: (ids: string[]) => boolean;
}) {
  const surfaceId = useId();
  const ids = items.map((item) => item.id);
  const first = (id: string) => [id, ...ids.filter((other) => other !== id)];
  if (!inline && items.length === 2 && quickFirst)
    return (
      <DecisionOptions
        label={label}
        options={items.map((item) => ({
          ...item,
          detail: firstLabel,
          disabled: !canSubmit(first(item.id)),
        }))}
        onChoose={(id) => onSubmit(first(id))}
      />
    );
  if (!inline && items.length === 2)
    return (
      <section className="sim-decision-pair" aria-label={label}>
        <div>
          {items.map((item, index) => (
            <div key={item.id} className="sim-decision-slot">
              <small>{index === 0 ? firstLabel : "Second"}</small>
              {item.visual && (
                <span className="sim-decision-art" aria-hidden="true">
                  {item.visual}
                </span>
              )}
              <strong>{item.label}</strong>
            </div>
          ))}
        </div>
        <footer>
          <button type="button" onClick={() => onChange([...ids].reverse())}>
            ⇄ Swap order
          </button>
          <button
            className="sim-decision-commit"
            type="button"
            disabled={!canSubmit(ids)}
            onClick={() => onSubmit(ids)}
          >
            {confirmLabel}
          </button>
        </footer>
      </section>
    );
  // Keep the relative order of the other entries when crossing several rows.
  // This edits the draft only. The game still validates the final sequence.
  const move = (from: number, to: number) => {
    const source = ids[from];
    if (source === undefined || ids[to] === undefined || from === to) return false;
    const next = [...ids];
    next.splice(from, 1);
    next.splice(to, 0, source);
    onChange(next);
    return true;
  };
  return (
    <div className="sim-decision-order" aria-label={label}>
      <PointerDragDropSurface
        id={surfaceId}
        cancelKey={JSON.stringify(ids)}
        presentation="external"
        renderOverlay={() => null}
        decodeSource={(id) => id}
        collisionDetection={(args) =>
          args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args)
        }
        resolveTouchRelease
        touchActivationConstraint={
          !inline && items.length > 3 ? { delay: 150, tolerance: 6 } : { distance: 6 }
        }
        onDragEnd={(source, target) =>
          source !== null && target !== null && move(ids.indexOf(source), ids.indexOf(target))
            ? { kind: "accepted" }
            : { kind: "rejected" }
        }
      >
        <ol>
          {items.map((item, index) => (
            <li key={item.id} data-order-id={item.id}>
              <PointerDroppable id={item.id} className="sim-decision-row">
                <PointerDraggable
                  id={item.id}
                  className="sim-decision-grip"
                  aria-label={`${index + 1}. ${item.label}`}
                  title={inline ? item.label : undefined}
                >
                  <IconGripVertical size={14} aria-hidden="true" />
                  <span className="sim-decision-index">{index + 1}</span>
                  {item.visual && (
                    <span aria-hidden="true" className="sim-decision-art">
                      {item.visual}
                    </span>
                  )}
                  <strong>{item.label}</strong>
                </PointerDraggable>
                {([-1, 1] as const).map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    aria-label={moveLabel(item.label, delta < 0 ? "earlier" : "later")}
                    disabled={!ids[index + delta]}
                    onClick={() => move(index, index + delta)}
                  >
                    {delta < 0 ? "↑" : "↓"}
                  </button>
                ))}
              </PointerDroppable>
            </li>
          ))}
        </ol>
      </PointerDragDropSurface>
      <button
        type="button"
        className="sim-decision-commit"
        disabled={!canSubmit(ids)}
        onClick={() => onSubmit(ids)}
      >
        {confirmLabel}
      </button>
    </div>
  );
}

/** Both endpoints share one budget. Pointer and keyboard edits transfer the same amount. */
export function DecisionSplit({
  items,
  total,
  min,
  max,
  firstAmount,
  onChange,
  onConfirm,
  confirmLabel,
  disabled = false,
}: {
  disabled?: boolean;
  items: readonly [DecisionOption, DecisionOption];
  total: number;
  min: number;
  max: number;
  firstAmount: number;
  onChange: (first: number) => void;
  onConfirm?: () => void;
  confirmLabel?: string;
}) {
  const amounts = [firstAmount, total - firstAmount];
  return (
    <section className="sim-decision-split" aria-label="Divide total">
      <div className="sim-decision-endpoints">
        {items.map((item, index) => (
          <div key={item.id}>
            {item.visual && (
              <span className="sim-decision-art" aria-hidden="true">
                {item.visual}
              </span>
            )}
            <span>{item.label}</span>
            <b>{amounts[index]}</b>
          </div>
        ))}
      </div>
      <input
        type="range"
        disabled={disabled || min === max}
        aria-label={`Amount assigned to ${items[0].label}`}
        min={min}
        max={max}
        style={
          {
            "--split-position": `${max > min ? ((firstAmount - min) * 100) / (max - min) : 50}%`,
          } as CSSProperties
        }
        value={firstAmount}
        aria-valuetext={items.map((item, i) => `${item.label}: ${amounts[i]}`).join(", ")}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      />
      {onConfirm && (
        <button
          className="sim-decision-commit"
          type="button"
          disabled={disabled}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      )}
    </section>
  );
}

import type { SimulatorEntityDecoration } from "@tcg/simulator-contract";
import { Fragment, type ReactNode } from "react";

/** A compact visual summary. The owning card or inspector names all counters,
 * including those that do not fit. The caller chooses any pinned counter. */
export function CardCounterRow({
  counters,
  limit,
  pinnedId,
  className,
  overflowClassName,
  overflowTestId,
  overflowPosition = "end",
  children,
}: {
  counters: readonly SimulatorEntityDecoration[];
  limit: number;
  pinnedId?: string;
  className?: string;
  overflowClassName?: string;
  overflowTestId?: string;
  overflowPosition?: "start" | "end";
  children: (counter: SimulatorEntityDecoration) => ReactNode;
}) {
  if (!counters.length) return null;
  const capacity = Math.max(0, Math.floor(limit));
  const last =
    pinnedId && capacity ? counters.find((counter) => counter.id === pinnedId) : undefined;
  const visible = last
    ? [...counters.filter((counter) => counter !== last).slice(0, capacity - 1), last]
    : counters.slice(0, capacity);
  const hidden = counters.length - visible.length;
  const overflow = hidden > 0 && (
    <span className={overflowClassName} data-testid={overflowTestId}>
      +{hidden}
    </span>
  );
  return (
    <span className={className} aria-hidden="true">
      {overflowPosition === "start" && overflow}
      {visible.map((counter) => (
        <Fragment key={counter.id}>{children(counter)}</Fragment>
      ))}
      {overflowPosition === "end" && overflow}
    </span>
  );
}

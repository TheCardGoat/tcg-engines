import { Fragment, type ReactNode } from "react";

/** A count-only projection. Back artwork and spacing belong to the table.
 * Never pass a private card, its ID or an action to this display. */
export function FaceDownCards({
  count,
  limit = count,
  label,
  className,
  renderBack,
  children,
  as: Root = "div",
  ...props
}: {
  count: number;
  limit?: number;
  /** Omit inside an already named button or zone. */
  label?: string;
  className?: string;
  as?: "div" | "span";
  renderBack: (index: number, visibleCount: number) => ReactNode;
  children?: ReactNode;
}) {
  const visible = Math.max(0, Math.min(count, limit));
  return (
    <Root
      {...props}
      className={className}
      data-count={count}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {Array.from({ length: visible }, (_, index) => (
        <Fragment key={index}>{renderBack(index, visible)}</Fragment>
      ))}
      {children}
    </Root>
  );
}

import type { ReactNode } from "react";
import { cx } from "../class-names";
import styles from "./TabletopCoin.module.css";

/** A visible coin face. The host supplies the mark, result and any action. */
export function TabletopCoin({
  label,
  children,
  className,
}: {
  label: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={label}
      data-tabletop-coin=""
      className={cx(styles.coin, className)}
    >
      {children ?? (
        <svg viewBox="0 0 32 32" width="50%" height="50%" aria-hidden="true">
          <path fill="currentColor" d="M16 0 20 12 32 16 20 20 16 32 12 20 0 16 12 12Z" />
        </svg>
      )}
    </span>
  );
}

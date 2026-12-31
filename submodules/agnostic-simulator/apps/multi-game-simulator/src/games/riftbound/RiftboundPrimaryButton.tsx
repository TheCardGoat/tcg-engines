import { m } from "../../i18n/messages";
import { Tooltip } from "@mantine/core";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import "./riftbound-primary-button.css";

/** Shared primary action for manual and automated Riftbound tables. */
export function RiftboundPrimaryButton({
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={`riftbound-primary-button ${className}`} />;
}

/** Keep the inactive action keyboard-discoverable while its owner is deciding. */
export function RiftboundWaitingPass({
  reason,
  label = m.pass(),
  children,
  describedBy,
  className = "",
}: {
  reason: string;
  label?: string;
  children?: ReactNode;
  describedBy?: string;
  className?: string;
}) {
  return (
    <Tooltip label={reason} events={{ hover: true, focus: true, touch: true }} withinPortal>
      <button
        type="button"
        className={`riftbound-primary-button ${className}`}
        aria-label={label}
        aria-describedby={describedBy}
        aria-disabled="true"
        aria-description={reason}
      >
        {children ?? label}
      </button>
    </Tooltip>
  );
}

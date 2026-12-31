import { m } from "../../i18n/messages";
import { ActionIcon, Tooltip } from "@mantine/core";
import { IconCheck, IconHandStop } from "@tabler/icons-react";
import type { Action, PriorityPreferences } from "@tcg/riftbound-engine";
import "./riftbound-priority.css";

export interface RiftboundPriorityProps {
  preferences: PriorityPreferences;
  disabled?: boolean;
  onChange: (action: Extract<Action, { type: "setPriority" }>) => void;
}

export function RiftboundPriorityControls({
  preferences,
  disabled = false,
  onChange,
}: RiftboundPriorityProps) {
  const label = preferences.holdNext
    ? m.cancel_next_priority_hold()
    : m.hold_next_priority_window();
  return (
    <div className="riftbound-priority-controls" role="group" aria-label={m.priority_controls()}>
      <Tooltip label={label} events={{ hover: true, focus: true, touch: true }} withinPortal>
        <ActionIcon
          className="riftbound-priority-target"
          variant="transparent"
          size={48}
          disabled={disabled}
          aria-label={label}
          aria-pressed={preferences.holdNext}
          onClick={() => onChange({ type: "setPriority", holdNext: !preferences.holdNext })}
        >
          <span className="riftbound-priority-token" aria-hidden="true">
            <IconHandStop size={18} />
            {preferences.holdNext && (
              <span className="riftbound-priority-check">
                <IconCheck size={9} />
              </span>
            )}
          </span>
        </ActionIcon>
      </Tooltip>
    </div>
  );
}

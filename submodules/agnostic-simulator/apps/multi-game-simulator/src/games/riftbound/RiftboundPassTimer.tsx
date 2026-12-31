import { m } from "../../i18n/messages";
import { Tooltip } from "@mantine/core";
import { IconHourglass } from "@tabler/icons-react";
import type { CSSProperties } from "react";
import {
  PASS_TIMER_EXTENSION_SECONDS,
  type RiftboundPassTimerControl,
} from "./use-auto-pass-timer";
import "./riftbound-pass-timer.css";

const urgent = (timer: RiftboundPassTimerControl) => timer.seconds <= 5 || undefined;

/** The take-back slot while a priority window is timed: buy thirty more seconds. */
export function RiftboundPassTimerButton({ timer }: { timer: RiftboundPassTimerControl }) {
  const label = timer.extended
    ? m.auto_pass_postponed_30_extra_seconds_granted()
    : m.auto_pass_in_secondss_press_to_add_30_more_seconds({ seconds: timer.seconds });
  return (
    <Tooltip label={label} events={{ hover: true, focus: true, touch: true }} withinPortal>
      <button
        type="button"
        className="riftbound-sigil-button riftbound-pass-timer-sigil"
        disabled={timer.extended}
        onClick={timer.extend}
        aria-label={label}
        data-urgent={urgent(timer)}
      >
        <IconHourglass size={14} />
        <span className="riftbound-pass-timer-seconds">{timer.seconds}</span>
        {!timer.extended && (
          <span className="riftbound-timer-extension" aria-hidden="true">
            +{PASS_TIMER_EXTENSION_SECONDS}
          </span>
        )}
      </button>
    </Tooltip>
  );
}

/** Gold progress fill rendered inside a timed Pass button. */
export function RiftboundPassTimerFill({ timer }: { timer: RiftboundPassTimerControl }) {
  return (
    <span
      aria-hidden="true"
      className="riftbound-pass-timer-fill"
      data-urgent={urgent(timer)}
      style={{ "--riftbound-pass-progress": timer.progress } as CSSProperties}
    />
  );
}

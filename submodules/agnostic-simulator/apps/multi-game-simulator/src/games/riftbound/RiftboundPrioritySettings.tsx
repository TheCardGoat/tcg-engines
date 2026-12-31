import { m } from "../../i18n/messages";
import { Text, Switch } from "@mantine/core";
import { IconBulb, IconCards, IconHandStop } from "@tabler/icons-react";
import type { RiftboundPriorityProps } from "./RiftboundPriorityControls";
import "./riftbound-priority.css";

export function RiftboundPrioritySettings({
  preferences,
  disabled = false,
  onChange,
}: RiftboundPriorityProps) {
  return (
    <section className="riftbound-priority-settings" aria-label={m.priority_behavior()}>
      <h3>{m.priority_behavior()}</h3>
      <Text size="sm" c="dimmed">
        {m.choose_when_the_game_waits_for_you_to_respond_these()}
      </Text>
      {disabled && (
        <Text size="sm" role="status">
          {m.priority_preferences_are_temporarily_unavailable_you_can_change_them_when()}
        </Text>
      )}
      <Switch
        label={m.auto_pass_empty_response_windows()}
        checked={preferences.mode === "auto"}
        disabled={disabled}
        onChange={(event) =>
          onChange({
            type: "setPriority",
            mode: event.currentTarget.checked ? "auto" : "full-control",
          })
        }
      />
      <Switch
        label={m.skip_basic_resource_only_windows()}
        checked={preferences.skipResourceOnly}
        disabled={disabled || preferences.mode === "full-control"}
        onChange={(event) =>
          onChange({ type: "setPriority", skipResourceOnly: event.currentTarget.checked })
        }
      />
      <details className="riftbound-priority-help">
        <summary>{m.how_priority_works()}</summary>
        <Text size="sm">
          {m.auto_passes_empty_response_windows_possible_responses_and_required_choices()}
        </Text>
        <Text size="sm">
          {m.skipping_basic_resource_only_windows_never_spends_your_runes_turn()}
        </Text>
      </details>
      <aside className="riftbound-priority-tips" aria-label={m.priority_tips()}>
        <h4>
          <IconBulb size={17} aria-hidden="true" /> {m.priority_tips()}
        </h4>
        <ul>
          <li>
            <IconHandStop size={18} aria-hidden="true" />
            <Text size="sm" c="dimmed">
              <strong>{m.need_a_moment()}</strong>{" "}
              {m.tap_the_hand_token_to_hold_your_next_window_even()}
            </Text>
          </li>
          <li>
            <IconCards size={18} aria-hidden="true" />
            <Text size="sm" c="dimmed">
              <strong>{m.planning_a_follow_up()}</strong> {m.choose()}{" "}
              <strong>{m.play_and_hold()}</strong>{" "}
              {m.in_a_card_s_inspection_to_keep_the_next_priority()}
            </Text>
          </li>
        </ul>
      </aside>
    </section>
  );
}

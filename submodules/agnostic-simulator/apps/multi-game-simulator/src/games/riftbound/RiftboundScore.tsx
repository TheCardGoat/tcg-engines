import { m } from "../../i18n/messages";
import { legendColors, scoreProgress } from "./domain-colors";
import "./riftbound-score.css";
import { useState, type CSSProperties } from "react";
import { Button, Tooltip } from "@mantine/core";

export function RiftboundScore({
  compact = false,
  score,
  domains = [],
  ownsTurn = false,
  target = 8,
  local,
  disabled,
  onChange,
}: {
  score: number;
  domains?: readonly string[];
  compact?: boolean;
  ownsTurn?: boolean;
  target?: number;
  local: boolean;
  disabled: boolean;
  onChange: (score: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const editable = local && !disabled;
  const label = local ? m.your_score({ score, target }) : m.opponent_score({ score, target });
  const colors = legendColors(domains);
  const face = (
    <>
      <span className="riftbound-score-fill" aria-hidden="true" />
      <span key={score} className="riftbound-score-value" aria-hidden="true">
        {score}
        {!compact && <> / {target}</>}
      </span>
    </>
  );
  return (
    <div
      className="riftbound-score-bar"
      data-turn={ownsTurn || undefined}
      style={
        {
          "--score-progress": `${scoreProgress(score, target) * 100}%`,
          "--turn-color": colors.turn,
        } as CSSProperties
      }
      data-open={(editable && open) || undefined}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setOpen(false);
          if (event.target instanceof HTMLElement) event.target.blur();
        }
      }}
    >
      {editable ? (
        <button
          className="riftbound-score-face"
          aria-label={m.label_adjust_score({ label })}
          onClick={() => setOpen(!open)}
        >
          {face}
        </button>
      ) : (
        <div className="riftbound-score-face" role="img" aria-label={label}>
          {face}
        </div>
      )}
      {ownsTurn && (
        <Tooltip
          label={local ? m.your_turn() : m.opponent_s_turn()}
          events={{ hover: true, focus: true, touch: true }}
        >
          <span
            className="riftbound-score-turn"
            tabIndex={0}
            role="img"
            aria-label={local ? m.your_turn() : m.opponent_s_turn()}
          />
        </Tooltip>
      )}
      <span className="riftbound-score-announcement" role="status">
        {label}
      </span>
      {editable && (
        <div className="riftbound-score-controls" role="group" aria-label={m.adjust_your_score()}>
          <Button
            size="compact-sm"
            variant="subtle"
            aria-label={m.decrease_your_points()}
            disabled={score <= 0}
            onClick={() => onChange(score - 1)}
          >
            −
          </Button>
          <Button
            size="compact-sm"
            variant="subtle"
            aria-label={m.increase_your_points()}
            disabled={score >= 99}
            onClick={() => onChange(score + 1)}
          >
            +
          </Button>
        </div>
      )}
    </div>
  );
}

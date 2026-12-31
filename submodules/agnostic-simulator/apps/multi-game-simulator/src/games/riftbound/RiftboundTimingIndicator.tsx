import { Popover } from "@mantine/core";
import { IconArrowRight, IconCheck, IconHourglass, IconLink, IconSun } from "@tabler/icons-react";
import type { PlayerId } from "@tcg/riftbound-engine";
import { PhoneWidth } from "./RiftboundDecisionTray";
import { Swords, Crosshair, ChevronsRight } from "lucide-react";
import { useContext, useId } from "react";
import { m } from "../../i18n/messages";
import { RIFTBOUND_CORE_RULES, type MoveShowdownTiming } from "./move-showdown-timing";
import { RiftboundPassTimerFill } from "./RiftboundPassTimer";
import { RiftboundPrimaryButton, RiftboundWaitingPass } from "./RiftboundPrimaryButton";
import type { RiftboundPassTimerControl } from "./use-auto-pass-timer";
import "./riftbound-timing.css";

function PriorityArt({ name }: { name: "pass-plate" | "neutral-plate" | "phase-marks" }) {
  return (
    <img
      className={name === "phase-marks" ? "riftbound-phase-marks-art" : "riftbound-pass-plate-art"}
      src={`https://cdn.tcg.online/public/riftbound/simulator/priority/v1/${name}.webp`}
      alt=""
      draggable={false}
    />
  );
}

function engraving(mark: "swords" | "impact" | "flag") {
  return (
    <span className="riftbound-phase-engraving" data-mark={mark}>
      <PriorityArt name="phase-marks" />
    </span>
  );
}

function phaseMarks(timing: MoveShowdownTiming) {
  switch (timing.phase) {
    case "move":
      return [{ label: m.move(), glyph: <IconArrowRight aria-hidden="true" />, current: true }];
    case "opening":
    case "main":
      return [
        {
          label: timing.step,
          glyph:
            timing.window === "reaction" ? (
              <IconLink aria-hidden="true" />
            ) : (
              <IconHourglass aria-hidden="true" />
            ),
          current: true,
        },
      ];
    case "complete":
      return [
        { label: m.showdown_complete(), glyph: <IconCheck aria-hidden="true" />, current: true },
      ];
    default:
      return [
        { label: m.showdown(), glyph: engraving("swords"), current: timing.phase === "showdown" },
        ...(timing.combat
          ? [
              {
                label: m.damage_label(),
                glyph: engraving("impact"),
                current: timing.phase === "damage",
              },
            ]
          : []),
        {
          label: timing.combat ? m.resolution() : m.control(),
          glyph: engraving("flag"),
          current: timing.phase === "resolution",
        },
      ];
  }
}

/** The timing help and the game action are separate targets in the same fixed-size fitting. */
export function RiftboundTimingIndicator({
  timing,
  viewerId,
  label,
  fallbackStatus,
  advance,
  waitingReason,
  timer,
}: {
  timing?: MoveShowdownTiming;
  viewerId: PlayerId;
  label: string;
  fallbackStatus: string;
  advance?: { disabled: boolean; run: () => void };
  waitingReason?: string;
  timer?: RiftboundPassTimerControl;
}) {
  const statusId = useId();
  const local = viewerId === timing?.actor;
  let status = timing?.label ?? fallbackStatus;
  if (timing?.window === "reaction")
    status = local ? m.reaction_local_priority() : m.reaction_opponent_priority();
  if (timing?.window === "focus") status = local ? m.open_local_focus() : m.open_opponent_focus();
  if (timing?.window === "choice") status = local ? m.your_choice() : m.opponent_is_choosing();

  const passWindow = timing?.window === "reaction" || timing?.window === "focus";
  const action = advance ? label : passWindow ? m.timing_wait() : m.pass();
  const inShowdown =
    timing?.phase === "showdown" || timing?.phase === "damage" || timing?.phase === "resolution";
  const socketClass = inShowdown
    ? "riftbound-timing-medallion"
    : "riftbound-timing-medallion riftbound-neutral-socket";
  const phone = !!useContext(PhoneWidth);
  const choice = timing?.window === "choice" && local;
  const Glyph = !advance
    ? choice
      ? Crosshair
      : IconHourglass
    : timing?.window === "focus"
      ? Swords
      : timing?.window === "reaction"
        ? IconLink
        : IconArrowRight;
  const compact = passWindow ? (timing?.shortPassLabel ? m.rb_resolve() : m.pass()) : action;
  const face = (
    <>
      <PriorityArt name={inShowdown ? "pass-plate" : "neutral-plate"} />
      {timer && advance && <RiftboundPassTimerFill timer={timer} />}
      <span className="riftbound-pass-face" data-window={timing?.window ?? "turn"}>
        <small id={statusId} role="status">
          {status}
        </small>
        {phone ? (
          <span className="riftbound-primary-label" aria-hidden="true">
            <Glyph size={17} />
            {advance && passWindow && (
              <ChevronsRight className="riftbound-advance-mark" aria-hidden size={26} />
            )}
            {advance && compact}
          </span>
        ) : (
          <span className="riftbound-primary-label">{action}</span>
        )}
      </span>
    </>
  );
  const marks = timing ? phaseMarks(timing) : [];
  return (
    <>
      {advance ? (
        <RiftboundPrimaryButton
          className="riftbound-showdown-primary riftbound-timing-action"
          aria-label={action}
          aria-describedby={statusId}
          title={action}
          disabled={advance.disabled}
          onClick={advance.run}
          data-timed={timer ? "true" : undefined}
        >
          {face}
        </RiftboundPrimaryButton>
      ) : (
        <RiftboundWaitingPass
          reason={waitingReason ?? fallbackStatus}
          className="riftbound-showdown-primary riftbound-timing-action"
          label={action}
          describedBy={statusId}
        >
          {face}
        </RiftboundWaitingPass>
      )}
      {timing ? (
        <Popover position="top-end" withinPortal width={270} withArrow>
          <Popover.Target>
            <button
              type="button"
              className={socketClass}
              aria-label={m.timing_status_timing_help({ status: timing.step })}
            >
              {phone && timing.window === "reaction" && (
                <span className="riftbound-chain-priority" aria-hidden>
                  {status}
                </span>
              )}
              {marks.map(({ label: step, glyph, current }) => (
                <span key={step} data-step={step} aria-current={current ? "step" : undefined}>
                  {glyph}
                </span>
              ))}
            </button>
          </Popover.Target>
          <Popover.Dropdown className="riftbound-timing-tooltip">
            <ol aria-label={m.move_and_showdown_sequence()}>
              {marks.map(({ label: step, current }) => (
                <li key={step} aria-current={current ? "step" : undefined}>
                  {step}
                </li>
              ))}
            </ol>
            <strong>{timing.step}</strong>
            <p>{timing.detail}</p>
            <p>{timing.allowed}</p>
            <p>
              {timing.next} {timing.afterChain}
            </p>
            <a
              href={`${RIFTBOUND_CORE_RULES}#page=${timing.page}`}
              target="_blank"
              rel="noreferrer"
            >
              {m.core_rules()} {timing.rule}
            </a>
          </Popover.Dropdown>
        </Popover>
      ) : (
        <span className={socketClass} aria-hidden="true">
          {advance ? <IconSun aria-hidden="true" /> : <IconHourglass aria-hidden="true" />}
        </span>
      )}
    </>
  );
}

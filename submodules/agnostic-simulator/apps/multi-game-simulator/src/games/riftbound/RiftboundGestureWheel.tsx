import { Portal } from "@mantine/core";
import {
  MANUAL_DICE,
  MANUAL_EMOTES,
  MANUAL_LABEL_WHEEL,
  type ManualInteractions,
} from "./manual-interactions";
import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";

/** Held-key choices live around the pointer; applying one still targets the actual card. */
export function RiftboundGestureWheel({
  ui,
  state,
}: {
  ui: ManualInteractions;
  state: RiftboundClientMatchStateV1;
}) {
  if (typeof window === "undefined") return null;
  const mode = ui.mode;
  const labels =
    mode === "c"
      ? ["White", "Red"]
      : mode === "l"
        ? [...MANUAL_LABEL_WHEEL]
        : mode === "e"
          ? [...MANUAL_EMOTES]
          : mode === "dice"
            ? MANUAL_DICE.map((n) => "d" + n)
            : [];
  const selected =
    mode === "c"
      ? ui.counterKind === "white"
        ? 0
        : 1
      : mode === "l"
        ? ui.labelIndex
        : mode === "e"
          ? MANUAL_EMOTES.findIndex((x) => x === ui.emote)
          : -1;
  const x = Math.max(132, Math.min(window.innerWidth - 132, ui.wheelAnchor.x));
  const y = Math.max(132, Math.min(window.innerHeight - 132, ui.wheelAnchor.y));
  const pending = ui.labelReplacement;
  const large = labels.length > 6,
    size = large ? 320 : 248,
    radius = large ? 128 : 98;
  const left = Math.max(size / 2, Math.min(window.innerWidth - size / 2, x));
  const top = Math.max(size / 2, Math.min(window.innerHeight - size / 2, y));
  return (
    <Portal>
      {!!labels.length && (
        <div
          className="riftbound-gesture-wheel"
          role="menu"
          aria-label={
            mode === "dice"
              ? "Dice wheel"
              : mode === "l"
                ? "Label wheel"
                : mode === "c"
                  ? "Counter wheel"
                  : "Emote wheel"
          }
          style={{ left, top, width: size, height: size, margin: -size / 2 }}
        >
          <span className="riftbound-wheel-center" style={{ inset: size / 2 - 35 }}>
            {mode === "dice" ? "Shift + R" : mode?.toUpperCase()}
            <small>{mode === "dice" ? "Choose die" : "Choose · click card"}</small>
          </span>
          {labels.map((label, index) => {
            const angle = (index / labels.length) * Math.PI * 2 - Math.PI / 2;
            return (
              <button
                type="button"
                role="menuitemradio"
                aria-checked={selected === index}
                key={label}
                style={{
                  left: size / 2 + Math.cos(angle) * radius,
                  top: size / 2 + Math.sin(angle) * radius,
                }}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  ui.chooseWheel(index);
                }}
              >
                <kbd>{["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="][index]}</kbd>
                {label}
              </button>
            );
          })}
        </div>
      )}
      {pending && (
        <div
          className="riftbound-label-replacement"
          role="dialog"
          aria-label="Replace one of three labels"
          style={{ left: x, top: y }}
        >
          <strong>Replace a label with {pending.label.text}</strong>
          {state.cards[pending.cardId]?.labels?.map((label, index) => (
            <button type="button" key={index} onClick={() => ui.replaceLabel(index)}>
              Replace {label.text}
            </button>
          ))}
          <small>Esc cancels</small>
        </div>
      )}
    </Portal>
  );
}

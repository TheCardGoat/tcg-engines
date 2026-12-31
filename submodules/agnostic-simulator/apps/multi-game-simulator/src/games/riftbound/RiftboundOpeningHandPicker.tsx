import { useState } from "react";
import type { SimulatorEntity } from "@tcg/simulator-contract";
import { m } from "../../i18n/messages";
import { RiftboundEntityVisual } from "./RiftboundCardFace";
import { RiftboundPrimaryButton } from "./RiftboundPrimaryButton";
import { CardGrid, SimulatorEntityVisualProvider } from "@tcg/simulator-ui";

export function RiftboundOpeningHandPicker({
  cards,
  columns,
  compact = false,
  disabled = false,
  selection,
  onConfirm,
}: {
  cards: SimulatorEntity[];
  columns: number;
  compact?: boolean;
  disabled?: boolean;
  selection?: { ids: string[]; change: (ids: string[]) => void };
  onConfirm: (ids: string[]) => void;
}) {
  const [localSelection, setLocalSelection] = useState<string[]>([]);
  const selected = selection?.ids ?? localSelection;
  const setSelected = selection?.change ?? setLocalSelection;
  return (
    <>
      <SimulatorEntityVisualProvider renderer={RiftboundEntityVisual}>
        <CardGrid
          entities={cards}
          columns={columns}
          compact={compact}
          animated={false}
          density={compact ? "compact" : "large"}
          showTitles={compact}
          ariaLabel={m.choose_opening_cards_to_replace()}
          interactionStateFor={(card) =>
            selected.includes(card.id) ? { kind: "selected", actionCount: 1 } : { kind: "idle" }
          }
          disabledEntityIds={
            new Set(
              cards
                .filter(
                  (card) => disabled || (selected.length === 2 && !selected.includes(card.id)),
                )
                .map((card) => card.id),
            )
          }
          onSelect={({ id }) =>
            setSelected(
              selected.includes(id)
                ? selected.filter((card) => card !== id)
                : selected.length < 2
                  ? [...selected, id]
                  : selected,
            )
          }
        />
      </SimulatorEntityVisualProvider>
      <footer
        className={
          compact
            ? "riftbound-opening-hand-footer"
            : "riftbound-opening-hand-footer riftbound-decision-corner"
        }
      >
        <span aria-live="polite">{selected.length} / 2</span>
        <RiftboundPrimaryButton disabled={disabled} onClick={() => onConfirm(selected)}>
          {selected.length
            ? m.replace_length_value2({
                length: selected.length,
                value2: selected.length === 1 ? m.card_singular() : m.card_plural(),
              })
            : m.keep_opening_hand()}
        </RiftboundPrimaryButton>
      </footer>
    </>
  );
}

import { useState } from "react";
import type { CardView, Move } from "@tcg/hubworld-aidalon-engine";
import type { CardInteractionMode, SimulatorCardAction } from "@tcg/simulator-contract";
import { CardContextMenu } from "@tcg/simulator-ui";
import { cardEntity } from "./Cards";
import { isPlacement, type Placement } from "./card-actions";

export interface ContextCard {
  card: CardView;
  element: HTMLElement;
}

interface Props {
  source: ContextCard;
  moves: Move[];
  onClose: () => void;
  onMove: (id: string) => void;
  onPlace: (kind: Placement) => void;
  onInspect: () => void;
}
export function CardMenu({ source, moves, onClose, onMove, onPlace, onInspect }: Props) {
  const [mode, setMode] = useState<CardInteractionMode>("quick");
  const actions: SimulatorCardAction[] = [];
  // One placement action opens the board with all legal slots for that kind.
  const placements = new Set<Placement>();
  for (const move of moves) {
    const kind = move.kind;
    const placement = isPlacement(kind);
    if (placement) {
      if (placements.has(kind)) continue;
      placements.add(kind);
    }
    actions.push({
      id: placement ? kind : move.id,
      sourceEntityId: source.card.id,
      label: placement ? `${kind[0].toUpperCase()}${kind.slice(1)} card` : move.label,
      activation: placement ? "begin-selection" : "execute",
      availability: { kind: "enabled" },
      order: actions.length,
    });
  }
  actions.push({
    id: "ui:inspect",
    sourceEntityId: source.card.id,
    label: "Inspect card",
    activation: "execute",
    availability: { kind: "enabled" },
    order: actions.length,
  });
  return (
    <CardContextMenu
      open
      anchorElement={source.element}
      entity={cardEntity(source.card)}
      actions={actions}
      mode={mode}
      onModeChange={setMode}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onAction={({ id, activation }) => {
        if (id === "ui:inspect") onInspect();
        else if (activation === "begin-selection" && isPlacement(id)) onPlace(id);
        else onMove(id);
      }}
      onPreviewEntity={(_, intent) => {
        if (intent === "pinned") onInspect();
      }}
    />
  );
}

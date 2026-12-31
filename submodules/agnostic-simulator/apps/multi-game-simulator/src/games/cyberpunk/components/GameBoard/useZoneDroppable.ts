import { useDroppable } from "@dnd-kit/core";
import { useEngineOptional } from "../../engine/engineContext";
import { interactionViewActionHasCandidate } from "../../engine/interactionViewHelpers";
import { encodeTargetId, useDragDrop } from "./DragDropContext";

/**
 * Convenience hook for zones (Field, Trash, Legends, etc.) so they don't each
 * have to encode their drop-target id by hand.
 */
export function useZoneDroppable(zone: string | null | undefined) {
  const { activeSource } = useDragDrop();
  const dropReady =
    activeSource?.zone === "p-hand" && zone === "p-field"
      ? "play"
      : activeSource?.zone === "p-legendArea" && zone === "p-field"
        ? "goSolo"
        : activeSource?.zone === "p-field" && zone === "opp-field"
          ? "attack"
          : undefined;
  const drop = useDroppable({
    id: encodeTargetId({ type: "zone", zone: zone ?? "__disabled-zone__" }),
    disabled: !zone,
  });
  return { ...drop, dropReady };
}

/** Use the engine's current sell candidates for both the cue and the drop zone. */
export function useSellDroppable(opponent = false) {
  const { activeSource } = useDragDrop();
  const engine = useEngineOptional();
  const draggingHand = activeSource?.zone === "p-hand";
  const enabled = Boolean(
    !opponent &&
    engine &&
    draggingHand &&
    activeSource.cardId &&
    interactionViewActionHasCandidate(
      engine.interactionViews[engine.humanSide],
      "sellCard",
      "cardId",
      activeSource.cardId,
    ),
  );
  const drop = useZoneDroppable(opponent ? "opp-eddies" : enabled ? "p-eddies" : null);
  return { drop, draggingHand, enabled };
}

import { useEffect, useMemo, useState } from "react";
import type { GameState, PlayerId } from "@tcg/riftbound-engine";
import { createDecisionClient } from "../../simulator/bot/decision-worker";
import { createModuleWorker } from "../../simulator/bot/module-worker";
import {
  cardAvailability,
  type CardAvailability,
  type RiftboundActionState,
} from "./card-availability";
import workerUrl from "./card-availability.worker.ts?worker&url";

/** A reply belongs to one native position. Never retain cues from the previous turn. */
export function useCardAvailability(
  state: GameState,
  disabled: boolean,
  viewerId: PlayerId = "p1",
) {
  const enabled =
    !disabled &&
    !state.winner &&
    state.phase === "main" &&
    !state.prompt &&
    state.priority === viewerId;
  const [reply, setReply] = useState<{ state: GameState; result: CardAvailability }>();
  useEffect(() => {
    if (!enabled) return;
    const client = createDecisionClient<GameState, CardAvailability, null>({
      createWorker: () => createModuleWorker(workerUrl),
      context: () => null,
      fallback: (state) => cardAvailability(state, undefined, state.priority),
    });
    let current = true;
    void client
      .request(state)
      .then((result) => {
        if (current && result) setReply({ state, result });
      })
      .catch(() => {
        /* A failed probe leaves neutral cards, never stale positive cues. */
      });
    return () => {
      current = false;
      client.dispose();
    };
  }, [state, enabled]);
  const result = reply?.state === state ? reply.result : undefined;
  const available = useMemo(() => new Set(result?.available), [result]);
  const uncertain = useMemo(() => new Set(result?.uncertain), [result]);
  return (id: string): RiftboundActionState | undefined => {
    const card = state.cards[id];
    const field = state.battlefields.some((field) => field.id === id);
    if (
      !field &&
      (!card ||
        card.controller !== viewerId ||
        ["deck", "runeDeck"].includes(card.zone) ||
        (card.zone === "hand" && card.owner !== viewerId))
    )
      return;
    if (state.phase === "mulligan") return;
    if (!enabled) return "unavailable";
    if (!result || uncertain.has(id)) return "pending";
    return available.has(id) ? "available" : "unavailable";
  };
}

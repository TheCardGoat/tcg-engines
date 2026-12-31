import { m } from "$lib/i18n/messages.js";
import type { LorcanaPlayerSide } from "@/features/simulator/model/contracts.js";

/** Persisted forfeit reasons describe the winner's opponent, not the current viewer's. */
export function outcomeReasonForViewer(
  reason: string | null | undefined,
  winnerSide: LorcanaPlayerSide | null,
  viewerSide: LorcanaPlayerSide | null,
): string | null {
  const disconnected = reason === "Opponent disconnected" || reason === "disconnect";
  if (!disconnected && reason !== "Opponent timed out" && reason !== "timeout") {
    return reason ?? null;
  }

  if (!winnerSide) {
    return disconnected
      ? m["sim.postGame.reason.disconnect.unknown"]({})
      : m["sim.postGame.reason.timeout.unknown"]({});
  }
  if (!viewerSide) {
    const player =
      winnerSide === "playerTwo"
        ? m["sim.player.side.playerOne"]({})
        : m["sim.player.side.playerTwo"]({});
    return disconnected
      ? m["sim.postGame.reason.disconnect.player"]({ player })
      : m["sim.postGame.reason.timeout.player"]({ player });
  }
  if (viewerSide === winnerSide) {
    return disconnected
      ? m["sim.postGame.reason.disconnect.opponent"]({})
      : m["sim.postGame.reason.timeout.opponent"]({});
  }
  return disconnected
    ? m["sim.postGame.reason.disconnect.self"]({})
    : m["sim.postGame.reason.timeout.self"]({});
}

import {
  coerceRiftboundClientMatchStateV1,
  type RiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function readBattlefieldSeries(
  value: unknown,
): NonNullable<RiftboundClientMatchStateV1["battlefieldSeries"]> {
  if (value === undefined) return { usedNamesByPlayer: {}, selectedNamesByPlayer: {} };
  if (
    !isRecord(value) ||
    !isRecord(value.usedNamesByPlayer) ||
    !isRecord(value.selectedNamesByPlayer)
  )
    throw new Error("Invalid Riftbound battlefield series context");
  const usedNamesByPlayer: Record<string, string[]> = {};
  const selectedNamesByPlayer: Record<string, string> = {};
  for (const [player, names] of Object.entries(value.usedNamesByPlayer)) {
    if (!Array.isArray(names) || !names.every((name): name is string => typeof name === "string"))
      throw new Error("Invalid used battlefields");
    usedNamesByPlayer[player] = [...names];
  }
  for (const [player, name] of Object.entries(value.selectedNamesByPlayer)) {
    if (typeof name !== "string") throw new Error("Invalid selected battlefield");
    selectedNamesByPlayer[player] = name;
  }
  return { usedNamesByPlayer, selectedNamesByPlayer };
}
export function nextRiftboundGameContext(input: { state: unknown; winnerId?: string }): unknown {
  const state = coerceRiftboundClientMatchStateV1(input.state);
  if (!state) throw new Error("Completed Riftbound state is unavailable.");
  const series = readBattlefieldSeries(state.battlefieldSeries);
  if (!state.battlefieldSeries) {
    // Old snapshots showed all registered fields until the opening helper ran.
    // Only a unique visible field is evidence of a committed selection.
    for (const player of state.players) {
      const visible = Object.values(state.cards).filter(
        (card) =>
          card.ownerId === player &&
          card.face === "up" &&
          state.cardDefinitions[card.cardId]?.cardType.toLowerCase().includes("battlefield"),
      );
      if (visible.length === 1)
        series.selectedNamesByPlayer[player] = state.cardDefinitions[visible[0]!.cardId]!.name;
    }
  }
  if (input.winnerId) {
    for (const [player, name] of Object.entries(series.selectedNamesByPlayer))
      series.usedNamesByPlayer[player] = [
        ...new Set([...(series.usedNamesByPlayer[player] ?? []), name]),
      ];
    series.selectedNamesByPlayer = {};
  }
  return series;
}

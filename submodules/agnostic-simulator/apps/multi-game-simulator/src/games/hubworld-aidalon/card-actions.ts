import type { CardView, Move, Seat } from "@tcg/hubworld-aidalon-engine";

export type Placement = "stage" | "rush" | "shift";
export const isPlacement = (kind: string): kind is Placement =>
  kind === "stage" || kind === "rush" || kind === "shift";

export function cardPlacements(moves: Move[], id: string | number | undefined, kind?: Placement) {
  return moves.filter(
    (move): move is Move & { kind: Placement; slot: number } =>
      move.cardId === id &&
      isPlacement(move.kind) &&
      move.slot !== undefined &&
      (!kind || move.kind === kind),
  );
}

export function slotTarget(seat: Seat, slot: number) {
  return `grid:${seat}:${slot}`;
}

export const paths = ["archives", "council", "network"] as const;
export const rows = ["Front", "Middle", "Back"];
export const slotName = (slot: number) => `${rows[Math.floor(slot / 3)]} ${paths[slot % 3]}`;

const verbs: Record<Placement, string> = { stage: "Stage", rush: "Rush", shift: "Shift" };

export function placementPreview(kind: Placement, slot: number, occupant: CardView | null) {
  const action = `${verbs[kind]} to ${slotName(slot)}`;
  if (!occupant) return action;
  const name = occupant.definition?.name ?? "card";
  return `${action} · ${kind === "shift" ? "Swap with" : "Replace"} ${name}`;
}

export function cardActionLabel(card: CardView, moves: Move[]) {
  const labels = new Set<string>();
  for (const move of moves) {
    if (move.cardId !== card.id) continue;
    if (move.kind === "forge" || move.kind === "rush") {
      const cost = (move.kind === "forge" ? card.definition?.cost : card.definition?.rush) ?? 0;
      labels.add(
        `${move.kind === "forge" ? "Forge" : "Rush"} · ${cost} ${cost === 1 ? "shard" : "shards"}`,
      );
    } else if (isPlacement(move.kind)) labels.add(verbs[move.kind]);
    else if (move.kind === "ability" && card.definition?.cache && move.label.includes("Cache"))
      labels.add(`Cache ${card.definition.cache}`);
    else if (move.kind === "ability")
      labels.add(
        card.definition?.type === "moment"
          ? `Play · ${card.definition.cost ?? 0} ◆`
          : "Use ability",
      );
    else if (move.kind === "effect") labels.add("Choose");
    else if (move.kind === "collect") labels.add("Collect");
    else if (move.kind === "archive") labels.add("Archive");
    else labels.add(move.label);
  }
  return [...labels].join(" / ");
}

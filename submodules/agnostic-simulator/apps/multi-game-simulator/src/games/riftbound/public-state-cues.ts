import type { RiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import type { SimulatorAudioCueId } from "@tcg/protocol";

interface PublicPools {
  points: number;
  energy: number;
  spellEnergy: number;
  unitEnergy?: number;
  showdownEnergy?: number;
  power: Readonly<Record<string, number>>;
  spellPower?: Readonly<Record<string, number>>;
  gearPower?: Readonly<Record<string, number>>;
  permanentPlayPower?: Readonly<Record<string, number>>;
}
interface PublicActionState {
  players: { p1: PublicPools; p2: PublicPools };
  turn: number;
  phase: string;
  winner?: string;
}

/** Public state deltas cover actions that do not emit a dedicated semantic event. */
export function publicStateCues(
  before: PublicActionState,
  after: PublicActionState,
  viewer: "p1" | "p2",
): SimulatorAudioCueId[] {
  const cues = new Set<SimulatorAudioCueId>();
  for (const player of ["p1", "p2"] as const) {
    const old = before.players[player],
      next = after.players[player];
    if (old.points !== next.points) cues.add("counter.land");
    const compare = (previous: number, current: number) => {
      if (current > previous) cues.add("resource.gain");
      if (current < previous) cues.add("resource.spend");
    };
    for (const key of ["energy", "spellEnergy", "unitEnergy", "showdownEnergy"] as const)
      compare(old[key] ?? 0, next[key] ?? 0);
    for (const key of ["power", "spellPower", "gearPower", "permanentPlayPower"] as const)
      for (const domain of new Set([
        ...Object.keys(old[key] ?? {}),
        ...Object.keys(next[key] ?? {}),
      ]))
        compare(old[key]?.[domain] ?? 0, next[key]?.[domain] ?? 0);
  }
  if (before.turn !== after.turn) cues.add("turn.change");
  if (!after.winner && before.phase !== after.phase) cues.add("phase.change");
  if (after.winner && !before.winner) cues.add(after.winner === viewer ? "game.win" : "game.loss");
  return [...cues];
}

/** Spells enter the public chain without the permanent's "played" event. */
export function enteringSpell(
  before: RiftboundClientMatchStateV1,
  after: RiftboundClientMatchStateV1,
) {
  return Object.values(after.cards).find(
    (card) =>
      card.face === "up" &&
      card.zone === "chain" &&
      (before.cards[card.id]?.zone !== "chain" || before.cards[card.id]?.face !== "up"),
  );
}

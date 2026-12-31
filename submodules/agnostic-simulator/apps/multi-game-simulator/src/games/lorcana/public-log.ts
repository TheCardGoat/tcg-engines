import { record } from "./hosted-table";
import { findLorcanaLogTemplate } from "@tcg/lorcana-engine/i18n";
import type { SimulatorEventLogEntry } from "@tcg/simulator-contract";
import type { LorcanaTableView } from "./board-projection";

interface PublicLogEntry {
  moveType: string;
  playerId: string;
  timestamp: number;
  public: readonly { key: string; values: object }[];
}

export function readPublicLogs(values: readonly unknown[]): PublicLogEntry[] {
  return values.flatMap((entry) => {
    if (
      !record(entry) ||
      typeof entry.moveType !== "string" ||
      typeof entry.playerId !== "string" ||
      typeof entry.timestamp !== "number" ||
      !Number.isFinite(new Date(entry.timestamp).getTime()) ||
      !Array.isArray(entry.public)
    )
      return [];
    return [
      {
        moveType: entry.moveType,
        playerId: entry.playerId,
        timestamp: entry.timestamp,
        public: entry.public.flatMap((line) =>
          record(line) && typeof line.key === "string" && record(line.values)
            ? [{ key: line.key, values: line.values }]
            : [],
        ),
      },
    ];
  });
}

// The gateway can send the same committed version in an acknowledgement,
// a broadcast and reconnect history. Keep ordered entries within each version.
export function mergeHostedLogs(
  current: ReadonlyMap<number, readonly PublicLogEntry[]>,
  records: readonly unknown[],
) {
  const versions = new Map<number, PublicLogEntry[]>();
  for (const packet of records) {
    if (!record(packet)) continue;
    const version = packet.stateVersion ?? -1;
    if (typeof version !== "number") continue;
    const rows = readPublicLogs([packet.log ?? packet.data]);
    if (rows.length === 0) continue;
    const group = versions.get(version) ?? [];
    group.push(...rows);
    versions.set(version, group);
  }
  if (!versions.size) return current;
  const merged = new Map(current);
  for (const [version, entries] of versions) {
    // A bounded reconnect history can start part-way through a version.
    if (entries.length >= (merged.get(version)?.length ?? 0)) merged.set(version, entries);
  }
  return new Map([...merged].sort(([left], [right]) => left - right));
}

/** Project only public messages. Resolve names against the same filtered table the viewer sees. */
export function lorcanaPublicLog(
  history: readonly PublicLogEntry[],
  board: LorcanaTableView,
): SimulatorEventLogEntry[] {
  const names = new Map(board.entities.map((card) => [card.id, card.title]));
  for (const seat of board.table.seats) names.set(seat.id, seat.label);
  let turn = Math.max(
    0,
    (board.table.status.turn ?? 0) - history.filter((log) => log.moveType === "turnStart").length,
  );
  return history.flatMap((log, index) => {
    if (log.moveType === "turnStart") turn++;
    const player = board.table.seats.find((seat) => seat.id === log.playerId);
    return log.public.map((line, part) => {
      const values = new Map(Object.entries(line.values));
      const message = (findLorcanaLogTemplate(line.key) ?? line.key).replace(
        /\{(\w+)\}/g,
        (_, key: string) => {
          if (line.key === "lorcana.move.playCard.shift") {
            if (key === "cardId" && values.get("cardName")) return values.get("cardName");
            if (key === "shiftTargetId" && values.get("shiftTargetName"))
              return values.get("shiftTargetName");
          }
          const value = values.get(key);
          return (Array.isArray(value) ? value : [value])
            .map((item) =>
              typeof item === "string"
                ? (names.get(item) ?? (/Ids?$/.test(key) ? "a card" : item))
                : String(item ?? ""),
            )
            .join(", ");
        },
      );
      return {
        id: index + "-" + part,
        turn,
        phase: "",
        timestamp: new Date(log.timestamp).toISOString(),
        message: player ? player.label + " · " + message : message,
        sourceKey: line.key,
        tags: [log.moveType === "challenge" ? "combat" : "move"],
      };
    });
  });
}

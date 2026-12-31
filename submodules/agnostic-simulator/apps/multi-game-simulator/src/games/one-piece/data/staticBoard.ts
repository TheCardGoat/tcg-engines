import type {
  BoardToken,
  SimulatorEntity,
  SimulatorEventLogEntry,
  SimulatorTable,
} from "@tcg/simulator-contract";

export type OnePieceSeatId = "opponent" | "player";

export interface OnePieceStaticBoard {
  table: SimulatorTable;
  entities: SimulatorEntity[];
  eventLog: SimulatorEventLogEntry[];
  donTokens: Record<OnePieceSeatId, BoardToken[]>;
  fixture: {
    id: string;
    label: string;
    description: string;
  };
}

/** The engine can disclose a card in Life or the deck while its zone still
 * displays only backs. Such choices need the prompt's card picker. */
export function visibleBoardCardIds(
  table: SimulatorTable,
  entities: ReadonlyMap<string, SimulatorEntity>,
): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const zone of table.zones) {
    if (zone.visibility === "secret" || zone.role === "resource" || zone.count === 0) continue;
    const displayed = zone.layoutHint === "stack" ? zone.entityIds.slice(0, 1) : zone.entityIds;
    for (const id of displayed) {
      if (entities.get(id)?.face === "public") ids.add(id);
    }
  }
  return ids;
}

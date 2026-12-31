import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { createGame } from "../src/setup.ts";
import { applyAction } from "../src/reducer.ts";
import { replayGame } from "../src/replay.ts";
import { definition, board, units, might } from "../src/queries.ts";
import type { GameConfig, GameState } from "../src/types.ts";
import type { RecordedAction } from "../src/replay.ts";

const input = process.env.BOT_REPLAY;
const player = process.env.BOT_SEAT;
if (!input || (player !== "p1" && player !== "p2"))
  throw new Error("Set BOT_REPLAY to a compressed tournament replay and BOT_SEAT to p1 or p2");
const output = resolve(process.env.BOT_AUDIT_REPORT ?? input + ".audit.json");
if (output === resolve(input)) throw new Error("The audit must not overwrite its replay");
const trace: { config: GameConfig; actions: RecordedAction[]; state: GameState } = JSON.parse(
  gunzipSync(readFileSync(input)).toString(),
);
// Never interpret an old recording as evidence for a different rules/catalog
// version. Historical v2 traces require their original engine revision.
if (JSON.stringify(replayGame(trace.config, trace.actions)) !== JSON.stringify(trace.state))
  throw new Error("Replay state differs: use the engine/catalog revision that recorded this game");
let state = createGame(trace.config);
const rows = [];
for (const [index, entry] of trace.actions.entries()) {
  const p = state.players[entry.player];
  const label = (id: string) => (state.cards[id] ? definition(state.cards[id]).name : id);
  if (entry.player === player)
    rows.push({
      index,
      turn: state.turn,
      action: entry.action,
      label: JSON.stringify(entry.action, (key, value) =>
        ["card", "cards", "targets"].includes(key)
          ? Array.isArray(value)
            ? value.flat().map(label)
            : label(value)
          : value,
      ),
      points: [state.players.p1.points, state.players.p2.points],
      energy: p.energy,
      power: p.power,
      runes: board(state, entry.player).filter((card) => definition(card).kind === "rune").length,
      hand: p.hand.map(label),
      army: units(state).map((card) => ({
        id: card.id,
        name: label(card.id),
        owner: card.controller,
        might: might(state, card),
        ready: card.ready,
        location: card.location,
      })),
    });
  const result = applyAction(state, entry.player, entry.action);
  if (!result.ok) throw new Error(`Action ${index}: ${result.error}`);
  state = result.state;
}
writeFileSync(output, JSON.stringify(rows, null, 2) + "\n");
console.log(JSON.stringify({ output, decisions: rows.length, winner: state.winner }));

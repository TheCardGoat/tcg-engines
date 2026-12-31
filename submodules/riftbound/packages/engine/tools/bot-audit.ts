import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createGame } from "../src/setup.ts";
import { applyAction } from "../src/reducer.ts";
import { definition, units, board, might } from "../src/queries.ts";
import { decideRiftboundExpert as v1 } from "./reference/bot-v1.ts";
import { decideRiftboundExpert as current } from "../src/bot.ts";
import { tournamentDecks } from "./bot-decks.ts";
import type { RecordedAction } from "../src/replay.ts";
import { replayGame } from "../src/replay.ts";
const deck = tournamentDecks["ekpilot-master-yi"];
const config = { players: [deck, deck] as const, seed: 991, firstPlayer: "p1" as const };
const expert = process.env.BOT_CURRENT ? current : v1;
let state = createGame(config);
const actions: RecordedAction[] = [];
const decisions = [];
const output = process.env.BOT_AUDIT ?? "../../reports/expert-oracle/v2/loss-v1";
while (!state.winner && actions.length < 1000) {
  const player = state.prompt?.player ?? state.priority;
  const decision =
    player === "p1" ? expert(state) : v1(state, { maxNodes: 48, depth: 1, beamWidth: 1 });
  const name = (id: string) => (state.cards[id] ? definition(state.cards[id]).name : id);
  const brief = {
    n: actions.length,
    turn: state.turn,
    player,
    action: decision.action,
    label: JSON.stringify(decision.action, (key, value) => (key === "card" ? name(value) : value)),
    score: decision.score,
    points: [state.players.p1.points, state.players.p2.points],
    hand: state.players[player].hand.map(name),
    army: ["p1", "p2"].map((id) =>
      units(state, id === "p1" ? "p1" : "p2").map((c) => ({
        id: c.id,
        name: name(c.id),
        might: might(state, c),
        ready: c.ready,
        location: c.location,
      })),
    ),
    resources: ["p1", "p2"].map((id) => {
      const p = id === "p1" ? "p1" : "p2";
      return {
        energy: state.players[p].energy,
        power: state.players[p].power,
        runes: board(state, p).filter((c) => definition(c).kind === "rune").length,
      };
    }),
  };
  decisions.push(brief);
  const result = applyAction(state, player, decision.action);
  if (!result.ok) throw new Error(result.error);
  actions.push({ player, action: decision.action });
  state = result.state;
  writeFileSync(output + ".progress.json", JSON.stringify(decisions, null, 2));
}
const traceHash = createHash("sha256").update(JSON.stringify(actions)).digest("hex");
const replayMatches = JSON.stringify(replayGame(config, actions)) === JSON.stringify(state);
writeFileSync(
  output + ".json.gz",
  gzipSync(JSON.stringify({ config, actions, decisions, state, traceHash, replayMatches })),
);
console.log({
  winner: state.winner,
  points: [state.players.p1.points, state.players.p2.points],
  actions: actions.length,
  traceHash,
  replayMatches,
});

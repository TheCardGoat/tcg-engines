/**
 * Play the three meta decks against the Rogue AI (the original Choombattler
 * Expert worker) and save every game log for pattern analysis.
 *
 * Each game: our seat is any registered automation strategy (default
 * expert-oracle); the rival seat is runtime.decide (Choombattler's own Expert
 * search). Every native action is logged per turn with the actor seat, plus
 * the final scoreboard, so the logs answer "how does it play".
 *
 * Run from tools/bot-lab:
 *   bun src/vs-rogue-ai.ts <worker.js> <catalog.json> [--games-per-seat 2] \
 *     [--rival-deck authored-yorinobu-two-units-for-one] [--out reports/choombattler-meta] \
 *     [--our-strategy expert-oracle] [--only-deck meta-4y2r-smasher-tempo] \
 *     [--trace-reasoning]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AUTOMATED_ACTION_STRATEGIES, createExpertOracleStrategy } from "@tcg/cyberpunk-engine";
import { createAuthoredBotLabDecks } from "../../../../cyberpunk/tools/ai-runner/src/legal-decks.ts";
import { loadReferenceRuntime, type NativeAction, type Seat } from "./adapters/cyberpunk-reference/runtime.ts";
import { matchCatalog, NativeEngine, playerId } from "./adapters/cyberpunk-reference/native-engine.ts";

function flag(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const hasFlag = (name: string) => process.argv.includes(`--${name}`);

const [workerPath, catalogPath] = [process.argv[2]!, process.argv[3]!];
const gamesPerSeat = Number(flag("games-per-seat", "2"));
const seedOffset = Number(flag("seed-offset", "0"));
const rivalDeckId = flag("rival-deck", "authored-yorinobu-two-units-for-one")!;
const outDir = flag("out", "reports/choombattler-meta")!;
const maxActions = Number(flag("max-actions", "2000"));
const onlyDeck = flag("only-deck");
const strategyId = flag("our-strategy", "expert-oracle")!;
const traceReasoning = hasFlag("trace-reasoning");

const runtime = loadReferenceRuntime(workerPath, catalogPath);
const catalogJoin = matchCatalog(runtime);
const decks = createAuthoredBotLabDecks();
const byId = new Map(decks.map((deck) => [deck.id, deck]));
const compatible = decks.filter((deck) =>
  [...deck.legends, ...deck.mainDeck].every((id) => catalogJoin.ownToNative.has(id)),
);
const rivalDeck = byId.get(rivalDeckId);
if (!rivalDeck) throw new Error(`rival deck not compatible: ${rivalDeckId}`);
const META_DECKS = compatible.filter((deck) =>
  onlyDeck ? deck.id === onlyDeck : deck.id.startsWith("meta-"),
);
if (META_DECKS.length === 0) throw new Error("no meta deck selected");
const registered = AUTOMATED_ACTION_STRATEGIES.find((option) => option.id === strategyId);
const own = registered?.strategy ?? createExpertOracleStrategy();
console.log(
  `our seat strategy: ${strategyId}${registered ? "" : " (unregistered id, defaulting to raw expert-oracle)"}`,
);

// Trace-reasoning: expose the worker's own static evaluator `Ii` via the
// audit's direct-reference closure pattern (eval(name) probes do not resolve
// closure bindings under bun's vm).
let rogueEval: ((state: unknown, seat: number) => number | null) | null = null;
if (traceReasoning) {
  const source = require("node:fs").readFileSync(workerPath, "utf8");
  const { createContext, Script } = require("node:vm");
  const end = source.lastIndexOf("})();");
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_$".split("");
  const digits = "0123456789".split("");
  const reserved = new Set(["do", "if", "in"]);
  const names: string[] = [];
  for (const a of chars) if (!reserved.has(a)) names.push(a);
  for (const a of chars) for (const b of [...chars, ...digits]) if (!reserved.has(a + b)) names.push(a + b);
  let probe = ";globalThis.__syms={};";
  for (const name of names) probe += `try{globalThis.__syms[${JSON.stringify(name)}]=typeof ${name}}catch(e){}`;
  let listener: ((event: { data: unknown }) => void) | undefined;
  const context = createContext({
    performance: { now: () => 0 },
    setTimeout: () => {},
    postMessage: () => {},
    addEventListener: (name: string, callback: (event: { data: unknown }) => void) => {
      if (name === "message") listener = callback;
    },
  });
  Reflect.set(context, "__auditCatalogRaw", JSON.parse(require("node:fs").readFileSync(catalogPath, "utf8")));
  new Script(source.slice(0, end) + probe + source.slice(end), { filename: "worker.js" }).runInContext(context, { timeout: 20000 });
  const syms = (Reflect.get(context, "__syms") ?? {}) as Record<string, string>;
  const fns = Object.entries(syms).filter(([, kind]) => kind === "function").map(([name]) => name);
  let probe2 = ";globalThis.__fns={};";
  for (const name of fns) probe2 += `try{globalThis.__fns[${JSON.stringify(name)}]=${name}}catch(e){}`;
  new Script(source.slice(0, end) + probe2 + source.slice(end), { filename: "worker.js" }).runInContext(context, { timeout: 20000 });
  if (!listener) throw new Error("worker listener missing");
  Reflect.set(context, "referenceListener", listener);
  Reflect.set(context, "referenceMessage", { kind: "catalog", catalog: JSON.parse(require("node:fs").readFileSync(catalogPath, "utf8")) });
  new Script("globalThis.referenceListener({data:globalThis.referenceMessage})").runInContext(context);
  new Script(source.slice(0, end) + ";globalThis.__hd=Hd.expert;globalThis.__ut=ut;" + source.slice(end), { filename: "worker.js" }).runInContext(context, { timeout: 20000 });
  const fnsById = (Reflect.get(context, "__fns") ?? {}) as Record<string, (...args: unknown[]) => unknown>;
  const ii = fnsById["Ii"];
  const hd = (Reflect.get(context, "__hd") ?? undefined) as Record<string, unknown> | undefined;
  const ut = (Reflect.get(context, "__ut") ?? undefined) as Record<string, unknown> | undefined;
  if (typeof ii === "function" && hd && typeof ut === "object" && ut !== null) {
    rogueEval = (state, seat) => {
      try {
        const value = ii(state, runtime.cards, seat, hd, ut) as unknown;
        return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : null;
      } catch {
        return null;
      }
    };
  }
  console.log("reasoning tracer: Ii exposed =", rogueEval !== null);
}

const nativeDeck = (deckId: string, seat: Seat) => {
  const deck = byId.get(deckId)!;
  const map = (token: string) => {
    const native = catalogJoin.ownToNative.get(token);
    if (!native) throw new Error(`reference card missing: ${token}`);
    return native;
  };
  return {
    userId: `reference-p${seat}`,
    legends: deck.legends.map(map),
    deck: deck.mainDeck.map(map),
  };
};

const cardName = (engine: NativeEngine, instanceId: unknown): string => {
  if (typeof instanceId !== "string") return "";
  const instance = (engine.state as { instances: Record<string, { definitionId: string }> }).instances[
    instanceId
  ];
  const native = instance?.definitionId;
  const ownCard = native ? catalogJoin.nativeToOwn.get(native) : undefined;
  const slug = (ownCard && typeof ownCard === "object" ? ownCard.slug : ownCard) ?? native ?? "";
  return String(slug).replace(/^cb-/, "");
};

const describeAction = (engine: NativeEngine, action: NativeAction): string => {
  const kind = String(action.type);
  const record = action as Record<string, unknown>;
  const ids = ["instanceId", "cardId", "attackerId", "defenderId", "legendId", "blockerId", "target"]
    .map((key) => (typeof record[key] === "string" ? [key, record[key]] : null))
    .filter(Boolean) as [string, string][];
  const tail = ids.map(([key, id]) => `${key}=${id}@${cardName(engine, id) || "?"}`).join(" ");
  return `${kind} ${tail}`.trim();
};

mkdirSync(outDir, { recursive: true });
const summary: Record<string, { wins: number; losses: number; draws: number; games: number; turns: number }> = {};

for (const metaDeck of META_DECKS) {
  const stats = { wins: 0, losses: 0, draws: 0, games: 0, turns: 0 };
  for (let seed = seedOffset; seed < seedOffset + gamesPerSeat; seed++) {
    for (const swap of [false, true]) {
      const ourDeck = metaDeck;
      const rival = rivalDeck;
      const p1Deck = swap ? rival : ourDeck;
      const p2Deck = swap ? ourDeck : rival;
      const ourSeat: Seat = swap ? 2 : 1;
      const rivalSeat: Seat = swap ? 1 : 2;
      const seedText = `meta-vs-rogue/${metaDeck.id}/seed-${seed}/seat-${ourSeat}`;

      const state = runtime.api.setup({
        gameId: seedText,
        seed:
          Math.abs(Array.from(seedText).reduce((hash, ch) => (hash * 31 + ch.charCodeAt(0)) | 0, 7)) %
          1000000,
        players: { 1: nativeDeck(p1Deck.id, 1), 2: nativeDeck(p2Deck.id, 2) },
      });
      const engine = new NativeEngine(state, runtime, catalogJoin);
      const entries: Record<string, unknown>[] = [];
      let actions = 0;
      let termination = "max-actions";
      while (actions < maxActions) {
        const actor = runtime.api.actor(engine.state);
        if (actor === null) {
          termination = "rules-win";
          break;
        }
        const turn = engine.state.turnNumber;
        let action: NativeAction;
        let chooser: string;
        if (actor === ourSeat) {
          const id = playerId(actor);
          const decision = own.decideAction({
            engine,
            playerId: id,
            view: engine.getFilteredView(id),
            prompt: engine.getPrompt(id),
            rng: () => 0.5,
          });
          if (decision.kind !== "command") {
            termination = "unsupported-prompt";
            entries.push({ turn, actor: "ours", event: "stuck", reason: decision.reason });
            break;
          }
          const native = engine.actionFor(
            { commandID: `${actions}`, move: decision.move, input: { args: decision.args ?? {} } },
            id,
          );
          if (!native) {
            termination = "illegal-command";
            entries.push({ turn, actor: "ours", event: "illegal", move: decision.move });
            break;
          }
          action = native;
          chooser = strategyId;
        } else {
          action = runtime.decide(engine.state, actor);
          chooser = "rogue-ai";
        }
        entries.push({
          turn,
          actor: actor === ourSeat ? "ours" : "rogue",
          chooser,
          action: describeAction(engine, action),
          ...(traceReasoning && rogueEval && actor === rivalSeat
            ? { rogueEvalBefore: rogueEval(engine.state, rivalSeat) }
            : {}),
        });
        const next = engine.applyNativeAction(action);
        if (traceReasoning && rogueEval && actor === rivalSeat && entries.length) {
          entries[entries.length - 1]!.rogueEvalAfter = rogueEval(engine.state, rivalSeat);
        }
        if (next.error) {
          termination = "illegal-command";
          entries.push({ turn, actor: actor === ourSeat ? "ours" : "rogue", event: "apply-error" });
          break;
        }
        actions += 1;
      }
      if (engine.state.status === "finished") termination = "rules-win";
      const winner = engine.state.winner;
      const weWon = winner === ourSeat;
      if (winner === null) stats.draws += 1;
      else if (weWon) stats.wins += 1;
      else stats.losses += 1;
      stats.games += 1;
      stats.turns += engine.state.turnNumber;

      const logPath = join(
        outDir,
        metaDeck.id,
        `game-${seedOffset * 2 + stats.games}-seat${ourSeat}-seed${seed}.json`,
      );
      mkdirSync(join(outDir, metaDeck.id), { recursive: true });
      writeFileSync(
        logPath,
        JSON.stringify(
          {
            deck: metaDeck.id,
            rivalDeck: rivalDeckId,
            ourSeat: ourSeat === 1 ? "p1" : "p2",
            seedText,
            termination,
            winner: winner === null ? null : winner === ourSeat ? "us" : "rogue-ai",
            turns: engine.state.turnNumber,
            actions,
            finalGigs: {
              ours: engine.state.players[ourSeat].gigDice.length,
              rogue: engine.state.players[rivalSeat].gigDice.length,
            },
            log: entries,
          },
          null,
          1,
        ),
      );
      console.log(
        `${metaDeck.id} seat${ourSeat} seed${seed}: ${termination} winner=${winner === null ? "draw" : weWon ? "US" : "ROGUE"} turns=${engine.state.turnNumber} actions=${actions} -> ${logPath}`,
      );
    }
  }
  summary[metaDeck.id] = stats;
}

console.log("\nSummary vs the Rogue AI (Choombattler Expert):");
for (const [deck, stats] of Object.entries(summary)) {
  const score = stats.games ? ((stats.wins + 0.5 * stats.draws) / stats.games).toFixed(2) : "0.00";
  console.log(
    `  ${deck}: ${stats.wins}W/${stats.losses}L/${stats.draws}D score ${score} (avg turns ${(stats.turns / Math.max(stats.games, 1)).toFixed(0)})`,
  );
}

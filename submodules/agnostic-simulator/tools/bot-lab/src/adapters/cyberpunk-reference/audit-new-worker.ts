/**
 * Choombattler worker audit harness (tooling, not production code).
 *
 * The reference adapter pins the external worker by SHA-256 and hooks a set of
 * minified symbols. When choombattler.com ships a new build, the pin and the
 * symbols must be re-derived — this harness does both mechanically:
 *
 *   1. expose every in-scope function symbol via a closure probe;
 *   2. bootstrap the catalog store through the worker's own message handler;
 *   3. classify each symbol against the NativeApi signatures by running the
 *      whole game loop and probing INSIDE the vm (no host<->vm sandwich —
 *      that boundary is what crashes on deep native recursion);
 *   4. play full random games actor->actions->step to prove the core bindings.
 *
 * Run: bun src/adapters/cyberpunk-reference/audit-new-worker.ts <worker.js> <catalog.json>
 * Prints the derived API_BINDINGS map and a per-role evidence table.
 */
import { readFileSync } from "node:fs";
import { createContext, Script } from "node:vm";
import { createAuthoredBotLabDecks } from "../../../../../../cyberpunk/tools/ai-runner/src/legal-decks.ts";
import { structuredCards } from "../../../../../../cyberpunk/packages/cards/src/index.ts";

process.on("unhandledRejection", () => {});

const [workerPath, catalogPath] = process.argv.slice(2);
if (!workerPath || !catalogPath) throw new Error("usage: audit-new-worker.ts <worker.js> <catalog.json>");
const source = readFileSync(workerPath, "utf8");
const end = source.lastIndexOf("})();");
const sha256 = (value: string) => require("node:crypto").createHash("sha256").update(value).digest("hex");
console.log("worker sha256:", sha256(source));

// ── 1. closure probe: expose every in-scope function symbol ────────────────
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
new Script(source.slice(0, end) + probe + source.slice(end), { filename: "worker.js" }).runInContext(context, { timeout: 20000 });
const syms = (Reflect.get(context, "__syms") ?? {}) as Record<string, string>;
const fns = Object.entries(syms).filter(([, kind]) => kind === "function").map(([name]) => name);
console.log("in-scope function symbols:", fns.length);

// ── 2. catalog join on the host, injected as plain data ─────────────────────
const catalog = JSON.parse(readFileSync(catalogPath, "utf8")) as Record<
  string,
  {
    displayName: string;
    externalId: string;
    cardType: string;
    cost: number | null;
    power: number | null;
    ram: number;
    isEddiable: boolean;
  }
>;
const ownById = new Map<string, (typeof structuredCards)[number]>();
for (const card of structuredCards) {
  ownById.set(card.id, card);
  for (const printing of card.printings ?? []) ownById.set(printing.id, card);
}
const join = new Map<string, string>();
for (const [nativeId, card] of Object.entries(catalog)) {
  const byName = structuredCards.filter((own) => (own.displayName ?? own.name) === card.displayName);
  const own = ownById.get(card.externalId) ?? (byName.length === 1 ? byName[0] : undefined);
  if (!own) continue;
  if (
    own.type !== card.cardType.toLowerCase() ||
    (own.cost ?? null) !== card.cost ||
    (own.power ?? null) !== card.power ||
    (own.ram ?? 0) !== card.ram ||
    own.hasSellTag !== card.isEddiable
  ) {
    continue;
  }
  join.set(own.id, nativeId);
  join.set(own.slug, nativeId);
}
const decks = createAuthoredBotLabDecks();
const deckData = decks.map((deck) => ({
  id: deck.id,
  legends: deck.legends.map((slug) => join.get(slug)).filter((id): id is string => !!id),
  deck: deck.mainDeck.map((slug) => join.get(slug)).filter((id): id is string => !!id),
}));
const joinedDecks = deckData.filter((deck) => deck.legends.length === 3 && deck.deck.length >= 36);
console.log(`decks joined for audit: ${joinedDecks.length}/${decks.length}`);

// ── 3. expose symbols + initialize catalog store ────────────────────────────
let probe2 = ";globalThis.__fns={};";
for (const name of fns) probe2 += `try{globalThis.__fns[${JSON.stringify(name)}]=${name}}catch(e){}`;
if (!listener) throw new Error("worker message listener missing");
Reflect.set(context, "referenceListener", listener);
Reflect.set(context, "referenceMessage", { kind: "catalog", catalog });
new Script(source.slice(0, end) + probe2 + source.slice(end), { filename: "worker.js" }).runInContext(context, { timeout: 20000 });
new Script("globalThis.referenceListener({data:globalThis.referenceMessage})").runInContext(context);

// ── 4. the in-vm audit program ──────────────────────────────────────────────
Reflect.set(context, "__auditDeckData", joinedDecks);
Reflect.set(context, "__auditRoles", {});
Reflect.set(context, "__auditCatalogRaw", catalog);
const auditProgram = `
;(function () {
  const fns = globalThis.__fns;
  const deckData = globalThis.__auditDeckData;
  const roles = globalThis.__auditRoles;
  const stepLog = [];
  const cards = globalThis.__cards;
  function safe(fn) {
    try {
      const value = fn();
      if (value && typeof value === "object" && "__auditError" in value) return { __bad: true };
      return value;
    } catch (error) {
      return { __bad: true, message: String(error) };
    }
  }
  const call = (fn, ...args) => safe(() => fn(...args));

  let stepCandidates = Object.keys(fns);
  const samples = [];
  const newGame = (seed, a, b) => call(fns.Ba, {
    gameId: "audit-" + seed,
    seed,
    players: {
      1: { userId: "a", legends: deckData[a].legends, deck: deckData[a].deck },
      2: { userId: "b", legends: deckData[b].legends, deck: deckData[b].deck },
    },
  });

  for (let seed = 0; seed < 24 && stepCandidates.length > 1; seed++) {
    const made = newGame(1000 + seed * 13, seed % deckData.length, (seed + 1) % deckData.length);
    if (made.__bad === true || !made || typeof made !== "object") continue;
    const state = made;
    const actor = call(fns.Ce, state);
    if (actor === null || typeof actor !== "number") continue;
    const actions = call(fns.Ln, state, cards, actor);
    if (!Array.isArray(actions) || actions.length === 0) continue;
    const action = actions[Math.floor(Math.random() * actions.length)];
    samples.push({ state, action });
    for (let index = stepCandidates.length - 1; index >= 0; index--) {
      const probe = call(fns[stepCandidates[index]], state, action, cards);
      const holds =
        probe !== undefined && probe !== null &&
        typeof probe === "object" && probe.__bad !== true &&
        !("then" in probe) &&
        probe.error === undefined &&
        probe.state && typeof probe.state === "object" &&
        probe.state !== state &&
        typeof probe.state.turnNumber === "number";
      if (!holds) stepCandidates.splice(index, 1);
    }
  }

  let rollDone = false;
  let rollSteps = 0;
  const states = [];
  if (stepCandidates.length === 1) {
    const stepFn = fns[stepCandidates[0]];
    let state = newGame(555001, 0, 1);
    if (state && typeof state === "object" && state.__bad !== true) {
      for (let step = 0; step < 200; step++) {
        const actor = call(fns.Ce, state);
        if (typeof actor !== "number") { rollDone = true; break; }
        const actions = call(fns.Ln, state, cards, actor);
        if (!Array.isArray(actions) || actions.length === 0) { rollDone = true; break; }
        if (states.length < 40) states.push(state);
        const action = actions[Math.floor(Math.random() * actions.length)];
        rollSteps += 1;
        const result = call(stepFn, state, action, cards);
        if (!result || typeof result !== "object" || result.__bad === true || !result.state || result.state === state) {
          stepLog.push("roll stopped at step " + step);
          break;
        }
        state = result.state;
      }
    }
  }

  const live = states[Math.min(20, Math.max(0, states.length - 1))] || states[0] || null;
  const fieldOf = (state) => [].concat(state.players[1].field, state.players[2].field);
  const handOf = (state) => [].concat(state.players[1].hand, state.players[2].hand);
  const isBool = (v) => typeof v === "boolean";
  const isNum = (v) => typeof v === "number" && Number.isFinite(v);
  const add = (role, symbol, detail) => {
    if (!roles[role]) roles[role] = [];
    roles[role].push({ symbol: symbol, detail: detail });
  };
  const arityOk = (fn, arity) => fn.length === arity;
  if (live) {
    const fieldId = fieldOf(live)[0];
    const handId = handOf(live)[0];
    const legendId = (live.players[1].legends || [])[0] || (live.players[2].legends || [])[0] || null;
    // Fixtures from a mid-game state: dealt hands and catalog-known stats.
    const fixtureState = states[Math.min(10, Math.max(0, states.length - 1))] || live;
    const fixtureHand1 = handOf(fixtureState)[0] || null;
    const fixtureHandOwner = fixtureHand1 && fixtureState.instances[fixtureHand1]
      ? fixtureState.instances[fixtureHand1].owner
      : 1;
    const fixtureRival = fixtureHandOwner === 1 ? 2 : 1;
    const nativeCost = (definitionId) => {
      const entry = globalThis.__auditCatalogRaw[definitionId];
      return entry && typeof entry.cost === "number" ? entry.cost : null;
    };
    const handCardNativeId = fixtureHand1 && fixtureState.instances[fixtureHand1]
      ? fixtureState.instances[fixtureHand1].definitionId
      : null;
    const expectedCost = handCardNativeId ? nativeCost(handCardNativeId) : null;
    for (const symbol of Object.keys(fns)) {
      const fn = fns[symbol];
      const seatStates = states.slice(0, 6);
      const okv = (v) => (v !== null && v !== undefined && typeof v === "object" && v.__bad === true ? undefined : v);
      const seatValues = seatStates.map((s) => okv(call(fn, s)));
      if (seatValues.every((v) => v === 1 || v === 2 || v === null)) {
        add("actor", symbol, seatValues.map((v) => String(v)).join(","));
      }
      const actionLists = seatStates.map((s) => okv(call(fn, s, cards, actorOf(s))));
      if (
        actionLists.every((v) => Array.isArray(v)) &&
        actionLists.some((v) => v.some((item) => item && typeof item.type === "string"))
      ) {
        add("actions", symbol, "typed arrays");
      }
      if (!fieldId) continue;
      const visible1 = okv(call(fn, live, fieldId, 1));
      const visible2 = okv(call(fn, live, fieldId, 2));
      if (isBool(visible1) && isBool(visible2)) {
        add("visible", symbol, visible1 + "/" + visible2);
      }
      const kw = okv(call(fn, live, cards, fieldId));
      if (Array.isArray(kw) && kw.every((v) => typeof v === "string")) {
        add("keywords", symbol, kw.slice(0, 3).join(","));
      }
      if (expectedCost !== null && fixtureHand1) {
        const costProbe = okv(call(fn, fixtureState, cards, fixtureHand1, fixtureHandOwner));
        if (costProbe === expectedCost) {
          add("cost", symbol, "printed cost " + expectedCost);
        }
      }
      if (fixtureHand1) {
        const own = okv(call(fn, fixtureState, fixtureHand1, fixtureHandOwner));
        const rival = okv(call(fn, fixtureState, fixtureHand1, fixtureRival));
        if (own === true && rival === false) {
          add("visible", symbol, "own=true rival=false");
        }
      }
      const pw = okv(call(fn, live, cards, fieldId, undefined));
      if (isNum(pw)) add("power", symbol, "power=" + pw);
      const forb = okv(call(fn, live, cards, fieldId));
      if (isBool(forb)) add("attackForbidden", symbol, "bool(state,cards,id)");
      const tgtU = okv(call(fn, live, cards, fieldId, "unit"));
      const tgtG = okv(call(fn, live, cards, fieldId, "gig"));
      if (isBool(tgtU) && isBool(tgtG)) {
        add("attackTargetForbidden", symbol, "kind bool");
      }
      if (handId) {
        const cost = okv(call(fn, live, cards, handId, 1));
        if (isNum(cost)) add("cost", symbol, "cost=" + cost);
      }
      const steal = okv(call(fn, live, cards, fieldId));
      if (isNum(steal)) add("stealCount", symbol, "count=" + steal);
      const eddies = okv(call(fn, live, 1, cards));
      if (Array.isArray(eddies)) add("availableEddies", symbol, "len=" + eddies.length);
      const sources = okv(call(fn, live));
      if (Array.isArray(sources) && sources.every((v) => v && typeof v === "object" && "pid" in v)) {
        add("activeSources", symbol, "len=" + sources.length);
      }
      if (legendId) {
        const goSolo = okv(call(fn, live, cards, legendId, 1));
        if (isNum(goSolo)) add("goSoloCost", symbol, "cost=" + goSolo);
      }
      const matchProbe = okv(call(fn, live, cards, fieldId, { side: "any" }));
      if (isBool(matchProbe)) add("matches", symbol, "bool(state,cards,id,target)");
    }
  }
  globalThis.__auditResult = {
    step: stepCandidates,
    samples: samples.length,
    rollDone: rollDone,
    rollSteps: rollSteps,
    stepLog: stepLog,
    states: states.length,
  };
})();`;

new Script(auditProgram, { filename: "audit-program.js" }).runInContext(context, { timeout: 120000 });
const result = (Reflect.get(context, "__auditResult") ?? {}) as Record<string, unknown>;
console.log("audit result:", JSON.stringify(result, null, 1));
const roles = (Reflect.get(context, "__auditRoles") ?? {}) as Record<string, { symbol: string; detail: string }[]>;
for (const [role, entries] of Object.entries(roles)) {
  const summary = entries.slice(0, 4).map((entry) => `${entry.symbol}(${entry.detail})`).join(" | ");
  console.log(`${role}: ${entries.length} candidates -> ${summary || "-"}`);
}

/**
 * CardQuest level 2 pilot ("heuristic").
 *
 * The design doc's ladder: random = L0, greedy = L1, heuristic = L2,
 * belief-tracking look-ahead = L3. L2 is "a hand-written plan per deck
 * archetype, plus simple threat checks and simple card counting": the
 * play of a casual human who looks one rival turn ahead but does not
 * search.
 *
 * - Plan: the authored `DeckStrategyProfile`, applied through the profiled
 *   greedy pilot this bot wraps (greedy = L1 is the same pilot unwrapped).
 * - Sequencing a casual player gets right and greedy does not: sell before
 *   spending, and kill a beatable spent rival Unit before stealing.
 * - Threat check: the lethal guard keeps a Blocker home when it is what
 *   keeps our 7 Gigs through the rival's turn.
 * - Card counting: our own list minus the copies we can see, to avoid
 *   selling the last copy of a card.
 *
 * Every rule was kept only after a paired head-to-head vs greedy
 * (src/head-to-head.ts). Two more cautious threat checks were tried and
 * dropped: keeping a Blocker home against any 2+ Gig steal (no effect) and
 * skipping 1-Gig steals that leave the attacker open to a free kill
 * (cost about 3 points of win rate).
 *
 * Fair by construction: this strategy reads `ctx.view` and `ctx.prompt`
 * only. It never touches `ctx.engine` (whose `fork()` clones the true match
 * state), so it cannot see the rival's hand, deck order or face-down
 * Legends. It runs at greedy speed.
 */
import {
  createGreedyStrategy,
  DEFAULT_GREEDY_WEIGHTS,
  type AIStrategy,
  type AvailableMove,
  type DecisionContext,
  type DeckStrategyProfile,
  type FilteredCardView,
  type FilteredMatchView,
  type MoveDecision,
} from "@tcg/cyberpunk-engine";

/** Win check (rules 1.10, 8.6.1): 7+ Gigs at the start of your own turn. */
export const WIN_GIGS = 7;

export interface HeuristicRules {
  /**
   * Lethal guard: when we will hold 7+ Gigs after this turn, keep a Blocker
   * home if spending it lets the rival steal us back under 7.
   */
  lethalGuard: boolean;
  /**
   * Sell before spending. The once-per-turn sale adds a ready Eddie
   * (rule 5.8.2.1), so taking it first lets this turn's plays use it.
   */
  sellFirst: boolean;
  /**
   * Kill before stealing. A spent rival Unit we can beat in a fight is a
   * Unit that steals again next turn; take the favourable fight before
   * spending attackers on 1-Gig steals.
   */
  fightFirst: boolean;
  /**
   * Card counting on our own deck (a player knows their own list). When
   * greedy would sell the last unseen copy of a card, sell a similar card
   * that still has copies left in the deck instead.
   */
  sellCounting: boolean;
}

export const DEFAULT_HEURISTIC_RULES: HeuristicRules = {
  lethalGuard: true,
  sellFirst: true,
  fightFirst: true,
  sellCounting: true,
};

export interface HeuristicAIStrategy extends AIStrategy {
  readonly heuristicLevel: 2;
  readonly rules: HeuristicRules;
  readonly deckProfile?: DeckStrategyProfile;
  /** Rebind to a deck's plan; the inner greedy pilot is rebuilt with it. */
  bindProfile(profile: DeckStrategyProfile): HeuristicAIStrategy;
  /** Our own main-deck list as definition id -> copies, for card counting. */
  readonly deckList?: ReadonlyMap<string, number>;
  bindDeckList(deckList: ReadonlyMap<string, number>): HeuristicAIStrategy;
}

export function isHeuristicAIStrategy(strategy: AIStrategy): strategy is HeuristicAIStrategy {
  return (strategy as Partial<HeuristicAIStrategy>).heuristicLevel === 2;
}

export function createHeuristicStrategy(
  rules: HeuristicRules = DEFAULT_HEURISTIC_RULES,
  profile?: DeckStrategyProfile,
  name = "heuristic",
  deckList?: ReadonlyMap<string, number>,
): HeuristicAIStrategy {
  const inner = createGreedyStrategy(DEFAULT_GREEDY_WEIGHTS, "greedy", profile);
  return {
    name,
    heuristicLevel: 2,
    rules,
    deckProfile: profile,
    deckList,
    bindProfile: (next) => createHeuristicStrategy(rules, next, name, deckList),
    bindDeckList: (next) => createHeuristicStrategy(rules, profile, name, next),
    decideChoice: inner.decideChoice,
    decideAction(ctx) {
      // Rebuild the context without `engine`, so neither this pilot nor the
      // greedy pilot inside it can reach the true-state fork.
      let current: DecisionContext = {
        view: ctx.view,
        playerId: ctx.playerId,
        prompt: ctx.prompt,
        rng: ctx.rng,
      };
      // Each veto removes one attack option; the prompt is finite, so this
      // always terminates. Greedy falls through to its next priority move.
      for (let guard = 0; guard < 64; guard++) {
        const decision = countSell(
          reorder(inner.decideAction(current), current, rules, inner),
          current,
          rules,
          profile,
          deckList,
        );
        const vetoed = vetoAttack(decision, current, rules);
        if (!vetoed) return decision;
        current = { ...current, prompt: { ...current.prompt, availableMoves: vetoed } };
      }
      return inner.decideAction(current);
    },
  };
}

export const heuristicStrategy: HeuristicAIStrategy = createHeuristicStrategy();

/** `heuristic+sellFirst+fightFirst`: only the named rules on. For A/B runs. */
export function heuristicVariant(name: string): HeuristicAIStrategy {
  const on = new Set(name.split("+").slice(1));
  const rules = Object.fromEntries(
    Object.keys(DEFAULT_HEURISTIC_RULES).map((rule) => [rule, on.has(rule)]),
  ) as unknown as HeuristicRules;
  for (const rule of on) {
    if (!(rule in DEFAULT_HEURISTIC_RULES) && rule !== "none") {
      throw new Error(`Unknown heuristic rule "${rule}" in ${name}`);
    }
  }
  return createHeuristicStrategy(rules, undefined, name);
}

// ── Sequencing ───────────────────────────────────────────────────────────

/** Greedy's own pick when only `moveId` is on offer, or null. */
function onlyMove(inner: AIStrategy, ctx: DecisionContext, moveId: string): MoveDecision | null {
  const move = ctx.prompt.availableMoves.find((m) => m.moveId === moveId);
  if (!move) return null;
  const decision = inner.decideAction({
    ...ctx,
    prompt: { ...ctx.prompt, availableMoves: [move] },
  });
  return decision.kind === "command" && decision.move === moveId ? decision : null;
}

function reorder(
  decision: MoveDecision,
  ctx: DecisionContext,
  rules: HeuristicRules,
  inner: AIStrategy,
): MoveDecision {
  if (decision.kind !== "command") return decision;
  if (
    rules.sellFirst &&
    (decision.move === "playCard" ||
      decision.move === "activateAbility" ||
      decision.move === "callLegend")
  ) {
    const sell = onlyMove(inner, ctx, "sellCard");
    if (sell) {
      ruleFirings.sellFirst += 1;
      return sell;
    }
  }
  if (rules.fightFirst && decision.move === "attackRival" && !mustStealNow(ctx)) {
    const fight = onlyMove(inner, ctx, "attackUnit");
    if (fight) {
      ruleFirings.fightFirst += 1;
      return fight;
    }
  }
  return decision;
}

// ── Card counting ────────────────────────────────────────────────────────

/** Copies of each of our cards we can see outside the deck. */
function seenOwnCopies(view: FilteredMatchView, me: string): Map<string, number> {
  const seen = new Map<string, number>();
  const player = view.players[me];
  if (!player) return seen;
  for (const [zone, cards] of Object.entries(player.zones)) {
    if (!Array.isArray(cards) || zone === "deck") continue;
    for (const card of cards) {
      if (card.faceDown && card.cardName === null) continue;
      seen.set(card.definitionId, (seen.get(card.definitionId) ?? 0) + 1);
    }
  }
  return seen;
}

function countSell(
  decision: MoveDecision,
  ctx: DecisionContext,
  rules: HeuristicRules,
  profile: DeckStrategyProfile | undefined,
  deckList: ReadonlyMap<string, number> | undefined,
): MoveDecision {
  if (!rules.sellCounting || !deckList) return decision;
  if (decision.kind !== "command" || decision.move !== "sellCard") return decision;
  const cardId = decision.args?.cardId;
  if (typeof cardId !== "string") return decision;
  const view = ctx.view;
  const me = ctx.playerId as string;
  const picked = findCard(view, cardId);
  if (!picked) return decision;
  const seen = seenOwnCopies(view, me);
  const left = (card: FilteredCardView) =>
    (deckList.get(card.definitionId) ?? 0) - (seen.get(card.definitionId) ?? 0);
  if (left(picked) > 0) return decision;
  const sell = ctx.prompt.availableMoves.find((m) => m.moveId === "sellCard");
  if (sell?.inputSpec.type !== "selectCard") return decision;
  const core = new Set(profile?.coreCards ?? []);
  const pickedCost = picked.cost ?? 0;
  const alternative = sell.inputSpec.candidates
    .map((id) => findCard(view, id))
    .filter(
      (card): card is FilteredCardView =>
        !!card &&
        card.instanceId !== cardId &&
        left(card) > 0 &&
        !(card.cardName && core.has(card.cardName)) &&
        (card.cost ?? 0) <= pickedCost + 1 &&
        card.type === picked.type,
    )
    .sort((a, b) => (a.cost ?? 0) - (b.cost ?? 0) || a.instanceId.localeCompare(b.instanceId))[0];
  if (alternative) ruleFirings.sellCounting += 1;
  return alternative
    ? { ...decision, args: { ...decision.args, cardId: alternative.instanceId } }
    : decision;
}

/**
 * The rival holds 7+ Gigs and wins at the start of their turn (or overtime
 * makes any 7 an instant win): only steals matter now, not kills.
 */
export function mustStealNow(ctx: DecisionContext): boolean {
  const rivalId = rivalOf(ctx.view, ctx.playerId as string);
  const rivalGigs = rivalId ? (ctx.view.players[rivalId]?.gigCount ?? 0) : 0;
  return rivalGigs >= WIN_GIGS || ctx.view.overtimeActive;
}

/** How often each rule changed a decision in this process (diagnostics). */
export const ruleFirings: Record<keyof HeuristicRules, number> = {
  lethalGuard: 0,
  sellFirst: 0,
  fightFirst: 0,
  sellCounting: 0,
};

// ── Threat checks ────────────────────────────────────────────────────────

/**
 * Returns the prompt's moves with the decided attack removed when a rule
 * vetoes it, or null to accept the decision.
 */
function vetoAttack(
  decision: MoveDecision,
  ctx: DecisionContext,
  rules: HeuristicRules,
): AvailableMove[] | null {
  if (decision.kind !== "command") return null;
  if (decision.move !== "attackRival" && decision.move !== "attackUnit") return null;
  const attackerId = decision.args?.attackerId;
  if (typeof attackerId !== "string") return null;
  const view = ctx.view;
  const me = ctx.playerId as string;
  const attacker = findCard(view, attackerId);
  if (!attacker) return null;
  if (attacker.grantedRules.includes("mustAttack")) return null;

  const rivalId = rivalOf(view, me);
  if (!rivalId) return null;
  const myGigs = view.players[me]?.gigCount ?? 0;
  const rivalGigs = view.players[rivalId]?.gigCount ?? 0;

  // Rival wins at the start of their turn: every steal is mandatory.
  if (rivalGigs >= WIN_GIGS) return null;

  const gain =
    decision.move === "attackRival" ? stealAmount(attacker.effectivePower ?? 0, rivalGigs) : 0;
  const after = myGigs + gain;
  const blocker = isBlocker(attacker) && !attacker.spent;

  if (rules.lethalGuard && blocker && after >= WIN_GIGS) {
    // We hold 7+ after this turn and win at our next start unless the rival
    // steals us under 7. Keep this Blocker home if it is what keeps us there.
    const without = rivalThreat(view, me, rivalId, attackerId, after).unblockedSteal;
    const withIt = rivalThreat(view, me, rivalId, null, myGigs).unblockedSteal;
    if (after - without < WIN_GIGS && myGigs - withIt >= WIN_GIGS) {
      ruleFirings.lethalGuard += 1;
      return remove(ctx, decision, attackerId);
    }
  }

  return null;
}

interface RivalThreat {
  /** Total Gigs the rival steals if our remaining ready Blockers each stop one attack. */
  unblockedSteal: number;
}

/**
 * What the rival's current field could steal on their next turn. Every
 * rival Unit readies at their start and loses Lag at the end of our turn
 * (rule 11.3.2), so the whole field counts. Units the rival plays next turn
 * enter with Lag and are not counted. Our Blockers other than the one about
 * to attack stay ready.
 */
function rivalThreat(
  view: FilteredMatchView,
  me: string,
  rivalId: string,
  excludeOwnId: string | null,
  myGigsAfter: number,
): RivalThreat {
  const attackers = fieldOf(view, rivalId)
    .filter(canAttackNextTurn)
    .map((card) => stealAmount(card.effectivePower ?? 0, Number.POSITIVE_INFINITY))
    .sort((a, b) => b - a);
  const blockers = fieldOf(view, me).filter(
    (card) => card.instanceId !== excludeOwnId && isBlocker(card) && !card.spent,
  ).length;
  const unblocked = attackers.slice(blockers).reduce((sum, steal) => sum + steal, 0);
  return {
    unblockedSteal: Math.min(unblocked, myGigsAfter),
  };
}

// ── Helpers over the filtered view ───────────────────────────────────────

function remove(
  ctx: DecisionContext,
  decision: Extract<MoveDecision, { kind: "command" }>,
  attackerId: string,
): AvailableMove[] {
  const out: AvailableMove[] = [];
  for (const move of ctx.prompt.availableMoves) {
    if (move.moveId !== decision.move) {
      out.push(move);
      continue;
    }
    const spec = move.inputSpec;
    if (spec.type === "selectCard") {
      const candidates = spec.candidates.filter((id) => id !== attackerId);
      if (candidates.length > 0) out.push({ ...move, inputSpec: { ...spec, candidates } });
    } else if (spec.type === "selectPair") {
      const fromCandidates = spec.fromCandidates.filter((id) => id !== attackerId);
      if (fromCandidates.length > 0) out.push({ ...move, inputSpec: { ...spec, fromCandidates } });
    } else {
      out.push(move);
    }
  }
  return out;
}

/** Rule 9.23.2: X = floor(P / 10) + 1 for P >= 1, capped by Gigs present. */
export function stealAmount(power: number, gigsAvailable: number): number {
  if (power <= 0 || gigsAvailable <= 0) return 0;
  return Math.min(1 + Math.floor(power / 10), gigsAvailable);
}

function canAttackNextTurn(card: FilteredCardView): boolean {
  if (card.faceDown) return false;
  if (card.type !== "unit" && !card.keywords.includes("goSolo")) return false;
  if (card.grantedRules.includes("cantAttack")) return false;
  return (card.effectivePower ?? 0) > 0;
}

function isBlocker(card: FilteredCardView): boolean {
  return (
    card.type === "unit" &&
    !card.faceDown &&
    (card.keywords.includes("blocker") || card.grantedRules.includes("blocker"))
  );
}

function fieldOf(view: FilteredMatchView, playerId: string): FilteredCardView[] {
  const field = view.players[playerId]?.zones.field;
  return Array.isArray(field) ? field : [];
}

function rivalOf(view: FilteredMatchView, me: string): string | null {
  return Object.keys(view.players).find((id) => id !== me) ?? null;
}

function findCard(view: FilteredMatchView, instanceId: string): FilteredCardView | null {
  for (const player of Object.values(view.players)) {
    for (const cards of Object.values(player.zones)) {
      if (!Array.isArray(cards)) continue;
      const hit = cards.find((c) => c.instanceId === instanceId);
      if (hit) return hit;
    }
  }
  return null;
}

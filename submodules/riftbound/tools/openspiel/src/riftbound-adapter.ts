import type { Action, DeckList, GameState, PlayerId } from "../../../packages/engine/src/index.ts";
import {
  applyAction,
  createGame,
  createTestGame,
  deckIssues,
  decideRiftboundExpert,
  projectGame,
  suggestedActions,
  tournamentDecks,
} from "../../../packages/engine/src/index.ts";
import { ACTION_SPACE_SIZE, MAX_ACTIONS, SERVER_VERSION } from "./defaults.ts";
import { actorOf, assignSlots, canonicalAction, cardIdent } from "./canonical.ts";
import { OBSERVATION_SHAPE, encodeObservation, encodeObservationString } from "./features.ts";
import type {
  BridgeCreateParams,
  BridgeInfo,
  BridgePlayer,
  CreateData,
  DeckSpec,
  LegalActionEntry,
  SuggestPolicy,
} from "./protocol.ts";

interface LegalEntry {
  action: Action;
  canonical: string;
  slot: number;
  desc: string;
}

interface Session {
  state: GameState;
  legal: LegalEntry[];
  actor: PlayerId | null;
  steps: number;
  forcedEnd: boolean;
  seed: number;
  firstPlayer: PlayerId;
}

const describeAction = (state: GameState, action: Action): string => {
  const who = actorOf(state);
  switch (action.type) {
    case "play":
      return `play ${cardIdent(state, action.card)} to ${action.location ?? "base"}${
        action.targets?.length
          ? ` targeting ${action.targets.map((group) => group.map((id) => cardIdent(state, id)).join("+")).join(">")}`
          : ""
      }`;
    case "activate":
      return `activate ${cardIdent(state, action.card)} ability ${action.ability}${
        action.targets?.length
          ? ` on ${action.targets.map((group) => group.join("+")).join(">")}`
          : ""
      }`;
    case "move":
      return `move ${action.cards.map((id) => cardIdent(state, id)).join("+")} to ${action.destination}`;
    case "hide":
      return `hide ${cardIdent(state, action.card)} at ${action.location}`;
    case "rune":
      return `rune ${cardIdent(state, action.card)} -> ${action.mode}`;
    case "mulligan":
      return `mulligan ${action.cards.length} card(s)`;
    case "chooseTargets":
      return `choose targets [${action.targets.map((group) => group.map((id) => cardIdent(state, id)).join("+")).join(">")}]${action.payCost === false ? " without cost" : ""}`;
    case "chooseCards":
      return `choose ${action.cards.map((id) => cardIdent(state, id)).join("+")}`;
    case "chooseOption":
      return `choose option ${action.option}`;
    case "chooseLocation":
      return `choose location ${action.location}`;
    case "orderTriggers":
      return `order triggers ${action.ids.join(",")}`;
    case "assignDamage":
      return `assign damage ${action.order.map((id) => cardIdent(state, id)).join(",")}`;
    case "assignSplitDamage":
      return `split damage ${Object.entries(action.allocations)
        .map(([id, amount]) => `${cardIdent(state, id)}=${amount}`)
        .join(",")}`;
    case "payEffect":
    case "payEquip":
    case "payDeathReplacement":
      return `${action.type} pay=${action.pay}`;
    case "payPower":
      return `pay ${action.amount} power`;
    case "payEnergy":
      return `pay ${action.amount} energy`;
    case "chooseHarmReplacement":
    case "chooseDamageReplacement":
      return `${action.type} -> ${action.replacement}`;
    case "chooseDeathReplacement":
      return `death replacement ${cardIdent(state, action.unit)} -> ${action.replacement}`;
    case "inspectReplacement":
      return `inspect ${cardIdent(state, action.card)}: ${action.decision}`;
    case "keepChoices":
      return "keep choices";
    case "cancelPlay":
      return "cancel play";
    case "pass":
      return `pass (${who})`;
    case "endTurn":
      return `end turn (${who})`;
    default:
      return action.type;
  }
};

export interface RiftboundAdapterOptions {
  actionSpaceSize?: number;
  maxActions?: number;
}

export function resolveDeck(spec: DeckSpec | undefined, fallback: DeckList): DeckList {
  if (spec === undefined) return fallback;
  if (typeof spec === "string") {
    const named = tournamentDecks[spec];
    if (!named)
      throw new Error(
        `Unknown deck "${spec}"; available tournament decks: ${Object.keys(tournamentDecks).join(", ")}`,
      );
    return named;
  }
  return spec as unknown as DeckList;
}

export function riftboundAdapter(options: RiftboundAdapterOptions = {}) {
  const actionSpaceSize = options.actionSpaceSize ?? ACTION_SPACE_SIZE;
  const maxActions = options.maxActions ?? MAX_ACTIONS;
  const defaultDeck = tournamentDecks["gorica-akali"];
  const sessions = new Map<string, Session>();

  const info = (): BridgeInfo => ({
    numPlayers: 2,
    observationShape: OBSERVATION_SHAPE,
    actionSpaceSize,
    maxActions,
    server: SERVER_VERSION,
    defaultDecks: Object.keys(tournamentDecks),
  });

  const create = (session: string, params: BridgeCreateParams = {}): CreateData => {
    const deckOne = resolveDeck(params.decks?.[0], defaultDeck);
    const deckTwo = resolveDeck(params.decks?.[1] ?? params.decks?.[0], defaultDeck);
    if (params.test) {
      // Relaxed sizes; structural card validation still applies.
      for (const deck of [deckOne, deckTwo]) {
        const issues = deckIssues(deck, false);
        if (issues.length) throw new Error(issues.join("; "));
        if (deck.main.length < 4)
          throw new Error("Test decks require at least four main-deck cards");
      }
    } else {
      const issues = [deckIssues(deckOne, true), deckIssues(deckTwo, true)];
      if (issues.some((list) => list.length))
        throw new Error(
          issues
            .map((list) => list.join("; "))
            .filter(Boolean)
            .join(" | "),
        );
    }
    const seed = params.seed ?? 0x5eed;
    const firstPlayer = params.firstPlayer;
    const config = {
      players: [deckOne, deckTwo] as const,
      seed,
      ...(firstPlayer ? { firstPlayer } : {}),
      ...(params.battlefields ? { battlefields: params.battlefields } : {}),
      ...(params.format ? { format: params.format } : {}),
    };
    const state = params.test ? createTestGame(config) : createGame(config);
    const created: Session = {
      state,
      legal: [],
      actor: actorOf(state),
      steps: 0,
      forcedEnd: false,
      seed,
      firstPlayer: state.firstPlayer,
    };
    sessions.set(session, created);
    return {
      session,
      seed: created.seed,
      firstPlayer: created.firstPlayer,
      actor: created.actor,
      terminal: terminal(created),
      turn: state.turn,
    };
  };

  const get = (session: string): Session => {
    const found = sessions.get(session);
    if (!found) throw new Error(`Unknown session: ${session}`);
    return found;
  };

  const terminal = (session: Session): boolean => !!session.state.winner || session.forcedEnd;

  const returnsOf = (session: Session): [number, number] => {
    if (session.state.winner) return session.state.winner === "p1" ? [1, -1] : [-1, 1];
    if (session.forcedEnd) return [0, 0];
    return [0, 0];
  };

  const materializeLegal = (session: Session): LegalEntry[] => {
    if (!session.actor || terminal(session)) return (session.legal = []);
    if (session.legal.length) return session.legal;
    const actions = [...suggestedActions(session.state, session.actor)];
    const canonicals = actions.map((action) => canonicalAction(session.state, action));
    const { slots } = assignSlots(canonicals, actionSpaceSize);
    const seen = new Map<string, number>();
    const entries: LegalEntry[] = [];
    for (let index = 0; index < actions.length; index++) {
      const canonical = canonicals[index];
      if (seen.has(canonical)) continue;
      seen.set(canonical, index);
      entries.push({
        action: actions[index],
        canonical,
        slot: slots[index],
        desc: describeAction(session.state, actions[index]),
      });
    }
    session.legal = entries;
    return entries;
  };

  const drop = (session: string): void => {
    sessions.delete(session);
  };

  const clone = (from: string, to: string): void => {
    const source = get(from);
    const copy: Session = {
      ...source,
      state: structuredClone(source.state),
      legal: [],
    };
    sessions.set(to, copy);
  };

  const legal = (session: string, player?: BridgePlayer): LegalActionEntry[] => {
    const found = get(session);
    if (player && player !== found.actor) return [];
    return materializeLegal(found).map(({ slot, canonical, desc }) => ({ slot, canonical, desc }));
  };

  const apply = (session: string, slot: number) => {
    const found = get(session);
    if (terminal(found)) throw new Error("Game is already finished");
    const entries = materializeLegal(found);
    const entry = entries.find((candidate) => candidate.slot === slot);
    if (!entry)
      throw new Error(
        `Illegal action ${slot} for ${found.actor}; legal slots: ${entries
          .map((e) => e.slot)
          .sort((a, b) => a - b)
          .join(",")}`,
      );
    const actor = found.actor!;
    const result = applyAction(found.state, actor, entry.action);
    if (!result.ok) throw new Error(`Engine rejected action ${slot}: ${result.error}`);
    found.state = result.state;
    found.legal = [];
    found.steps += 1;
    found.actor = found.state.winner ? null : actorOf(found.state);
    if (!found.state.winner && found.steps >= maxActions) found.forcedEnd = true;
    const rewards = returnsOf(found);
    return {
      terminal: terminal(found),
      forcedEnd: found.forcedEnd,
      actor: found.actor,
      turn: found.state.turn,
      rewards,
      returns: rewards,
    };
  };

  const observation = (session: string, player: BridgePlayer) => {
    const found = get(session);
    return {
      player,
      shape: OBSERVATION_SHAPE,
      tensor: encodeObservation(found.state, player),
      string: encodeObservationString(found.state, player),
    };
  };

  const view = (session: string, player?: BridgePlayer) => {
    return { view: projectGame(get(session).state, player) };
  };

  const suggest = (session: string, policy: SuggestPolicy, player?: BridgePlayer) => {
    const found = get(session);
    if (player && player !== found.actor) throw new Error(`${player} is not the acting player`);
    const entries = materializeLegal(found);
    if (!entries.length) throw new Error("No legal actions (finished game?)");
    if (policy === "first" || policy === "random") {
      const index = policy === "first" ? 0 : Math.floor(Math.random() * entries.length);
      const entry = entries[index];
      return { policy, slot: entry.slot, canonical: entry.canonical, desc: entry.desc };
    }
    const decision = decideRiftboundExpert(found.state, {});
    const canonical = canonicalAction(found.state, decision.action);
    const entry =
      entries.find((candidate) => candidate.canonical === canonical) ??
      entries.find(
        (candidate) => JSON.stringify(candidate.action) === JSON.stringify(decision.action),
      );
    if (!entry) {
      const fallback = entries[0];
      return {
        policy,
        slot: fallback.slot,
        canonical: fallback.canonical,
        desc: fallback.desc,
        fallback: `expert move not in legal suggestions (${canonical})`,
      };
    }
    return { policy, slot: entry.slot, canonical: entry.canonical, desc: entry.desc };
  };

  return {
    info,
    create,
    clone,
    drop,
    actor: (session: string) => {
      const found = get(session);
      return { actor: found.actor, terminal: terminal(found), turn: found.state.turn };
    },
    legal,
    apply,
    observation,
    view,
    suggest,
    /** Test/inspection hook: direct session state access. */
    peek: (session: string): GameState => get(session).state,
  };
}

export type RiftboundBridgeAdapter = ReturnType<typeof riftboundAdapter>;

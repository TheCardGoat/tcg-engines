import { deckOrderOptions } from "./deck-order-choice.ts";
import { readyResourcePermissions, playPermission } from "./play-permissions.ts";
import {
  getDefinition,
  effectiveAttack,
  effectiveDefense,
  activeStaticAbilities,
} from "./state.ts";
import { opponentOf } from "./types.ts";
import type { MatchState, PlayerId, RuntimeCard } from "./types.ts";

/** Viewer-safe card projection: hidden information is stripped (rule 400.2). */
export interface ProjectedCard {
  readonly instanceId: string;
  readonly zone: RuntimeCard["zone"];
  readonly controller: PlayerId;
  readonly owner: PlayerId;
  readonly ready: boolean;
  readonly exhausted: boolean;
  readonly distracted?: boolean;
  readonly faceDown: boolean;
  readonly definitionId: string | null;
  readonly name: string | null;
  readonly clashDamage: number;
  readonly phaseDamage: number;
  /** Public counters are visible only with the card face. */
  readonly counters?: Readonly<Record<string, number>>;
  readonly attachedTo?: string;
  readonly setOnTurn?: number;
  /** Current public stats; hidden cards expose no characteristics. */
  readonly attack?: number;
  readonly defense?: number;
}

export interface ProjectedState {
  readonly mulligan: {
    readonly declarations: Readonly<MatchState["mulliganDeclarations"]>;
    readonly pendingSelections: readonly PlayerId[];
    /** Only this viewer's submitted selection, never their opponent's. */
    readonly selectedCardIds: readonly string[] | null;
    readonly resolved: boolean;
  };
  readonly id: string;
  readonly cards: readonly ProjectedCard[];
  readonly damageEvents: readonly {
    readonly sequence: number;
    readonly targetId: string;
    readonly amount: number;
  }[];
  /** Recent public counter transfers, identified by engine log sequence. */
  readonly counterMoves: readonly {
    readonly sequence: number;
    readonly kind: string;
    readonly amount: number;
    readonly fromId: string;
    readonly toId: string;
  }[];
  readonly players: Record<
    PlayerId,
    {
      readonly name: string;
      readonly health: number;
      readonly maxHealth: number;
      readonly handSize: number;
      readonly deckSize: number;
      /** Rule 103.5 - one mulligan per player; setup prompts read this. */
      readonly hasMulliganed: boolean;
    }
  >;
  readonly activePlayer: PlayerId;
  readonly turnNumber: number;
  readonly phase: MatchState["phase"];
  readonly portalOpen: boolean;
  readonly pendingChoices: MatchState["pendingChoices"];
  /** Public pacing only; the other seat never receives private choice contents. */
  readonly pendingChoicePlayerId?: PlayerId;
  /** Set while the first pending choice is an ordering batch owned by this seat. */
  readonly pendingOrderingPlayer?: PlayerId;
  readonly playPermissions: MatchState["playPermissions"];
  /** Rule 114.1 - the open window and queued Standby objects are public. */
  readonly responseWindow: MatchState["responseWindow"];
  readonly standby: readonly {
    readonly id: string;
    readonly controller: PlayerId;
    readonly cardId: string | null;
    readonly trapActivation?: boolean;
  }[];
  readonly clash: {
    readonly attackerId: string;
    readonly targetId: string;
    readonly step: string;
    readonly obstructors: readonly string[];
  } | null;
}

/**
 * A projection viewer: either a seat, or the spectator pseudo-viewer that
 * sees only public information (rule 400.2 — spectators own no cards).
 */
export type ProjectionViewer = PlayerId | "spectator";

function isVisibleTo(
  viewer: ProjectionViewer,
  card: RuntimeCard,
  visibleDeckTopIds: ReadonlySet<string>,
): boolean {
  if (card.zone === "deck") return visibleDeckTopIds.has(card.instanceId);
  if (viewer === "spectator") return !card.faceDown && card.zone !== "hand";
  if (card.faceDown) return card.owner === viewer;
  if (card.zone === "hand") return card.owner === viewer;
  return true;
}

export function projectState(state: MatchState, viewer: ProjectionViewer): ProjectedState {
  const visibleDeckTopIds = new Set<string>();
  if (viewer !== "spectator") {
    for (const choice of state.pendingChoices) {
      if (choice.playerId !== viewer) continue;
      for (const { effect } of deckOrderOptions(choice))
        for (const id of [...effect.remaining, ...effect.top, ...effect.bottom])
          visibleDeckTopIds.add(id);
    }
  }
  for (const { source, ability } of activeStaticAbilities(state)) {
    if (source.controller === viewer && ability.lookAtTopDeckCard) {
      const own = state.deckOrder[viewer][0];
      if (own) visibleDeckTopIds.add(own);
    }
    if (ability.revealOpposingDeckTop) {
      const top = state.deckOrder[opponentOf(source.controller)][0];
      if (top) visibleDeckTopIds.add(top);
    }
  }
  // A native search grants its acting player access to the offered cards only.
  // Do not expose the rest of the deck, its order, or candidates to other viewers.
  for (const choice of state.pendingChoices) {
    if (choice.playerId !== viewer) continue;
    if (choice.kind === "target") {
      for (const id of choice.candidates) visibleDeckTopIds.add(id);
    } else if (choice.kind === "modal") {
      for (const option of choice.options) {
        const selection = option.effects.find((effect) => effect.type === "selectCards");
        const id = selection?.selected?.at(-1);
        if (id) visibleDeckTopIds.add(id);
      }
    }
  }
  const oblivionIndex = { "player-one": 0, "player-two": 0 };
  const orderedCards = Object.values(state.cards)
    .filter((card) => !card.copyCeased && !card.copyProposed)
    .map((card) =>
      card.zone === "oblivion"
        ? state.cards[state.oblivionOrder[card.owner][oblivionIndex[card.owner]++]]
        : card,
    );
  // Native selectCards options authorize this chooser to inspect these exact cards.
  // Do not expose the remainder of a deck/hand, or another seat's private choices.
  const choiceVisibleIds = new Set(
    state.pendingChoices.flatMap((choice) =>
      choice.playerId === viewer && choice.kind === "modal"
        ? choice.options.flatMap((option) =>
            option.effects.flatMap((effect) =>
              effect.type === "selectCards" && effect.selected?.length
                ? [effect.selected[effect.selected.length - 1]]
                : [],
            ),
          )
        : [],
    ),
  );
  // Public reveal access is independent of private choice ownership (703.8a/d).
  const publicRevealIds = new Set(
    state.pendingChoices.flatMap((choice) =>
      [
        ...(choice.publicReveals ?? []),
        ...(choice.continuations ?? []).flatMap((c) => c.context.publicReveals ?? []),
      ]
        .filter((ref) => {
          const card = state.cards[ref.cardId];
          return (
            card &&
            card.zone === ref.zone &&
            (card.objectVersion ?? 0) === ref.objectVersion &&
            (card.revealVersion ?? 0) === ref.revealVersion
          );
        })
        .map((ref) => ref.cardId),
    ),
  );
  const cards = orderedCards.map((card): ProjectedCard => {
    const visible =
      publicRevealIds.has(card.instanceId) ||
      choiceVisibleIds.has(card.instanceId) ||
      isVisibleTo(viewer, card, visibleDeckTopIds);
    const definition = visible ? getDefinition(state, card.instanceId) : null;
    return {
      instanceId: card.instanceId,
      zone: card.zone,
      controller: card.controller,
      owner: card.owner,
      ready: card.ready,
      exhausted: card.exhausted ?? false,
      ...(card.distracted ? { distracted: true } : {}),
      faceDown: card.faceDown,
      definitionId: definition?.id ?? null,
      name: definition?.name ?? null,
      clashDamage: card.clashDamage,
      phaseDamage: card.phaseDamage,
      ...(visible ? { counters: { ...card.counters } } : {}),
      attachedTo: card.attachedTo,
      ...(visible && card.setOnTurn !== undefined ? { setOnTurn: card.setOnTurn } : {}),
      ...(visible && (definition?.cardType === "clash" || definition?.cardType === "contender")
        ? {
            attack: effectiveAttack(state, card.instanceId),
            defense: effectiveDefense(state, card.instanceId),
          }
        : {}),
    };
  });
  const players = Object.fromEntries(
    (["player-one", "player-two"] as const).map((playerId) => {
      const player = state.players[playerId];
      return [
        playerId,
        {
          name: player.name,
          health: player.health,
          maxHealth: player.maxHealth,
          handSize: Object.values(state.cards).filter(
            (card) => card.controller === playerId && card.zone === "hand",
          ).length,
          deckSize: state.deckOrder[playerId].length,
          hasMulliganed: player.hasMulliganed,
        },
      ];
    }),
  ) as ProjectedState["players"];
  return {
    mulligan: {
      declarations: { ...state.mulliganDeclarations },
      pendingSelections: (["player-one", "player-two"] as const).filter(
        (playerId) =>
          !state.mulligansResolved &&
          state.mulliganDeclarations[playerId] === true &&
          state.mulliganSelections[playerId] === undefined,
      ),
      selectedCardIds: viewer !== "spectator" ? (state.mulliganSelections[viewer] ?? null) : null,
      resolved: state.mulligansResolved,
    },
    id: state.id,
    cards,
    damageEvents: state.moveLog
      .filter((entry) => entry.public && entry.damage)
      .slice(-24)
      .flatMap((entry) =>
        entry.damage &&
        cards.some(
          (card) =>
            card.instanceId === entry.damage?.targetId && !card.faceDown && card.definitionId,
        )
          ? [{ sequence: entry.sequence, ...entry.damage }]
          : [],
      ),
    counterMoves: state.moveLog
      .filter((entry) => entry.public && entry.counterMove !== undefined)
      .slice(-24)
      .flatMap((entry) =>
        entry.counterMove ? [{ sequence: entry.sequence, ...entry.counterMove }] : [],
      ),
    players,
    activePlayer: state.activePlayer,
    turnNumber: state.turnNumber,
    phase: state.phase,
    portalOpen: state.portalOpen,
    pendingChoicePlayerId: state.pendingChoices[0]?.playerId,
    // Ordering choices resolve strictly in queue order; a seat only ever sees
    // its own next batch, and the first one gates the other seat to waiting.
    pendingChoices: state.pendingChoices.filter(
      (choice, index) => choice.playerId === viewer && (choice.kind !== "ordering" || index === 0),
    ),
    ...(state.pendingChoices[0]?.kind === "ordering"
      ? { pendingOrderingPlayer: state.pendingChoices[0].playerId }
      : {}),
    playPermissions: [
      ...(viewer === "player-one" || viewer === "player-two"
        ? readyResourcePermissions(state, viewer)
        : []),
      ...state.playPermissions.filter(
        (permission) =>
          permission.playerId === viewer &&
          playPermission(state, permission.cardId, permission.playerId) === permission,
      ),
    ],
    responseWindow: state.responseWindow,
    standby: state.standby.map((item) => ({
      id: item.id,
      controller: item.controller,
      ...(item.trapActivation !== undefined ? { trapActivation: item.trapActivation } : {}),
      // Face-down Trap/Ambush activations keep their identity hidden.
      cardId:
        item.cardId && isVisibleTo(viewer, state.cards[item.cardId], visibleDeckTopIds)
          ? item.cardId
          : null,
    })),
    clash: state.clash
      ? {
          attackerId: state.clash.attackerId,
          targetId: state.clash.targetId,
          step: state.clash.step,
          obstructors: [...state.clash.obstructors],
        }
      : null,
  };
}

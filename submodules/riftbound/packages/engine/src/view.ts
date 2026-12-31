import { tournamentRoundCycle } from "./round-cycle.ts";
import { activatedAbilities } from "./abilities.ts";
import type { GameState, PlayerId } from "./types.ts";
import { concealsChampionSleeve, victoryScore } from "./queries.ts";
import { priorityPreferences } from "./priority.ts";
/** Explicit allowlist: never serialize authoritative state directly to a player. */
export function projectGame(state: GameState, viewer?: PlayerId) {
  const players = Object.fromEntries(
    (["p1", "p2"] as const).map((player) => {
      const p = state.players[player];
      const champion = p.chosenChampion && state.cards[p.chosenChampion];
      return [
        player,
        {
          ...(viewer === player && p.collection && { collection: [...p.collection] }),
          sideboard: viewer === player ? [...(p.sideboard ?? [])] : undefined,
          additionalLegends: viewer === player ? [...(p.additionalLegends ?? [])] : undefined,
          points: p.points,
          xp: p.xp ?? 0,
          xpGainedThisTurn: p.xpGainedThisTurn ?? 0,
          holdPointsThisTurn: p.holdPointsThisTurn ?? 0,
          conqueredThisTurn: [...(p.conqueredThisTurn ?? [])],
          playedTags: [...(p.playedTags ?? [])],
          finalizedSpells: structuredClone(p.finalizedSpells ?? []),
          finalizedKinds: [...(p.finalizedKinds ?? [])],
          nonTokenGearPlayedThisTurn: p.nonTokenGearPlayedThisTurn ?? 0,
          discardedThisTurn: p.discardedThisTurn ?? 0,
          skipConquerPoints: structuredClone(p.skipConquerPoints ?? []),
          burnedThisTurn: p.burnedThisTurn ?? 0,
          cardsDrawnThisTurn: p.cardsDrawnThisTurn ?? 0,
          unitsDiedThisTurn: p.unitsDiedThisTurn ?? 0,
          unitsOrGearDiedThisTurn: p.unitsOrGearDiedThisTurn ?? 0,
          ...(p.gearDiedThisTurn && { gearDiedThisTurn: p.gearDiedThisTurn }),
          ...(p.tokensDiedThisTurn && { tokensDiedThisTurn: p.tokensDiedThisTurn }),
          unitsDiedInBeginningThisTurn: p.unitsDiedInBeginningThisTurn ?? 0,
          powerSpentThisTurn: p.powerSpentThisTurn ?? 0,
          maximumSpellEnergySpentThisTurn: p.maximumSpellEnergySpentThisTurn ?? 0,
          enemyTargetsThisTurn: p.enemyTargetsThisTurn ?? 0,
          enemyUnitTargetsThisTurn: p.enemyUnitTargetsThisTurn ?? 0,
          friendlySpellTargetLocations: [...(p.friendlySpellTargetLocations ?? [])],
          unitOrGearFinalizationLocations: [...(p.unitOrGearFinalizationLocations ?? [])],
          unitOrGearPlayLocations: [...(p.unitOrGearPlayLocations ?? [])],
          nonTokenUnitPlayLocations: [...(p.nonTokenUnitPlayLocations ?? [])],
          chosenChampion:
            champion &&
            !p.championSleeveRemoved &&
            champion.zone !== "removed" &&
            !concealsChampionSleeve(champion.zone)
              ? champion.id
              : undefined,
          energy: p.energy,
          spellEnergy: p.spellEnergy,
          showdownEnergy: p.showdownEnergy ?? 0,
          spellPower: { ...p.spellPower },
          unitEnergy: p.unitEnergy ?? 0,
          gearPower: { ...p.gearPower },
          permanentPlayPower: { ...p.permanentPlayPower },
          enterReady: p.enterReady,
          enterReadyThisTurn: p.enterReadyThisTurn ?? false,
          buffBonus: p.buffBonus ?? 0,
          nextSpellRepeat: p.nextSpellRepeat ?? 0,
          nextCardDiscounts: structuredClone(p.nextCardDiscounts ?? []),
          gearAbilitiesFinalizedThisTurn: p.gearAbilitiesFinalizedThisTurn ?? 0,
          nextSpellDiscount: p.nextSpellDiscount ?? 0,
          nonTokenUnitCostIncrease: p.nonTokenUnitCostIncrease ?? 0,
          nextSpellDamage: p.nextSpellDamage ?? 0,
          cannotPlay: p.cannotPlay ?? false,
          cannotPlaySpells: p.cannotPlaySpells ?? false,
          freeHide: p.freeHide ?? false,
          playAllowances: structuredClone(p.playAllowances ?? []),
          power: { ...p.power },
          deckCount: p.deck.length,
          runeDeckCount: p.runeDeck.length,
          handCount: p.hand.length,
          hand:
            viewer === player ? p.hand.map((id) => structuredClone(state.cards[id])) : undefined,
        },
      ];
    }),
  );
  const publicCards = Object.values(state.cards).filter(
    (card) => !["deck", "runeDeck", "hand", "hidden", "removed"].includes(card.zone),
  );
  const hidden = Object.values(state.cards)
    .filter((card) => card.zone === "hidden")
    .map((card) =>
      state.winner ||
      viewer === card.controller ||
      (viewer && state.players[viewer].visibleHiddenOf?.includes(card.controller))
        ? structuredClone(card)
        : {
            owner: card.owner,
            controller: card.controller,
            location: card.location,
            zone: "hidden" as const,
          },
    );
  return {
    priorityPreferences: viewer ? priorityPreferences(state, viewer) : undefined,
    roundEnd: state.roundEnd
      ? {
          ...structuredClone(state.roundEnd),
          stage: state.roundEnd.reached
            ? "complete"
            : state.roundEnd.remainingTurns >= state.roundEnd.totalTurns
              ? "finishingTurn"
              : "additionalTurns",
          additionalTurnLimit: state.roundEnd.totalTurns - 1,
          additionalTurn: Math.min(
            state.roundEnd.totalTurns - 1,
            Math.max(0, state.roundEnd.totalTurns - state.roundEnd.remainingTurns),
          ),
        }
      : undefined,
    winOnNextPoint: !!state.winOnNextPoint,
    phase: state.phase,
    startPhase: state.startPhase,
    turn: state.turn,
    roundCycle: tournamentRoundCycle(state),
    turnPlayer: state.turnPlayer,
    additionalTurns: [...(state.additionalTurns ?? [])],
    resumeTurn: state.resumeTurn,
    priority: state.priority,
    winner: state.winner,
    victoryScore: victoryScore(state),
    preventEffectDamage: state.preventEffectDamage ?? false,
    delayedTriggers: structuredClone(state.delayedTriggers ?? []),
    chosenTriggerModes: structuredClone(state.chosenTriggerModes ?? []),
    linkedBanishments: (state.linkedBanishments ?? []).map((link) => ({
      source: { ...link.source },
      key: link.key,
      cards: link.cards
        .filter(
          (ref) =>
            state.cards[ref.id]?.zone === "banished" && state.cards[ref.id].version === ref.version,
        )
        .map((ref) => ({ ...ref })),
    })),
    players,
    cards: publicCards.map((card) => ({
      ...structuredClone(card),
      activatedAbilities: structuredClone(activatedAbilities(state, card)),
    })),
    hidden,
    battlefields: structuredClone(state.battlefields),
    showdown: structuredClone(state.showdown),
    chain: structuredClone(state.chain),
    pendingPlays: (state.pendingPlays ?? []).map(
      ({
        id,
        controller,
        card,
        ignoreCost,
        energyDiscount,
        cost,
        location,
        locationRequirements,
        recycleAfter,
        banishAfter,
        spellReplay,
      }) => ({
        id,
        controller,
        card,
        ignoreCost,
        recycleAfter,
        banishAfter,
        spellReplay,
        energyDiscount,
        cost: structuredClone(cost),
        location,
        locationRequirements: structuredClone(locationRequirements ?? []),
      }),
    ),
    prompt:
      state.prompt?.player === viewer
        ? structuredClone(state.prompt)
        : state.prompt
          ? {
              type:
                state.prompt.type === "inspectReplacement"
                  ? !state.resolution?.inspection ||
                    state.resolution.inspection.continuation.type === "predict"
                    ? "cards"
                    : "inspectDeck"
                  : state.prompt.type,
              player: state.prompt.player,
            }
          : undefined,
    choiceCards:
      state.prompt?.type === "inspectReplacement" && state.prompt.player === viewer
        ? (state.resolution?.inspection?.continuation.cards ?? state.prompt.cards).map((id) =>
            structuredClone(state.cards[id]),
          )
        : state.prompt &&
            state.prompt.player === viewer &&
            (state.prompt.type === "selectCards" ||
              state.prompt.type === "inspectDeck" ||
              (state.prompt.type === "cards" && state.prompt.reason === "predict"))
          ? (state.prompt.type === "inspectDeck" ? state.prompt.cards : state.prompt.options).map(
              (id) => structuredClone(state.cards[id]),
            )
          : undefined,
    events: structuredClone(state.events),
    /** The acting player sees their entries' private variant; everyone else — the
     * opponent and any spectator — sees only the spectator-safe public variant. */
    moveLog: (state.moveLog ?? []).map((moveEntry) =>
      viewer === moveEntry.player
        ? structuredClone(moveEntry)
        : { ...structuredClone(moveEntry), private: undefined },
    ),
  };
}

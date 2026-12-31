import {
  deckCards,
  unitRuleActive,
  baseFor,
  activeTitle,
  deployed,
  getDefinition,
  effectiveKeywords,
  effectivePower,
  effectiveHp,
  effectiveTraits,
  isUnitInPlay,
} from "./state.ts";
import { resourceCards, hiddenResourceId } from "./resources.ts";
import type { MatchState, PlayerId } from "./types.ts";

export interface ProjectedCard {
  readonly instanceId: string;
  readonly definitionId: string | null;
  readonly title: string | null;
  readonly controller: PlayerId;
  readonly zone: string;
  readonly exhausted: boolean;
  readonly damage: number;
  readonly shield: number;
  readonly experience: number;
  readonly keywords: readonly string[];
  readonly power: number | null;
  readonly hp: number | null;
  readonly traits: readonly string[];
}

export interface ProjectedState {
  readonly id: string;
  readonly viewer: PlayerId;
  readonly activePlayer: PlayerId;
  readonly phase: MatchState["phase"];
  readonly setupStep?: MatchState["setupStep"];
  readonly round: number;
  readonly winner?: MatchState["winner"];
  readonly initiativeTakenBy?: PlayerId;
  readonly choice?: {
    readonly id: string;
    readonly prompt: string;
    readonly inspected?: readonly string[];
    readonly options: readonly { id: string; label: string }[];
  };
  readonly cards: readonly ProjectedCard[];
  readonly pendingChoiceCount: number;
  readonly publicLog: MatchState["moveLog"];
}

function canSeeCard(viewer: PlayerId, zone: string, controller: PlayerId): boolean {
  if (zone === "deck") return false;
  if (zone === "hand" || zone === "resource") return viewer === controller;
  return true;
}

export function projectState(state: MatchState, viewer: PlayerId): ProjectedState {
  const slots = new Map<string, number>();
  const base = baseFor(state, viewer);
  const top =
    base && unitRuleActive(state, base, "lookAtTop") ? deckCards(state, viewer)[0] : undefined;
  const choice = state.pendingChoices[0];
  return {
    id: state.id,
    viewer,
    activePlayer: state.activePlayer,
    phase: state.phase,
    ...(state.phase === "setup" && { setupStep: state.setupStep }),
    round: state.round ?? 1,
    winner: state.winner,
    initiativeTakenBy: state.initiativeTakenBy,
    ...(choice?.playerId === viewer && {
      choice: {
        id: choice.id,
        prompt: choice.prompt,
        ...(choice.inspected && { inspected: choice.inspected }),
        options: choice.options.map(({ id, label }) => ({ id, label })),
      },
    }),
    cards: [
      ...Object.values(state.cards).filter((c) => c.zone !== "resource"),
      ...resourceCards(state, "player-one"),
      ...resourceCards(state, "player-two"),
    ].map((card) => {
      const visible =
        (choice?.playerId === viewer && choice.inspected?.includes(card.instanceId)) ||
        top === card ||
        canSeeCard(viewer, card.zone, card.controller);
      const definition = visible ? getDefinition(state, card.instanceId) : null;
      const unit = visible && isUnitInPlay(state, card);
      const section = card.controller + "-" + card.zone;
      const slot = slots.get(section) ?? 0;
      if (!visible) slots.set(section, slot + 1);
      return {
        instanceId: visible
          ? card.instanceId
          : card.zone === "resource"
            ? hiddenResourceId(card.controller, slot)
            : "hidden-" + section + "-" + slot,
        definitionId: visible ? card.definitionId : null,
        title: visible ? activeTitle(state, card) : null,
        controller: card.controller,
        zone: card.zone,
        exhausted: card.exhausted,
        damage: visible ? card.damage : 0,
        shield: visible ? card.shield : 0,
        experience: visible ? card.experience : 0,
        keywords:
          visible && (definition?.cardType !== "leader" || deployed(card))
            ? effectiveKeywords(state, card)
            : [],
        power: unit ? effectivePower(state, card) : null,
        hp: unit ? effectiveHp(state, card) : null,
        traits: visible ? effectiveTraits(state, card) : [],
      };
    }),
    pendingChoiceCount: state.pendingChoices.filter((choice) => choice.playerId === viewer).length,
    publicLog: state.moveLog.filter((entry) => entry.public),
  };
}

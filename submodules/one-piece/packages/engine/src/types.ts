import type { ReplacementProcess } from "./effects/replacement-process.ts";
import type { Patch } from "immer";
import type {
  Action,
  Cost,
  Duration,
  EffectTrigger,
  Keyword,
  OPAttribute,
  EffectBlock,
  ReplacementEffect,
} from "@tcg/op-types";

export interface ReplacementSelection {
  id: string;
  sourceInstanceId: string;
  replacementEffectIndex: number;
  replacementEffectKey: string;
  replacementAction: Action;
  replacementTargetIds: string[];
}

export type MatchSeat = "north" | "south";
export type Viewer = MatchSeat | "judge" | "spectator";
export type MatchStatus = "setup" | "active" | "finished";

/**
 * Why a finished match ended. `null` while the match is still ongoing.
 *
 * - `leaderDamage`: a Leader took damage while its controller had 0 Life
 *   (1-2-1-1-1, judged by rule processing 1-2-2/9-2-1-1).
 * - `emptyDeck`: a player's deck reached 0 cards (1-2-1-1-2, judged by rule
 *   processing 1-2-2/9-2-1-2).
 * - `concession`: a player conceded (1-2-3); never produced by card effects
 *   and never replaceable (1-2-4).
 * - `effectWin`: a card effect declared its controller the winner (1-2-5),
 *   including replacement effects that turn a defeat into a win.
 * - `judgeDecision`: the judge declared the winner out of band.
 * - `draw`: the game is a draw (11-1); `winner` stays `null`.
 */
export type MatchFinishReason =
  | "leaderDamage"
  | "emptyDeck"
  | "concession"
  | "effectWin"
  | "judgeDecision"
  | "draw";
/**
 * Turn and match phases. `"battle"` is an explicit phase nested inside the
 * turn player's Main Phase: it is entered when an attack is declared
 * (`state.battle` becomes non-null) and left when the battle finishes, which
 * restores `"main"`. The battle step machine lives on `BattleState.step`.
 * Main-phase-only commands (playCard, attachDon, declareAttack,
 * activateEffect) are therefore illegal during battle by phase construction,
 * not by a separately remembered `state.battle === null` guard.
 */
export type MatchPhase =
  | "setup"
  | "refresh"
  | "draw"
  | "don"
  | "main"
  | "battle"
  | "end"
  | "finished";
export type CardZone =
  | "leader"
  | "deck"
  | "hand"
  | "life"
  | "character"
  | "stage"
  | "trash"
  | "resolution";
export type JoKenPoChoice = "rock" | "paper" | "scissors";
export type PromptKind = "choice" | "judge";
export type ChoiceKind =
  | "selectTargets"
  | "selectCards"
  | "orderCards"
  | "confirm"
  | "costPayment"
  | "chooseOption"
  | "chooseNumber";
export type EngineActor = MatchSeat | "judge" | "system";
export type LogVisibility = "public" | "private" | "judge";
export type ResolutionStatus = "idle" | "running" | "waitingForPrompt";

export interface ReturnToDeckOwnerGroup {
  owner: MatchSeat;
  targetIds: string[];
}

export interface ReturnToDeckContinuation {
  removalCostPaymentId?: string;
  owner: MatchSeat;
  allTargetIds: string[];
  publicTargetIds: string[];
  orderedTargetIds: string[];
  remainingOwnerGroups: ReturnToDeckOwnerGroup[];
  orderResolved: boolean;
  finalizeOwnerGroup: boolean;
}

export interface CostPaymentProgress {
  /** A prior printed cost could only be paid in part; the effect body must not resolve. */
  incomplete: boolean;
  sourceZoneChangeCounter?: number;
  /** Current reduced payment, without changing the captured printed requirements. */
  adjustedCost?: Cost | null;
}

export interface RestCostProcess {
  continuation: Extract<ResolutionItem, { kind: "effectBlock" }>;
  block: EffectBlock;
  entries: Array<
    | { kind: "card"; instanceId: string; zone: CardZone; zoneChangeCounter: number }
    | { kind: "don"; token: string; seat: MatchSeat }
  >;
  index: number;
  incomplete: boolean;
  donProcessId?: string;
}

export interface EffectBlockContinuation {
  sourceInstanceId: string;
  controller: MatchSeat;
  trigger: EffectTrigger;
  blockIndex: number;
  /** Requirements captured when activation starts; survives payment and area changes. */
  activatedBlock?: EffectBlock;
  orderedCostPayments?: boolean;
  paidCostCount?: number;
  costPaymentProgress?: CostPaymentProgress;
  selectedAlternativeCostIndex?: number;
  trashHandIds?: string[];
  costPaymentIds?: string[];
  costPaymentIdsByType?: {
    giveDon?: string[];
    giveDonSources?: string[];
    restDon?: string[];
    returnDonSources?: string[];
    restCardsSources?: string[];
    restCards?: string[];
    returnCharacter?: string[];
  };
  costsPaid?: boolean;
  confirmed?: boolean;
  triggerEvent?: {
    baseCostAtActivation?: number;
    instanceId: string;
    lifeCountAfterRemoval?: number;
    battlePowerCompared?: boolean;
    targetZoneChangeCounter?: number;
    instanceController?: MatchSeat;
    effectController: MatchSeat;
    koCause?: "battle" | "effect";
    koBasePower?: number;
    koKeywords?: Keyword[];
    koAttributes?: string[];
    attachedDon?: number;
    targetInstanceId?: string;
    amount?: number;
    sourceInstanceId?: string;
    sourceFromZone?: CardZone;
    toZone?: CardZone;
  };
}

export interface MatchPlayerConfig {
  leaderCardId: string;
  mainDeck: string[];
  playerName?: string;
  donDeckCount?: number;
}

export interface MatchConfig {
  firstPlayer: MatchSeat;
  players: Record<MatchSeat, MatchPlayerConfig>;
  judgeFallback?: boolean;
  seed?: number | string;
  shuffleDecks?: boolean;
  skipFirstTurnDraw?: boolean;
  openingHandSize?: number;
  maxCharacterSlots?: number;
}

export interface CardInstance {
  instanceId: string;
  cardId: string;
  owner: MatchSeat;
  controller: MatchSeat;
  zone: CardZone;
  zoneIndex: number;
  zoneChangeCounter: number;
  rested: boolean;
  attachedDon: number;
  playedOnTurn: number | null;
  faceUp: boolean;
  publicKnowledge: boolean;
  usedEffectKeys: string[];
  battledOpponentCharacterOnTurn: number | null;
}

export interface ModifierState {
  id: string;
  sourceInstanceId: string | null;
  targetId: string;
  // 4-9-2-1: "basePower" modifiers set a card's base power to an absolute
  // value; competing set values resolve to the highest rather than summing
  // like additive "power" modifiers. Base cost follows the same highest-setting rule.
  type:
    | "lifeValue"
    | "power"
    | "basePower"
    | "baseCost"
    | "cost"
    | "setCost"
    | "keyword"
    | "flag"
    | "attackRestriction"
    | "attribute"
    | "activationRequirements";
  value?: number;
  /** Physical object to which a base-cost setting was applied. */
  baseCostTargetGeneration?: number;
  /** Physical DON generation for a restriction while it remains in the cost area. */
  donIdentity?: string;
  keyword?: Keyword;
  attribute?: OPAttribute;
  flag?:
    | "cannotAttack"
    | "attackHandTrashCost"
    | "cannotBeKO"
    | "cannotBeRemoved"
    | "cannotAddLifeToHandByOwnEffect"
    | "cannotActivate"
    | "canAttackActive"
    | "cannotBeRested"
    | "freeze"
    | "freezeDon"
    | "battleKoReplacement"
    | "effectsNegated"
    | "cannotPlay"
    | "cannotDrawByOwnEffects"
    | "cannotSetDonActiveByCharacterEffects";
  activationRequirements?: {
    effectTypes?: EffectTrigger[];
    costs?: import("@tcg/op-types").Cost[];
    conditions?: import("@tcg/op-types").Condition[];
    targetZoneChangeCounter: number;
  };
  negatedEffectTypes?: EffectTrigger[];
  playerScope?: boolean;
  koRestriction?: "inBattle" | "byEffect";
  koByPlayer?: "self" | "opponent";
  koByFilters?: import("@tcg/op-types").TargetFilter[];
  duration: Duration | "unsupported";
  expiresAtTurn: number | null;
  createdBySeat?: MatchSeat;
  expiresAtBattleId: string | null;
  expiresOnTurnStartOfSeat: MatchSeat | null;
  nextPaidPlay?: { controller: MatchSeat; target: import("@tcg/op-types").Target };
  attackRestriction?: "mustAttack" | "cannotAttack" | "cannotAttackOtherThan";
  attackTargetFilters?: import("@tcg/op-types").TargetFilter[];
  playRestrictionFilters?: import("@tcg/op-types").TargetFilter[];
  playRestrictionSourceZones?: CardZone[];
  playRestrictionOrigin?: "command" | "effect";
}

export interface PromptOption {
  id: string;
  label: string;
  value: string;
  targetId?: string;
  enabled?: boolean;
}

// What remains of an effect-driven play once the 3-7-6-1 replacement choice
// trash resolved and the played Character entered the freed slot.
export type EffectPlayReplacementContinuation =
  | {
      kind: "groupedPlay";
      action: Extract<Action, { action: "playGrouped" }>;
      remainingIds: string[];
      playedCards: Array<{ instanceId: string; zoneChangeCounter: number }>;
      activeId: string;
    }
  | {
      kind: "playAction";
      action: Extract<Action, { action: "play" }>;
      remainingIds: string[];
      playedIds: string[];
      previousActionTargetIds?: string[];
    }
  | {
      kind: "searchPlay";
      action: Extract<Action, { action: "search" }>;
      lookedIds: string[];
      playedIds: string[];
      remainingIds: string[];
      sourceCardId: string | null;
    }
  | {
      kind: "revealFromLifePlay";
      action: Extract<Action, { action: "revealFromLife" }>;
    }
  | {
      kind: "playThisCard";
    }
  | {
      kind: "playCardCost";
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      selectedIds: string[];
      trashHandIds?: string[];
      costPaymentIdsByType?: {
        giveDon?: string[];
        giveDonSources?: string[];
        restDon?: string[];
        returnDonSources?: string[];
        restCardsSources?: string[];
        restCards?: string[];
        returnCharacter?: string[];
      };
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
        targetInstanceId?: string;
        amount?: number;
        sourceInstanceId?: string;
        sourceFromZone?: CardZone;
        toZone?: CardZone;
      };
    };

export interface LifeReplacementMovedCard {
  instanceId: string;
  zoneChangeCounter: number;
  owner: MatchSeat;
  destinationSeat: MatchSeat;
}

export interface LifeReplacementOrderGroup {
  owner: MatchSeat;
  destinationSeat: MatchSeat;
  cards: Array<{ instanceId: string; zoneChangeCounter: number }>;
}

export interface SimultaneousStateChangeProcess {
  donProcessId?: string;
  effectTriggerEvent?: EffectBlockContinuation["triggerEvent"];
  sourceInstanceId: string;
  controller: MatchSeat;
  action: Extract<Action, { action: "simultaneousStateChange" }>;
  groups: Array<{
    index: number;
    chooser: MatchSeat;
    candidateIds: string[];
    minimum: number;
    maximum: number;
    selectedIds?: string[];
  }>;
  snapshots: Record<
    string,
    {
      zoneChangeCounter: number;
      zone: CardZone | "costArea";
      canRest: boolean;
      canActivate?: boolean;
      donSeat?: MatchSeat;
      cost: number;
      power: number;
    }
  >;
  winners?: Array<{ id: string; rested: boolean; replaced?: boolean }>;
  replacementIndex: number;
}

export type DonIdentityLocation =
  | { seat: MatchSeat; area: "active" | "rested" }
  | { attachedTo: string };
export interface DonTransferProcess {
  controller: MatchSeat;
  sourceInstanceId: string;
  moves: Array<{
    from: DonIdentityLocation;
    to: DonIdentityLocation;
    count: number;
    candidates: string[];
    selected?: string[];
  }>;
  afterActions?: Action[];
  effectTriggerEvent?: EffectBlockContinuation["triggerEvent"];
}

export type DonPaymentCommand = Extract<
  GameCommand,
  { type: "playCard" | "attachDon" | "resolvePrompt" }
>;

export type PromptResolutionContext =
  | {
      intent: "commandDonPayment";
      controller: MatchSeat;
      command: DonPaymentCommand;
      amount: number;
      candidateIds: string[];
      objectId: string;
      objectGeneration: number;
      battleId?: string;
    }
  | { intent: "effectDonTransferSelection"; process: DonTransferProcess; index: number }
  | {
      intent: "effectCostDonIdentity";
      continuation: EffectBlockContinuation;
      amount: number;
      candidates: string[];
      paymentType: "restDon" | "giveDonSources";
    }
  | {
      intent: "effectSimultaneousStateSelection";
      process: SimultaneousStateChangeProcess;
      groupIndex: number;
    }
  | { intent: "startOfGameSearch"; controller: MatchSeat }
  | { intent: "startOfGameStage"; controller: MatchSeat; candidateIds: string[] }
  | { intent: "continuousCostOrder"; fingerprint: string; candidateIds: string[] }
  | { intent: "readyEffectOrder"; controller: MatchSeat; candidateIds: string[] }
  | { intent: "loopIterations" }
  | {
      intent: "battleAttackHandTrashCost";
      attackerId: string;
      targetId: string;
      controller: MatchSeat;
      amount: number;
      candidateIds: string[];
    }
  | {
      intent: "battleBlocker";
      battleId: string;
    }
  | {
      intent: "battleCounter";
      battleId: string;
    }
  | {
      intent: "damageReplacement";
      controller: MatchSeat;
      damageSourceInstanceId: string;
      damageController: MatchSeat;
      amount: number;
      battleId?: string;
    }
  | {
      intent: "battleKoReplacement";
      replacementChoices?: ReplacementSelection[];
      replacementRequired?: boolean;
      battleId: string;
      targetId: string;
      controller: MatchSeat;
      candidateIds: string[];
      sourceInstanceId?: string;
      replacementEffectIndex?: number;
      replacementEvent?: ReplacementEffect["replacedEvent"];
      replacementEffectKey?: string;
      replacementAction?: Action;
    }
  | {
      intent: "lifeTrigger";
      lifeCountAfterRemoval: number;
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: "trigger";
      damageKind: "battle";
      battleId: string;
      resume: "continueDamage" | "completeBattle";
    }
  | {
      intent: "lifeTrigger";
      lifeCountAfterRemoval: number;
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: "trigger";
      damageKind: "effect";
      damageSourceInstanceId: string;
      damageController: MatchSeat;
      damageTargetSeat: MatchSeat;
      damageRemaining: number;
    }
  | {
      intent: "effectOptional";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      trashHandIds?: string[];
      costPaymentIdsByType?: EffectBlockContinuation["costPaymentIdsByType"];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
        targetInstanceId?: string;
        amount?: number;
        sourceInstanceId?: string;
      };
    }
  | {
      intent: "effectAlternativeCost";
      sourceInstanceId: string;
      controller: MatchSeat;
      affordableIndexes: number[];
      continuation: EffectBlockContinuation;
    }
  | {
      intent: "effectActionOptional";
      sourceInstanceId: string;
      controller: MatchSeat;
      actions: Action[];
      previousActionTargetIds?: string[];
    }
  | {
      intent: "effectActionChoice";
      sourceInstanceId: string;
      controller: MatchSeat;
      options: Action[][];
      previousActionTargetIds?: string[];
    }
  | {
      intent: "effectKoReplacement";
      koCompletionId?: string;
      removalCostPaymentId?: string;
      replacementChoices?: ReplacementSelection[];
      replacementRequired?: boolean;
      targetId: string;
      controller: MatchSeat;
      replacementSourceInstanceId: string;
      replacementEffectIndex: number;
      replacementEvent: "ko" | "removeFromField";
      replacementEffectKey: string;
      replacementAction: Action;
      koSourceInstanceId: string;
      koController: MatchSeat;
      replacementTargetIds: string[];
      remainingTargetIds: string[];
    }
  | {
      intent: "effectRestReplacement";
      restCostProcess?: RestCostProcess;
      simultaneousStateChange?: SimultaneousStateChangeProcess;
      replacementChoices?: ReplacementSelection[];
      replacementRequired?: boolean;
      targetId: string;
      controller: MatchSeat;
      replacementSourceInstanceId: string;
      replacementEffectIndex: number;
      replacementEffectKey: string;
      replacementAction: Action;
      restSourceInstanceId: string;
      restController: MatchSeat;
      restAction: Extract<Action, { action: "rest" }>;
      remainingTargetIds: string[];
    }
  | {
      intent: "effectRemovalReplacement";
      movementCompletionId?: string;
      removalCostPaymentId?: string;
      replacementChoices?: ReplacementSelection[];
      replacementRequired?: boolean;
      targetId: string;
      controller: MatchSeat;
      replacementSourceInstanceId: string;
      replacementEffectIndex: number;
      replacementEvent: "removeFromField" | "leaveField";
      replacementEffectKey: string;
      replacementAction: Action;
      removalSourceInstanceId: string;
      removalController: MatchSeat;
      removalAction: Extract<
        Action,
        { action: "returnToHand" | "returnToDeck" | "trashFromField" | "addToLife" }
      >;
      remainingTargetIds: string[];
      skipRemovalReplacementIds?: string[];
      returnToDeckContinuation?: ReturnToDeckContinuation;
      returnCharacterCostContinuation?: EffectBlockContinuation;
    }
  | {
      intent: "effectGuessTopDeckCost";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "guessTopDeckCost" }>;
      revealedInstanceId: string;
      owner: MatchSeat;
    }
  | {
      intent: "effectMixedRestSelection";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "rest" }>;
      candidateIds: string[];
      requested: number;
    }
  | {
      intent: "effectRestDonForPowerCount";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "restDonForPower" }>;
      maximum: number;
    }
  | {
      intent: "effectCostGiveDon";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      candidateIds: string[];
      costPaymentIdsByType?: EffectBlockContinuation["costPaymentIdsByType"];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostTrashFromHand";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      cost: Extract<import("@tcg/op-types").Cost, { cost: "trashFromHand" }>;
      candidateIds: string[];
      costPaymentIds?: string[];
      costPaymentIdsByType?: EffectBlockContinuation["costPaymentIdsByType"];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
        targetInstanceId?: string;
        amount?: number;
        sourceInstanceId?: string;
        sourceFromZone?: CardZone;
        toZone?: CardZone;
      };
    }
  | {
      intent: "effectCostPlayCard" | "effectCostTrashCard";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      candidateIds: string[];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
        targetInstanceId?: string;
        amount?: number;
        sourceInstanceId?: string;
        sourceFromZone?: CardZone;
        toZone?: CardZone;
      };
    }
  | {
      intent: "effectCostReturnDon";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      candidateIds: string[];
      trashHandIds?: string[];
      costPaymentIdsByType?: EffectBlockContinuation["costPaymentIdsByType"];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostAddCharacterToLife" | "effectCostTurnLifeFaceUp";
      continuation: EffectBlockContinuation;
      candidateIds: string[];
      amount: number;
    }
  | {
      intent: "effectCostReturnCharacterToDeck";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      candidateIds: string[];
      trashHandIds?: string[];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostReturnCharacter";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      candidateIds: string[];
      costPaymentIdsByType?: EffectBlockContinuation["costPaymentIdsByType"];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostTrashLife";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostAddLifeToHand";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostReturnHandToDeck";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      candidateIds: string[];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostReturnTrashToDeck";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      candidateIds: string[];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostReturnThisAndHandToDeck";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      handAmount: number;
      candidateIds: string[];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostRestCards";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      candidateIds: string[];
      costPaymentIdsByType?: EffectBlockContinuation["costPaymentIdsByType"];
      costPaymentIds?: string[];
      trashHandIds?: string[];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostKoCharacter";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      candidateIds: string[];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostTrashCharacter";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      candidateIds: string[];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectCostRevealFromHand";
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      amount: number;
      candidateIds: string[];
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        effectController: MatchSeat;
      };
    }
  | {
      intent: "effectTargetSelection";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Action;
      groupedRemovalSelection?: {
        action: Extract<Action, { action: "ko" | "returnToDeck" | "returnToHand" }>;
        selectedGroups: string[][];
      };
      previousActionTargetIds?: string[];
      opaqueCandidateIds?: Record<string, string>;
    }
  | {
      intent: "effectTrashFromHandSelection";
      sourceInstanceId: string;
      controller: MatchSeat;
      seat: MatchSeat;
      action: Extract<Action, { action: "trashFromHand" }>;
      candidateIds: string[];
      opaqueCandidateIds?: Record<string, string>;
    }
  | {
      intent: "effectRevealFromLifeSelection";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "revealFromLife" }>;
    }
  | {
      intent: "effectSetPowerFromSource";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "setBasePowerFrom" }>;
      sourceCandidateIds: string[];
      previousActionTargetIds?: string[];
    }
  | {
      intent: "effectRevealFromHandSelection";
      sourceInstanceId: string;
      controller: MatchSeat;
      seat: MatchSeat;
      action: Extract<Action, { action: "revealFromHand" }>;
      candidateIds: string[];
      opaqueCandidateIds?: Record<string, string>;
    }
  | {
      intent: "effectPlaySelection";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "play" }>;
      candidateIds: string[];
      previousActionTargetIds?: string[];
    }
  | {
      intent: "effectGroupedPlaySelection";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "playGrouped" }>;
      candidateIds: string[];
      previousActionTargetIds?: string[];
    }
  | {
      intent: "effectGroupedPlayStateAssignment";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "playGrouped" }>;
      selectedIds: string[];
    }
  | {
      intent: "effectSearchLookCount";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "search" }>;
      maximum: number;
    }
  | {
      intent: "effectSearchSelection";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "search" }>;
      lookedIds: string[];
      eligibleIds: string[];
    }
  | {
      intent: "effectSearchRemainderOrder";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "search" }>;
      remainderIds: string[];
    }
  | {
      intent: "effectLifeReplacementOrder";
      groups: LifeReplacementOrderGroup[];
    }
  | {
      intent: "effectReturnToDeckOwnerOrder";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "returnToDeck" }>;
      targetIds: string[];
      continuation: ReturnToDeckContinuation;
    }
  | {
      intent: "effectSearchRemainderPosition";
      sourceInstanceId: string;
      controller: MatchSeat;
      orderedIds: string[];
    }
  | {
      intent: "effectRearrangeDeckTrashSelection";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "rearrangeDeck" }>;
      lookedIds: string[];
    }
  | {
      intent: "effectRearrangeDeckOrder";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "rearrangeDeck" }>;
      lookedIds: string[];
    }
  | {
      intent: "effectRearrangeDeckPosition";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "rearrangeDeck" }>;
      lookedIds: string[];
      orderedIds: string[];
    }
  | {
      intent: "effectRearrangeLifeOrder";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "rearrangeLife" }>;
      lookedIds: string[];
    }
  | {
      intent: "effectRedistributeDonSource";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "redistributeDon" }>;
      candidateIds: string[];
      tokenized: boolean;
    }
  | {
      intent: "effectRedistributeDonTarget";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "redistributeDon" }>;
      donorInstanceIds: string[];
      candidateIds: string[];
    }
  | {
      intent: "effectSetActiveDon";
      sourceInstanceId: string;
      controller: MatchSeat;
      maximum: number;
    }
  | {
      intent: "effectDeckPosition";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "returnToDeck" }>;
      selectedTargetIds: string[];
      returnToDeckContinuation?: ReturnToDeckContinuation;
    }
  | {
      intent: "effectReturnToDeckOrder";
      sourceInstanceId: string;
      controller: MatchSeat;
      owner: MatchSeat;
      action: Extract<Action, { action: "returnToDeck" }>;
      targetIds: string[];
      previousActionTargetIds?: string[];
    }
  | {
      intent: "effectLifePosition";
      removalCostPaymentId?: string;
      sourceInstanceId: string;
      controller: MatchSeat;
      action:
        | Extract<Action, { action: "addToLife" }>
        | Extract<Action, { action: "removeFromLife" }>;
      selectedTargetIds?: string[];
    }
  | {
      intent: "effectLookAtLifeOwner";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "lookAtLife" }>;
      availableSeats: MatchSeat[];
    }
  | {
      intent: "effectLookAtLifePosition";
      sourceInstanceId: string;
      controller: MatchSeat;
      owner: MatchSeat;
      lookedInstanceId: string;
    }
  | {
      intent: "effectRevealFromLifePlay";
      sourceInstanceId: string;
      controller: MatchSeat;
      owner: MatchSeat;
      action: Extract<Action, { action: "revealFromLife" }>;
      revealedInstanceId: string;
    }
  | {
      intent: "effectRevealedDeckPosition";
      sourceInstanceId: string;
      controller: MatchSeat;
      revealedInstanceId: string;
      owner: MatchSeat;
    }
  | {
      intent: "effectAddDon";
      sourceInstanceId: string;
      controller: MatchSeat;
      maximum: number;
      rested: boolean;
    }
  | {
      intent: "effectAddToLifeFromDeck";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "addToLife" }>;
      maximum: number;
    }
  | {
      intent: "effectDrawCount";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "draw" }>;
      maximum: number;
    }
  | {
      intent: "effectOpponentReturnDon";
      sourceInstanceId: string;
      controller: MatchSeat;
      returningSeat: MatchSeat;
      amount: number;
      candidateIds: string[];
      action: Extract<Action, { action: "opponentReturnDon" }>;
    }
  | {
      intent: "effectReturnDon";
      sourceInstanceId: string;
      controller: MatchSeat;
      returningSeat: MatchSeat;
      amount: number;
      candidateIds: string[];
      action: Extract<Action, { action: "returnDon" }>;
    }
  | {
      intent: "effectTrashFromDeckCount";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "trashFromDeck" }>;
      maximum: number;
    }
  | {
      intent: "effectRemoveFromLifeCount";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "removeFromLife" }>;
      maximum: number;
    }
  | {
      intent: "effectRemoveFromLifeSelection";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "removeFromLife" }>;
      candidateIds: string[];
      opaqueCandidateIds?: Record<string, string>;
      minimum: number;
      maximum: number;
    }
  | {
      intent: "effectGiveDonEachCount";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "giveDon" }>;
      recipients: Array<{ instanceId: string; zoneChangeCounter: number }>;
      allocations: Array<{ amount: number; active: number }>;
    }
  | {
      intent: "effectGiveDonCount";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "giveDon" }>;
      maximum: number;
    }
  | {
      intent: "effectGiveDonSource";
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Extract<Action, { action: "giveDon" }>;
      targetId: string;
    }
  | {
      // 3-7-6-1: playing a Character into a full Character area first trashes
      // 1 of the player's Characters as rule processing (not a K.O., 10-2-1-3).
      intent: "playCharacterReplacement";
      paidCost?: number;
      sourceGeneration?: number;
      controller: MatchSeat;
      instanceId: string;
      candidateIds: string[];
    }
  | {
      // 3-7-6-1 for effect-driven plays: the playing player trashes 1 of
      // their Characters as rule processing (3-7-6-1-1, 10-2-1-3), then the
      // effect play completes into the freed slot.
      intent: "effectPlayCharacterReplacement";
      sourceInstanceId: string;
      controller: MatchSeat;
      playingSeat: MatchSeat;
      instanceId: string;
      candidateIds: string[];
      playState?: "rested" | "active";
      continuation: EffectPlayReplacementContinuation;
    }
  | {
      intent: "judge";
      issueId?: string | null;
    };

export interface PromptState {
  effectTriggerEvent?: EffectBlockContinuation["triggerEvent"];
  replacementGroup?: string[];
  replacementProcess?: ReplacementProcess;
  id: string;
  kind: PromptKind;
  choiceKind: ChoiceKind | null;
  seat: MatchSeat | "judge";
  label: string;
  details: string;
  sourceCardId: string | null;
  sourceInstanceId: string | null;
  eventId: string | null;
  status: "pending" | "resolved" | "cancelled";
  options: PromptOption[];
  minSelections: number;
  maxSelections: number;
  context: Record<string, string | number | boolean | string[] | null>;
  resolutionContext: PromptResolutionContext | null;
}

export interface BattleState {
  id: string;
  attackerId: string;
  originalTargetId: string;
  targetId: string;
  defendingSeat: MatchSeat;
  step: "declare" | "block" | "counter" | "damage" | "complete";
  blockerId: string | null;
  counterCardIds: string[];
  counterTotal: number;
  attackPower: number;
  defensePower: number;
  damageRemaining: number | null;
  result: "pending" | "hit" | "ko" | "blocked" | "no_damage";
  completionQueued?: boolean;
  powerCompared?: boolean;
  comparedParticipants?: { instanceId: string; zoneChangeCounter: number }[];
}

export interface SetupState {
  openingHandsDrawn: boolean;
  pendingStartOfGameSeats: MatchSeat[];
  started: boolean;
  joKenPo: {
    round: number;
    pendingSeats: MatchSeat[];
    hiddenChoices: Partial<Record<MatchSeat, JoKenPoChoice>>;
    choices: Partial<Record<MatchSeat, JoKenPoChoice>>;
    winner: MatchSeat | null;
    firstPlayerDecided: boolean;
  };
  mulliganUsed: Record<MatchSeat, boolean>;
  mulliganDecided: Record<MatchSeat, boolean>;
  lifePlaced: Record<MatchSeat, boolean>;
}

export interface EngineCapabilityIssue {
  id: string;
  sequence: number;
  turn: number;
  phase: MatchPhase;
  kind:
    | "unsupportedAction"
    | "unsupportedCondition"
    | "unsupportedTarget"
    | "unsupportedCost"
    | "unsupportedTiming"
    | "invariantViolation";
  code: string;
  actor: EngineActor;
  sourceCardId: string | null;
  sourceInstanceId: string | null;
  eventId: string | null;
  details: string;
}

export type ResolutionItem =
  | {
      id: string;
      kind: "effectRestCostContinue";
      process: RestCostProcess;
      replacementProcess?: ReplacementProcess;
      effectTriggerEvent?: EffectBlockContinuation["triggerEvent"];
    }
  | {
      id: string;
      kind: "effectAfterCostSettlement";
      continuation: Extract<ResolutionItem, { kind: "effectBlock" }>;
      block: EffectBlock;
    }
  | { id: string; kind: "startOfGameContinue" }
  | { id: string; kind: "effectComplete" }
  | {
      id: string;
      kind: "effectRemovalCostComplete";
      continuation: Extract<ResolutionItem, { kind: "effectBlock" }>;
      targetIds: string[];
      paidTargetIds: string[];
    }
  | {
      id: string;
      kind: "beginTurn";
      seat: MatchSeat;
      skipDraw: boolean;
    }
  | {
      id: string;
      kind: "beginTurnRefreshFinalize";
      seat: MatchSeat;
      skipDraw: boolean;
    }
  | {
      id: string;
      kind: "endTurnFinalize";
      seat: MatchSeat;
    }
  | {
      id: string;
      kind: "effectBlock";
      readyEffectSelected?: boolean;
      sourceInstanceId: string;
      controller: MatchSeat;
      trigger: EffectTrigger;
      blockIndex: number;
      /** Requirements captured when activation starts; survives payment and area changes. */
      activatedBlock?: EffectBlock;
      orderedCostPayments?: boolean;
      paidCostCount?: number;
      costPaymentProgress?: CostPaymentProgress;
      selectedAlternativeCostIndex?: number;
      sourceZoneChangeCounter?: number;
      trashHandIds?: string[];
      costPaymentIds?: string[];
      costPaymentIdsByType?: EffectBlockContinuation["costPaymentIdsByType"];
      costsPaid?: boolean;
      confirmed?: boolean;
      triggerEvent?: {
        baseCostAtActivation?: number;
        instanceId: string;
        lifeCountAfterRemoval?: number;
        battlePowerCompared?: boolean;
        targetZoneChangeCounter?: number;
        instanceController?: MatchSeat;
        effectController: MatchSeat;
        fromZone?: CardZone;
        koCause?: "battle" | "effect";
        koBasePower?: number;
        koKeywords?: Keyword[];
        koAttributes?: string[];
        attachedDon?: number;
        targetInstanceId?: string;
        amount?: number;
        sourceInstanceId?: string;
        sourceFromZone?: CardZone;
        toZone?: CardZone;
      };
    }
  | {
      id: string;
      kind: "effectAction";
      effectTriggerEvent?: EffectBlockContinuation["triggerEvent"];
      movementCompletionId?: string;
      koCompletionId?: string;
      removalCostPaymentId?: string;
      replacementProcess?: ReplacementProcess;
      sourceInstanceId: string;
      controller: MatchSeat;
      action: Action;
      selectedTargetIds?: string[];
      previousActionTargetIds?: string[];
      skipRemovalReplacementIds?: string[];
      returnToDeckContinuation?: ReturnToDeckContinuation;
      setPowerFromSourceIds?: string[];
    }
  | {
      id: string;
      kind: "effectStateChangeContinue";
      process: SimultaneousStateChangeProcess;
      replacementProcess?: ReplacementProcess;
      effectTriggerEvent?: EffectBlockContinuation["triggerEvent"];
    }
  | {
      id: string;
      kind: "effectMovementComplete";
      delayedActionChainId?: string;
      replacedLifeCards?: LifeReplacementMovedCard[];
      sourceInstanceId: string;
      controller: MatchSeat;
      movedIds: string[];
    }
  | {
      id: string;
      kind: "effectKoComplete";
      effectTriggerEvent?: EffectBlockContinuation["triggerEvent"];
      sourceInstanceId: string;
      sourceZoneChangeCounter: number;
      controller: MatchSeat;
      successfulTargetIds: string[];
      actions: Action[];
    }
  | {
      id: string;
      kind: "finalizeRevealedDeckCard";
      sourceInstanceId: string;
      controller: MatchSeat;
      revealedInstanceId: string;
      owner: MatchSeat;
      position: "top" | "bottom" | "choice";
    }
  | {
      id: string;
      kind: "battleBlockStep";
      battleId: string;
    }
  | {
      id: string;
      kind: "battleCounterStep";
      battleId: string;
    }
  | {
      id: string;
      kind: "battleFinalize";
      battleId: string;
    }
  | {
      id: string;
      kind: "battleDamageContinue";
      battleId: string;
    }
  | {
      id: string;
      kind: "battleLifeTriggerPrompt";
      lifeCountAfterRemoval: number;
      battleId: string;
      lifeCardId: string;
    }
  | {
      id: string;
      kind: "battleDamageComplete";
      battleId: string;
    }
  | {
      id: string;
      kind: "battleEndEffects";
      battleId: string;
      attackerId: string;
      attackerController: MatchSeat;
      targetId: string;
    }
  | {
      id: string;
      kind: "battleCleanupFinalize";
      battleId: string;
    }
  | {
      id: string;
      kind: "effectDamageContinue";
      initial?: boolean;
      sourceInstanceId: string;
      controller: MatchSeat;
      targetSeat: MatchSeat;
      remaining: number;
    };

export interface PlayerState {
  seat: MatchSeat;
  playerName: string;
  leaderCardId: string;
  leaderInstanceId: string;
  deck: string[];
  hand: string[];
  life: string[];
  trash: string[];
  characterArea: Array<string | null>;
  stageArea: string | null;
  activeDon: number;
  restedDon: number;
  donDeckCount: number;
  /**
   * How many times this seat has begun a turn as the active player.
   * Used for 6-5-6-1 (neither player can battle on their first turn).
   * Incremented in `beginTurn`; mid-game fixtures seed it from turnNumber.
   */
  turnsStarted: number;
  /**
   * Highest base cost among Events this seat activated during a turn, kept
   * for the turn number it happened so stale turns never satisfy conditions.
   */
  activatedEvent?: { turnNumber: number; bestBaseCost: number };
  /** Last turn when an effect actually trashed a card from this player's hand. */
  handTrashedByEffectOnTurn?: number;
}

export interface EngineEvent {
  id: string;
  sequence: number;
  turn: number;
  phase: MatchPhase;
  type:
    | "commandAccepted"
    | "commandRejected"
    | "matchCreated"
    | "mulligan"
    | "gameStarted"
    | "phaseChanged"
    | "characterKod"
    | "cardPlayed"
    | "cardMoved"
    | "donAttached"
    | "attackDeclared"
    | "promptCreated"
    | "promptResolved"
    | "resolutionQueued"
    | "battleResolved"
    | "effectResolved"
    | "capabilityIssue"
    | "judgeAction"
    | "winnerDeclared";
  actor: EngineActor;
  sourceCardId: string | null;
  sourceInstanceId: string | null;
  targetIds: string[];
  eventId: string | null;
  visibility: LogVisibility;
  payload: Record<string, string | number | boolean | string[] | null>;
}

export type EngineAnimationData =
  | {
      kind: "cardMove";
      cardId: string;
      fromZone: CardZone;
      toZone: CardZone;
      fromOwner: MatchSeat;
      toOwner: MatchSeat;
    }
  | {
      kind: "attack";
      attackerId: string;
      targetId: string;
    }
  | {
      kind: "effect";
      sourceInstanceId: string;
      targetIds: readonly string[];
      label: "RESOLVED";
    }
  | {
      kind: "generic";
      name: string;
      params: Record<string, string | number | boolean | null | readonly string[]>;
    };

export interface EngineAnimation {
  id: string;
  type: string;
  duration: number;
  data: EngineAnimationData;
  after?: string;
  group?: string;
}

export interface GameLogEntry {
  id: string;
  turn: number;
  phase: MatchPhase;
  sequence: number;
  actor: EngineActor;
  sourceCardId: string | null;
  sourceInstanceId: string | null;
  targetIds: string[];
  eventId: string | null;
  visibility: LogVisibility;
  message: string;
  privateMessages: Partial<Record<MatchSeat, string>>;
  judgeMessage: string | null;
}

export interface DelayedEffectAction {
  sourceInstanceId: string;
  controller: MatchSeat;
  action: Action;
  scheduledTurn: number;
  scheduledBattleId?: string;
  scheduledPhase?: "main";
  scheduledSeat?: MatchSeat;
  sourceZoneChangeCounter?: number;
  previousActionTargetIds?: string[];
}

export interface OptionalLoopBoundary {
  /** Strict scalar DON cycle proof; never mixed with rest/ready or moving evidence. */
  donSourceInstanceId?: string;
  donSourceInstanceIds?: string[];
  movingSourceInstanceIds?: string[];
  movingSourceInstanceId?: string;
  fingerprint: string;
  cardState: string;
  effectKey: string;
  controller: MatchSeat;
}

export interface OptionalLoopPlan {
  boundaries: OptionalLoopBoundary[];
  participants: MatchSeat[];
  declarations: Partial<Record<MatchSeat, number>>;
  phase: "declare" | "stop";
  representativeCycle?: "start" | "return";
  stopSeat?: MatchSeat;
}

export interface ContinuousCostProcess {
  basePowerContributions?: Record<string, Record<string, number>>;
  baseCostContributions?: Record<string, Record<string, number>>;
  powerContributions?: Record<string, Record<string, number>>;
  contributions: Record<string, Record<string, number>>;
  remaining: string[];
  controller: MatchSeat;
  stage: 0 | 1;
  roundStart: string;
}

export interface ContinuousCostState {
  basePowerContributions?: Record<string, Record<string, number>>;
  basePowerValues?: Record<string, number>;
  baseCostValues?: Record<string, number>;
  baseCostContributions?: Record<string, Record<string, number>>;
  powerContributions?: Record<string, Record<string, number>>;
  powerValues?: Record<string, number>;
  fingerprint: string;
  contributions: Record<string, Record<string, number>>;
  values: Record<string, number>;
  pending?: ContinuousCostProcess;
  unsupported?: boolean;
}

export interface MatchState {
  donIdentities?: {
    next: number;
    processes: string[];
    south: { active: string[]; rested: string[] };
    north: { active: string[]; rested: string[] };
    attached: Record<string, string[]>;
  };
  continuousCosts?: ContinuousCostState;
  pendingAutoEffects?: Array<Extract<ResolutionItem, { kind: "effectBlock" }>>;
  readyEffectGroup?: {
    turnPlayer: MatchSeat;
    effects: Array<Extract<ResolutionItem, { kind: "effectBlock" }>>;
  };
  effectResolving?: boolean;
  optionalLoopEvidence?: OptionalLoopBoundary[];
  optionalLoopPlan?: OptionalLoopPlan;
  stoppedOptionalLoops?: OptionalLoopBoundary[];
  config: Required<
    Pick<
      MatchConfig,
      | "judgeFallback"
      | "openingHandSize"
      | "maxCharacterSlots"
      | "shuffleDecks"
      | "skipFirstTurnDraw"
    >
  > &
    Pick<MatchConfig, "firstPlayer" | "players" | "seed">;
  status: MatchStatus;
  activeSeat: MatchSeat;
  extraTurnSeat: MatchSeat | null;
  /** Defeat owed at the end of the turn, even if the empty deck is refilled. */
  deferredEmptyDeckLossTurnBySeat?: Partial<Record<MatchSeat, number>>;
  turnNumber: number;
  phase: MatchPhase;
  players: Record<MatchSeat, PlayerState>;
  cards: Record<string, CardInstance>;
  modifiers: Record<string, ModifierState>;
  promptQueue: PromptState[];
  battle: BattleState | null;
  winner: MatchSeat | null;
  finishReason: MatchFinishReason | null;
  setup: SetupState;
  idCounter: number;
  eventSequence: number;
  logSequence: number;
  capabilitySequence: number;
  eventHistory: EngineEvent[];
  logHistory: GameLogEntry[];
  capabilityHistory: EngineCapabilityIssue[];
  delayedEffectActions: DelayedEffectAction[];
  resolutionQueue: ResolutionItem[];
  resolutionStatus: ResolutionStatus;
  commandHistory: Array<GameCommand | JudgeCommand>;
}

export interface PromptResolution {
  iterations?: number;
  promptId: string;
  optionId?: string;
  selectedIds?: string[];
  note?: string;
  confirm?: boolean;
}

export interface GameCommandBase {
  seat: MatchSeat;
}

export type GameCommand =
  | ({ type: "chooseJoKenPo"; choice: JoKenPoChoice } & GameCommandBase)
  | ({
      type: "resolveJoKenPoTimeout";
      winner: MatchSeat;
      reason: "onePlayerTimedOut" | "bothPlayersTimedOut";
      elapsedMs: number;
      timedOutSeats?: MatchSeat[];
    } & GameCommandBase)
  | ({ type: "chooseFirstPlayer"; firstPlayer: MatchSeat } & GameCommandBase)
  | ({ type: "mulligan" } & GameCommandBase)
  | ({ type: "keepHand" } & GameCommandBase)
  | ({ type: "startGame" } & GameCommandBase)
  | ({ type: "concede" } & GameCommandBase)
  | ({ type: "endTurn" } & GameCommandBase)
  | ({
      type: "playCard";
      instanceId: string;
      slotIndex?: number;
    } & GameCommandBase)
  | ({
      type: "attachDon";
      targetId: string;
      amount?: number;
    } & GameCommandBase)
  | ({
      type: "declareAttack";
      attackerId: string;
      targetId: string;
    } & GameCommandBase)
  | ({
      type: "activateEffect";
      sourceInstanceId: string;
      trigger: "activateMain" | "main";
      trashHandIds?: string[];
    } & GameCommandBase)
  | ({
      type: "resolvePrompt";
    } & GameCommandBase &
      PromptResolution);

export type JudgeCommand =
  | {
      type: "judgeResolvePrompt";
      seat: "judge";
      promptId: string;
      note: string;
    }
  | {
      type: "judgeMoveCard";
      seat: "judge";
      instanceId: string;
      owner: MatchSeat;
      zone: Exclude<CardZone, "leader">;
      slotIndex?: number;
      deckPosition?: "top" | "bottom";
      note?: string;
    }
  | {
      type: "judgeSetWinner";
      seat: "judge";
      winner: MatchSeat;
      note?: string;
    };

export type EngineCommand = GameCommand | JudgeCommand;

export interface ApplyCommandResult {
  state: MatchState;
  accepted: boolean;
  reason: string | null;
  events: EngineEvent[];
  logs: GameLogEntry[];
  animations: EngineAnimation[];
  patches: Patch[];
  inversePatches: Patch[];
  capabilityIssues: EngineCapabilityIssue[];
}

export interface ReplayResult {
  state: MatchState;
  results: ApplyCommandResult[];
}

export interface LegalCommandDescriptor {
  type: EngineCommand["type"];
  seat: EngineActor;
  label: string;
  sourceId?: string;
  targetIds?: string[];
  slotChoices?: number[];
  promptId?: string;
  options?: PromptOption[];
}

export type OnePieceCardActionInvalidReasonCode =
  | "not-active-player"
  | "wrong-phase"
  | "pending-prompt"
  | "invalid-zone-or-controller"
  | "insufficient-don"
  | "card-restriction"
  | "no-open-slot"
  | "missing-main-effect"
  | "rested-or-restricted"
  | "missing-target"
  | "cost-unpayable"
  | "already-used"
  | "conditions-unmet";

/**
 * Engine-owned catalog entry for a structurally applicable card action.
 * Unlike LegalCommandDescriptor, disabled entries remain visible so clients
 * can explain why a familiar One Piece action is unavailable right now.
 */
export interface PotentialCardCommandDescriptor extends LegalCommandDescriptor {
  enabled: boolean;
  disabledReason?: string;
  disabledReasonCode?: OnePieceCardActionInvalidReasonCode;
}

export type ProjectedDecisionKind =
  | "chooseNumber"
  | "chooseAction"
  | "chooseOption"
  | "selectCards"
  | "selectTargets"
  | "payCost"
  | "orderItems"
  | "confirm"
  | "respond"
  | "resolveStep";

export type ProjectedEntityKind =
  | "card"
  | "player"
  | "zone"
  | "counter"
  | "token"
  | "die"
  | "option";

export interface ProjectedEntityRef {
  kind: ProjectedEntityKind;
  id: string;
  ownerId?: string;
  zoneId?: string;
}

export interface ProjectedDecisionConstraint {
  id: string;
  label: string;
  operator?: "eq" | "neq" | "lt" | "lte" | "gt" | "gte" | "includes";
  value?: string | number | boolean;
  gameSpecific?: boolean;
}

export interface ProjectedEntityCandidate {
  ref: ProjectedEntityRef;
  label: string;
  legal: boolean;
  disabledReason?: string;
  matchedConstraints?: string[];
  publicInfo?: Record<string, string | number | boolean | null>;
}

export interface ProjectedActionCandidate {
  id: string;
  label: string;
  commandType: EngineCommand["type"];
  source?: ProjectedEntityRef;
  targets?: ProjectedEntityRef[];
  slotChoices?: number[];
  options?: PromptOption[];
}

export type ProjectedDecisionStep =
  | {
      id: string;
      kind: "chooseNumber";
      label: string;
      min: number;
      max: number;
      integer: true;
      field: "iterations";
    }
  | {
      id: string;
      kind: "chooseAction";
      label: string;
      actions: ProjectedActionCandidate[];
    }
  | {
      id: string;
      kind: "chooseOption";
      label: string;
      options: PromptOption[];
      min: number;
      max: number;
    }
  | {
      id: string;
      kind: "selectEntity";
      role: string;
      label: string;
      entityKinds: ProjectedEntityKind[];
      min: number;
      max: number;
      candidates: ProjectedEntityCandidate[];
      constraints: ProjectedDecisionConstraint[];
      selected: ProjectedEntityRef[];
      allowDuplicates?: boolean;
      optional?: boolean;
      uiHints?: {
        highlightZones?: string[];
        preferredPresentation?: "board" | "modal" | "drawer" | "inline";
        emptyMessage?: string;
      };
    }
  | {
      id: string;
      kind: "payCost";
      label: string;
      costType?: string;
      entityKinds: ProjectedEntityKind[];
      min: number;
      max: number;
      ordered?: boolean;
      candidates: ProjectedEntityCandidate[];
      constraints: ProjectedDecisionConstraint[];
      selected: ProjectedEntityRef[];
    }
  | {
      id: string;
      kind: "orderItems";
      label: string;
      candidates: ProjectedEntityCandidate[];
      min: number;
      max: number;
    }
  | {
      id: string;
      kind: "confirm";
      label: string;
      confirmLabel: string;
      cancelLabel: string;
      options: PromptOption[];
    };

export interface ProjectedDecisionSubmitSpec {
  commandType: EngineCommand["type"];
  payloadSchemaVersion: number;
  promptId?: string;
  requiredStepIds: string[];
}

export interface ProjectedDecisionValidationSummary {
  staleStateId?: number;
  errors: string[];
}

export interface ProjectedDecision {
  id: string;
  gameId: "one-piece";
  actorId: MatchSeat | "judge";
  priority: "active" | "response" | "simultaneous" | "judge";
  kind: ProjectedDecisionKind;
  title: string;
  message?: string;
  source?: ProjectedEntityRef;
  timing?: {
    phase?: MatchPhase;
    step?: BattleState["step"];
    trigger?: string;
    stackItemId?: string;
  };
  steps: ProjectedDecisionStep[];
  currentStepId?: string;
  canCancel?: boolean;
  cancelLabel?: string;
  canPass?: boolean;
  passLabel?: string;
  validation?: ProjectedDecisionValidationSummary;
  submit: ProjectedDecisionSubmitSpec;
  extensions?: Record<string, string | number | boolean | string[] | null>;
}

export interface ProjectedCard {
  instanceId: string | null;
  cardId: string | null;
  name: string | null;
  owner: MatchSeat;
  zone: CardZone;
  rested: boolean;
  attachedDon: number;
  /** Current Leader Life characteristic; not the number of cards in Life. */
  lifeValue: number | null;
  power: number | null;
  cost: number | null;
  /** Effective attributes including granted ones; null for hidden cards. */
  attribute: string[] | null;
  hidden: boolean;
}

export interface ProjectedPlayerState {
  seat: MatchSeat;
  playerName: string;
  leader: ProjectedCard;
  handCount: number;
  deckCount: number;
  lifeCount: number;
  trash: ProjectedCard[];
  stage: ProjectedCard | null;
  characters: Array<ProjectedCard | null>;
  hand: ProjectedCard[];
  life: ProjectedCard[];
  deckTop: ProjectedCard | null;
  activeDon: number;
  restedDon: number;
  donDeckCount: number;
}

export interface ProjectedPrompt {
  id: string;
  kind: PromptKind;
  choiceKind: ChoiceKind | null;
  seat: MatchSeat | "judge";
  label: string;
  details: string;
  options: PromptOption[];
  minSelections: number;
  maxSelections: number;
}

export interface ProjectedLogEntry {
  id: string;
  turn: number;
  phase: MatchPhase;
  sequence: number;
  actor: EngineActor;
  sourceCardId: string | null;
  sourceInstanceId: string | null;
  targetIds: string[];
  eventId: string | null;
  visibility: LogVisibility;
  message: string;
}

export interface PlayerView {
  viewer: Viewer;
  status: MatchStatus;
  activeSeat: MatchSeat;
  turnNumber: number;
  phase: MatchPhase;
  winner: MatchSeat | null;
  finishReason: MatchFinishReason | null;
  players: Record<MatchSeat, ProjectedPlayerState>;
  prompts: ProjectedPrompt[];
  decisions: ProjectedDecision[];
  battle: BattleState | null;
  logs: ProjectedLogEntry[];
}

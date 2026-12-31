import type {
  SwuCardDefinition,
  SwuAttackModifier,
  SwuPlayModifier,
  SwuChoice,
  SwuEffect,
  SwuTrigger,
  SwuZone,
  SwuKeyword,
} from "@tcg/star-wars-unlimited-types";

export type PlayerId = "player-one" | "player-two";

export interface RuntimeCard {
  readonly instanceId: string;
  readonly definitionId: string;
  owner: PlayerId;
  controller: PlayerId;
  zone: SwuZone;
  deckPosition?: number;
  exhausted: boolean;
  playedThisPhase: boolean;
  putIntoPlayThisPhase?: boolean;
  deployedThisPhase?: boolean;
  modesThisPhase?: string[];
  epicActionUsed?: boolean;
  flipped?: boolean;
  damage: number;
  experience: number;
  shield: number;
  upgrades: string[];
  capturedCards: string[];
  temporaryPower: number;
  temporaryHp: number;
  attackPower?: number;
  whileDefendingBonus?: number;
  attacksThisPhase?: number;
  attackedBaseThisPhase?: PlayerId;
  preventCombat?: boolean;
  noCombatDamage?: boolean;
  defeatedThisPhase?: boolean;
  resourcePosition?: number;
  reserved?: boolean;
  playFromDiscard?: SwuPlayModifier;
  copiedWhenPlayed?: string[];
  playNumber?: number;

  lostKeywords?: SwuKeyword[];
  attackKeywords?: { keyword: SwuKeyword; amount: number }[];
  phaseKeywords?: { keyword: SwuKeyword; amount: number }[];
  usedThisPhase?: number[];
  usedThisRound?: number[];
  skipNextReady?: boolean;
  returnToOwnerAtRegroup?: boolean;
  linkedModifiers?: { sourceId: string; power: number; hp: number }[];
  keywords: SwuKeyword[];
  traits: string[];
}

export interface RuntimeEvent {
  readonly support?: SwuAttackModifier["support"];
  readonly damagedDefender?: boolean;
  readonly type: SwuTrigger["event"];
  readonly sourceId?: string;
  readonly attackerId?: string;
  readonly defenderId?: string;
  readonly defeatedId?: string;
  readonly defenderDefeated?: boolean;
  readonly defeatedController?: PlayerId;
  readonly defeatedPower?: number;
  readonly defeatedExperience?: number;
  readonly hadWeakness?: boolean;
  readonly lostWhenDefeated?: boolean;

  readonly damage?: {
    readonly amount: number;
    readonly recipientId: string;
    readonly survived: boolean;
    readonly recipientController: PlayerId;
    readonly isBase: boolean;
    readonly combat: boolean;
    readonly fromUnit: boolean;
    readonly cost: number;
  };
  readonly healed?: number;
  readonly attachments?: readonly string[];
}

export interface RuntimePlayer {
  readonly id: PlayerId;
  readonly name: string;
  baseId: string;
  leaderId: string;
  resources: number;
  readyResources: number;
  hasInitiative: boolean;
  passed: boolean;
  force: number;
  credits: number;
  gaveTokenThisPhase?: boolean;
  unitsEnteredThisPhase?: number;
  nextUnitDiscount?: number;
  unitsPlayed?: number;
  cardsPlayedThisPhase?: number;
  lostTraits?: string[];
  heroDefeatedThisPhase?: boolean;
  playedVillainyThisPhase?: boolean;
  defeatedTraitsThisPhase?: string[];

  nextPlayDiscount?: number;
  advantage: number;
}

// Collected before any trigger in the window resolves. This keeps the original
// controller, context and effects even if the source leaves play (CR 7.6.3).
export interface WaitingAbility {
  readonly sourceId: string;
  readonly playerId: PlayerId;
  readonly label: string;
  readonly event: RuntimeEvent["type"];
  readonly choices?: Readonly<Record<string, string>>;
  readonly effects?: readonly SwuEffect[];
  readonly keyword?: "ambush" | "saboteur" | "support";
  readonly limit?: { readonly index: number; readonly duration: "round" | "phase" };
}
export interface TriggerWindow {
  readonly entries: readonly WaitingAbility[];
  readonly first?: PlayerId;
}

export interface PendingChoice {
  readonly order?: TriggerWindow;
  readonly id: string;
  readonly playerId: PlayerId;
  readonly resolveFor?: PlayerId;
  readonly sourceId: string;
  readonly inspected?: readonly string[];
  choices?: Readonly<Record<string, string>>;
  readonly prompt: string;
  readonly options: readonly SwuChoice[];
}

export interface MoveLogEntry {
  readonly damage?: {
    readonly targetId: string;
    readonly amount: number;
    readonly combat: boolean;
  };
  readonly sequence: number;
  readonly playerId?: PlayerId;
  readonly type: string;
  readonly message: string;
  readonly public: boolean;
}

export interface PhaseHistory {
  unitsDefeatedByController: Record<PlayerId, number>;
}

export type ResolutionStep =
  | {
      readonly type: "play";
      readonly playerId: PlayerId;
      readonly sourceId: string;
      readonly effect: Extract<SwuEffect, { type: "play" }>;
      readonly choices?: Readonly<Record<string, string>>;
    }
  | {
      readonly type: "effects";
      readonly continuation?: boolean;
      readonly playerId: PlayerId;
      readonly sourceId: string;
      readonly choices?: Readonly<Record<string, string>>;
      readonly effects: readonly SwuEffect[];
    }
  | { readonly type: "trigger"; readonly playerId: PlayerId; readonly event: RuntimeEvent }
  | { readonly type: "choice"; readonly choice: PendingChoice }
  | { readonly type: "combatDamage"; readonly playerId: PlayerId }
  | { readonly type: "order"; readonly window: TriggerWindow }
  | { readonly type: "ability"; readonly ability: WaitingAbility }
  | { readonly type: "drawBoth" | "startRound" | "readyForRound" }
  | { readonly type: "resourceChoice"; readonly playerId: PlayerId }
  | { readonly type: "advance" };
export interface MatchState {
  readonly id: string;
  readonly cards: Record<string, RuntimeCard>;
  readonly definitions: Record<string, SwuCardDefinition>;
  readonly players: Record<PlayerId, RuntimePlayer>;
  activePlayer: PlayerId;
  setupStep?: "initiative" | "openingHands" | "mulligan" | "resources";
  round?: number;
  winner?: PlayerId | "draw";
  initiativeTakenBy?: PlayerId;
  combat?: {
    readonly attackerId: string;
    readonly defenderId: string;
    damagedDefender?: boolean;
    substitutionOffered?: boolean;
    replacementId?: string;
    defenderDefeated?: boolean;
    readonly modifier?: SwuAttackModifier;
  };
  phase: "setup" | "action" | "regroup" | "complete";
  pendingChoices: PendingChoice[];
  resolution?: ResolutionStep[];
  delayedEffects: {
    event: SwuTrigger["event"];
    sourceId: string;
    playNumber?: number;
    playerId: PlayerId;
    effects: readonly SwuEffect[];
    choices?: Readonly<Record<string, string>>;
  }[];
  randomState?: number;
  moveLog: MoveLogEntry[];
  phaseHistory: PhaseHistory;
  nextInstanceNumber: number;
  nextChoiceNumber: number;
  nextLogNumber: number;
}

export interface PlayPayment {
  readonly credits?: number;
  readonly copyFromDiscard?: readonly string[];
  readonly exhaust?: readonly string[];
  readonly defeatResources?: readonly string[];
  readonly damageUnits?: readonly string[];
  readonly exploit?: readonly string[];
  readonly smuggleCost?: "printed" | "granted";
  readonly smuggleDamageTarget?: string;
}
export type SwuCommand =
  | { readonly type: "startGame"; readonly playerId: PlayerId; readonly giveInitiative?: boolean }
  | { readonly type: "keepHand"; readonly playerId: PlayerId }
  | {
      readonly type: "openingResources";
      readonly playerId: PlayerId;
      readonly cardIds: readonly [string, string];
    }
  | {
      readonly type: "activateAbility";
      readonly playerId: PlayerId;
      readonly sourceId: string;
      readonly abilityIndex: number;
      readonly targetId?: string;
    }
  | {
      readonly type: "attack";
      readonly playerId: PlayerId;
      readonly attackerId: string;
      readonly defenderId: string;
    }
  | { readonly type: "concede"; readonly playerId: PlayerId }
  | { readonly type: "mulligan"; readonly playerId: PlayerId }
  | { readonly type: "takeInitiative"; readonly playerId: PlayerId }
  | { readonly type: "pass"; readonly playerId: PlayerId }
  | {
      readonly type: "playCard";
      readonly payment?: PlayPayment;
      readonly playerId: PlayerId;
      readonly cardId: string;
      readonly targetId?: string;
    }
  | {
      readonly type: "resolveChoice";
      readonly playerId: PlayerId;
      readonly choiceId: string;
      readonly optionId: string;
    };

export interface CommandResult {
  readonly success: boolean;
  readonly error?: string;
  readonly state: MatchState;
}

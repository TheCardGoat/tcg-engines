import type {
  AcAttachOption,
  AcAttachCounterPayment,
  AcResourceCost,
  AcAbility,
  AcActionSubtype,
  AcAccessorySubtype,
  AcAbilityCost,
  AcAffiliation,
  AcCardDefinition,
  AcCardType,
  AcCounterTag,
  AcEffect,
  AcEffectDuration,
  AcTarget,
  AcKeyword,
  AcTriggerEvent,
  AcZone,
  AcColor,
} from "@tcg/alpha-clash-types";
import type { AcJudgeCommand } from "./judge.ts";

export type PlayerId = "player-one" | "player-two";

/** One ready resource and the single color generated from it (408.7b). */
export interface AcResourcePayment {
  readonly cardId: string;
  /** Colorless is a resource type, not a sixth color (106.1b). */
  readonly color: AcColor | "colorless";
}

export function opponentOf(playerId: PlayerId): PlayerId {
  return playerId === "player-one" ? "player-two" : "player-one";
}

/** Temporary modification tracked on a runtime card (rule 607/608 durations). */
export interface TempMod {
  readonly attack?: number;
  readonly defense?: number;
  /**
   * Rule 112.9 set-characteristic effects: the mod's attack/defense value
   * replaces the printed value for the duration (later non-set mods still
   * add); the last set mod wins.
   */
  readonly setAttack?: boolean;
  readonly setDefense?: boolean;
  readonly keyword?: AcKeyword;
  readonly untilAttacked?: true;
  /** A continuous prohibition independent of the affected card's abilities. */
  readonly stripKeyword?: AcKeyword;
  /** Independent can't-gain clause when the accompanying loss was prohibited. */
  readonly prohibitKeyword?: AcKeyword;
  /** Live static source; removed as soon as its prohibition stops applying. */
  readonly continuousKeywordProhibitionSource?: string;
  readonly retainedStaticKeywordGrants?: readonly string[];
  readonly retainedSharedKeywordDonors?: readonly string[];
  /** Value of a granted numbered keyword ("Brutal 1"); highest wins (704.2d). */
  readonly keywordValue?: number;
  /** Damage-type protection ("can't be dealt clash damage this Clash"). */
  readonly prevent?: "clash" | "non-clash" | "any";
  readonly preventionSource?: { readonly sourceId: string; readonly controller: PlayerId };
  readonly preventedDamageStatBonus?: {
    readonly attack: number;
    readonly defense: number;
    readonly sourceId: string;
  };
  readonly preventDealtClashDamage?: boolean;
  readonly useDefenseForClashDamage?: true;
  readonly preventAllDealtDamage?: true;
  /** Player restriction carried by the affected Contender until turn end. */
  readonly preventClashBuffs?: boolean;
  /** 610.7: each protected object has its own remaining barrier. */
  readonly damageBarrier?: {
    readonly damageType: "clash" | "non-clash" | "any";
    remaining: number;
  };
  /**
   * "Loses all effects and abilities until end of turn": printed triggers,
   * statics, activations, and keywords of the card are suppressed while set.
   */
  readonly suppressAbilities?: boolean;
  /** Existing external grants removed by this resolving suppression (608.2). */
  readonly suppressedStaticGrants?: readonly string[];
  /**
   * "Contenders cannot be attacked until end of turn": the Contender card
   * carrying this mod rejects attack declarations (rule 504.1 gate).
   */
  readonly preventBeingAttacked?: boolean;
  /** A card effect prohibits attack declarations while this mod lasts (101.2). */
  readonly preventAttacking?: boolean;
  readonly againstContendersOnly?: true;
  readonly mustAttackOnTurn?: number;
  readonly preventObstructing?: true;
  readonly mustObstructNextAttackBy?: PlayerId;
  readonly requireEqualKeywordsToObstruct?: true;
  readonly prohibitObstruction?: true;
  readonly clashDefenseAtLeast?: number;
  readonly redirectNextNonClashDamage?: {
    readonly sourceId: string;
    readonly version: number;
    readonly playerId: PlayerId;
  };
  /** A continuous card effect, independent of the target's abilities. */
  readonly preventSendingToOblivion?: true;
  readonly prohibitedAttachmentHostTypes?: readonly AcCardType[];
  readonly attachmentHostLock?: { readonly id: string; readonly version: number };
  readonly attackProhibitedAgainst?: readonly PlayerId[];
  /** A next-Clash duration created during a Clash skips that current Clash. */
  readonly skipCurrentClash?: boolean;
  /**
   * Rule 611 Forced Attack: the card must attack the referenced victim
   * ("must attack the attached Clash card if able"); the effect is negated
   * when the victim leaves play (611.2f).
   */
  readonly forcedAttack?: { readonly victimId: string };
  /**
   * Granted triggered ability ("Attached Clash card gets, \"Trigger -
   * Attack: ...\"", Mystery Item rolls): lives while the mod does.
   */
  readonly grantedAbility?: AcAbility;
  readonly grantedAbilityId?: string;
  /**
   * "Until the start of your next turn, the Portal can't be activated":
   * carried by a Clashground while its lockout lasts.
   */
  readonly suppressPortal?: boolean;
  readonly banishOnLeave?: boolean;
  readonly banishOnResolution?: boolean;
  readonly expires: AcEffectDuration;
  /**
   * For `startOfGrantedNextTurn` mods: the controller who granted them; the
   * mod expires when that player's next turn starts.
   */
  readonly grantedBy?: PlayerId;
}

export interface RuntimeCard {
  freeActionTurn?: number;
  /** A nonphysical Action copy; its record retains last-known source data after it ceases. */
  readonly isActionCopy?: true;
  copyCeased?: boolean;
  /** 708.3b: the new-target proposal has not entered Standby yet. */
  copyProposed?: boolean;
  readonly instanceId: string;
  /** Rule 400.6: changes when this physical card becomes a new game object. */
  objectVersion?: number;
  /** Invalidates temporary reveal access on deck shuffle/reorder (703.8c). */
  revealVersion?: number;
  /** Current face definition; flipping preserves the runtime permanent. */
  definitionId: string;
  /** 708.2. The physical face to restore after a temporary copy. */
  definitionBeforeCopy?: string;
  readonly owner: PlayerId;
  controller: PlayerId;
  /** Baseline below control effects that all expire at this turn's end. */
  controllerBeforeEndOfTurn?: PlayerId;
  /** Control transfers that depend on the permanent remaining in play, oldest first. */
  controlUntilLeave?: { sourceId: string; prior: PlayerId; priorBeforeEndOfTurn?: PlayerId }[];
  zone: AcZone;
  ready: boolean;
  /** Rule 703.18: persists through effect-based readying until owner's Ready Step. */
  exhausted?: boolean;
  /** 703.20: cannot obstruct the next Obstruct Step this turn. */
  distracted?: boolean;
  distractedThisTurn?: boolean;
  /** 400.6. A later Oblivion entry loses this distinction. */
  defeatedInClashOnTurn?: number;
  dealtDamageThisClash?: boolean;
  /** A card effect sends this object after the current clash. */
  sendAfterClash?: { readonly sourceId: string; readonly playerId: PlayerId };
  /** Delayed unattachments survive host and control changes, but not leaving play. */
  detachAfterClash?: readonly { readonly sourceId: string; readonly playerId: PlayerId }[];
  /** Delayed readiness follows this object through control changes, but not zone changes. */
  readyAfterClash?: readonly { readonly sourceId: string; readonly playerId: PlayerId }[];
  faceDown: boolean;
  /** Defense reduction from clash damage; resets when the clash ends (303.3). */
  clashDamage: number;
  /** Total non-clash damage, normally removed at phase end (117.2a). */
  phaseDamage: number;
  /** Portion of phaseDamage that survives the transition into the next Clash. */
  retainedPhaseDamage?: number;
  /** Damage marked through the whole turn. A hit can have both expiry conditions. */
  turnPhaseDamage?: number;
  phaseDamageWithBothDurations?: number;
  temporaryMods: TempMod[];
  removeCountersAfterClash?: Record<string, number>;
  /** Set when this Weapon/Contender Weapon is attached to a host card. */
  attachedTo?: string;
  /** 311. Relics that gain the Clash type retain their printed Accessory type. */
  empoweredClash?: true;
  /**
   * Chosen target the controller declared when this card was played
   * (rule 113.6); triggered abilities of this card resolve their chosen
   * selectors against it.
   */
  boundTargetId?: string;
  /**
   * Second declared target of two-target attachments (rule 113.6b); the
   * host selector of the card's triggers resolves against it.
   */
  boundHostTargetId?: string;
  /** Global turn number on which a face-down Trap/Ambush copy was set (304.7). */
  setOnTurn?: number;
  /** Global turn number on which this card entered play (704.12b Observant). */
  enteredPlayOnTurn?: number;
  /** Dealt nonlethal clash damage by a Necrotic source; sent to Oblivion after the clash (704.11). */
  necroticMarked: boolean;
  /** Rule 110 - created by an effect; not a physical card in any deck. */
  isToken?: boolean;
  /** 111.7-111.8: a token that changed zones cannot re-enter before its next SBA. */
  tokenLeftPlay?: boolean;
  /** Rule 119 - named Counters currently on this card (Streak, Toxic, ...). */
  counters: Record<string, number>;
  /** Snapshot taken when the card last left play ("if it had X Counters on it"). */
  countersAtLeave?: Record<string, number>;
  initialAttackAtLeave?: number;
}

export interface RuntimePlayer {
  readonly id: PlayerId;
  readonly name: string;
  contenderId: string;
  readonly maxHealth: number;
  health: number;
  hasMulliganed: boolean;
  turnsTaken: number;
}

/** Rules 500.1 - the phase state machine. */
export type AcPhase =
  | { readonly name: "setup" }
  | { readonly name: "expansion"; readonly step: "draw" | "resource" }
  | { readonly name: "primary" }
  | { readonly name: "clash" }
  | { readonly name: "endOfTurn" }
  | { readonly name: "complete"; readonly winner: PlayerId; readonly reason: AcWinReason };

export type AcWinReason = "contenderDefeated" | "decked" | "concede" | "cardEffect";

/** Rules 504.2a-g (v8.0) - the clash steps: C1-C5, the split C6, and damage. */
export type AcClashStep =
  | "attack"
  | "counter"
  | "obstruct"
  | "attackerBuff"
  | "defenderBuff"
  | "beforeDamage"
  | "damage";

export interface ClashState {
  defeatedControllers?: Partial<Record<PlayerId, true>>;
  readonly attackerId: string;
  targetId: string;
  step: AcClashStep;
  readonly obstructors: string[];
  attackerBuffPlayed: boolean;
  defenderBuffPlayed: boolean;
  /** 504.2b: each Counter - Attack ability instance activates once in C2. */
  counterAttackUsed?: Record<string, boolean>;
  /** Set by a negate-attack effect (703.4b): the clash ends after Standby resolves. */
  attackNegated: boolean;
  /** Rule 504.5: a control change removes the attacker even if control changes back. */
  attackerRemoved?: boolean;
  preventAllDamage?: boolean;
  /** Saved C6 progress while a damage-prevention allocation is pending. */
  damageResolution?: {
    superspeedResolved: boolean;
    readonly superspeedApplies: boolean;
    readonly superspeedDealerIds: readonly string[];
    readonly simultaneousDealerIds: readonly string[];
    completed: boolean;
    readonly attackerAttack: number;
    readonly obstructorTotalDefense: number;
    readonly hadObstructors: boolean;
    readonly damageLog: Array<{
      readonly dealerId: string;
      readonly targetId: string;
      readonly amount: number;
      readonly eventWeaponIds: readonly string[];
    }>;
    /** Target -> temporary-mod index -> source -> prevented amount. */
    barrierAllocations: Record<string, Record<number, Record<string, number>>>;
    barrierOrder: Record<string, number[]>;
    /** One recipient's shared/local precedence in the current damage tier. */
    sharedBarrierFirst: Record<string, boolean>;
    mixedBarrierOrder: Record<string, string[]>;
    /** Shared barrier -> recipient -> reserved amount in this damage tier. */
    sharedBarrierTargets: Record<string, Record<string, number>>;
    /** Shared barrier -> recipient -> source -> prevented amount. */
    sharedBarrierAllocations: Record<string, Record<string, Record<string, number>>>;
    /** One decision per target, source, prevention ability, and damage tier. */
    paidPreventionDecisions?: Record<string, boolean | number>;
  };
  /**
   * C6.1 (504.2f, v8.0): the attacking player has priority for effects
   * before damage; once they pass, the defender may act or pass, and damage
   * is dealt only after both players have passed. Tracks the attacker's
   * pass during the "beforeDamage" step.
   */
  attackerPassedBeforeDamage?: boolean;
  /**
   * "Target Clash card must obstruct this card if able": the attacker's
   * Trigger - Attack demand; the obstruct step auto-declares any listed
   * card that passes the obstruction legality checks.
   */
  requiredObstructorIds: string[];
}

/** An object waiting in Standby (rule 409). */
export interface StandbyItem {
  /** 400.6. A grant cannot send a later object represented by the same card. */
  readonly grantingCard?: { readonly id: string; readonly objectVersion: number };
  readonly requiredTarget?: AcTarget;
  readonly requireSameController?: boolean;
  /** 602.2: an ordinary activation waits below payment triggers without creating Counter - Play. */
  readonly isNonCounterActivation?: true;
  /** Per-effect target slots declared by an activated ability. */
  readonly effectTargets?: readonly (string | undefined)[];
  readonly effectHostTargets?: readonly (string | undefined)[];
  /** 708.3: a copy was not played and creates no Counter - Play window. */
  readonly isActionCopy?: true;
  /** Identity of the Standby object answered when this response was declared. */
  readonly answeredStandbyId?: string;
  /** Chosen objects of the answered play, captured with their rule 400.6 versions. */
  readonly answeredTargets?: Readonly<Record<string, number>>;
  readonly sourceObjectVersion?: number;
  readonly targetObjectVersions?: Readonly<Record<string, number>>;
  /** Copies can keep an old object in one target slot and choose its new object in another. */
  readonly targetObjectVersionsByIndex?: Readonly<Record<number, number>>;
  readonly answeredPlayInitialCost?: number;
  readonly drawnAtPlay?: number;
  readonly paidResourceIds?: readonly string[];
  readonly playCostTotal?: number;
  readonly paidResourceColors?: readonly AcColor[];
  /** Origin of this actual play; copying an Action is not playing it. */
  readonly playedFrom?: AcZone;
  readonly modeIndex?: number;
  readonly modeIndices?: readonly number[];
  /** Zone before a played card moved to Standby. */
  readonly trapActivation?: boolean;
  enterEngaged?: boolean;
  negateEnterEffects?: boolean;
  returnInsteadOfEntering?: boolean;
  sendInsteadOfEntering?: boolean;
  enterWithCounter?: string;
  afterEnter?: readonly {
    readonly effects: readonly AcEffect[];
    readonly context: Omit<EffectContext, "state">;
  }[];
  readonly id: string;
  readonly controller: PlayerId;
  readonly cardId?: string;
  /** Chosen target for the card's/effects' chosen selectors. */
  readonly targetId?: string;
  /** Second chosen target of two-target attachments (rule 113.6b). */
  readonly hostTargetId?: string;
  readonly declaredTargetIds?: readonly string[];
  readonly selectedCardIds?: readonly string[];
  readonly sourceId?: string;
  readonly effects?: readonly AcEffect[];
  /** Declared X for costs/effect amounts (rule 107.3). */
  readonly xValue?: number;
}

/**
 * A triggered ability waiting to resolve (rule 603.3). The ability and its
 * captured context are data so checkpoints and replays remain serializable.
 */
export interface PendingTrigger {
  readonly mayCopy?: true;
  readonly voidPaid?: true;
  /** 113.6a: optional target slots deliberately left without a target. */
  readonly omittedTargetSlots?: readonly number[];
  /** 603.3d: chosen selector slots have been declared before resolution. */
  readonly targetsDeclared?: boolean;
  /** An effect can have already fixed the relative order of its selected resolutions. */
  readonly resolutionOrder?: { readonly groupId: string; readonly index: number };
  readonly id: string;
  readonly controller: PlayerId;
  readonly sourceId?: string;
  readonly targetId?: string;
  readonly text: string;
  readonly ability: Extract<AcAbility, { kind: "triggered" }>;
  readonly context: Omit<EffectContext, "state">;
}

/** Rule 114.1 - the open response window. */
export interface ResponseWindow {
  /** 409.5/605.1: consecutive passes for the current top Standby object. */
  readonly passedPlayers?: readonly PlayerId[];
  readonly openFor: PlayerId;
  readonly kind: AcCounterTag;
}

/** Public faces retained only by the native effect continuation that revealed them. */
export interface PublicRevealReference {
  readonly cardId: string;
  readonly objectVersion: number;
  readonly revealVersion: number;
  readonly zone: AcZone;
}

export type PendingChoice = (
  | {
      readonly id: string;
      readonly kind: "ordering";
      readonly purpose: "triggers" | "oblivion";
      readonly playerId: PlayerId;
      readonly sourceId: string;
      readonly prompt: string;
      /** Stable trigger IDs or public card instance IDs, in resolution/top-first order. */
      readonly candidates: readonly {
        readonly id: string;
        readonly label: string;
        readonly cardId?: string;
      }[];
    }
  | {
      readonly id: string;
      readonly kind: "option";
      readonly sharedClashBarrierOrder?: { readonly targetId: string };
      readonly mixedClashBarrierOrder?: { readonly targetId: string };
      readonly voidPayment?: string;
      readonly triggerCopy?: string;
      readonly effectPlay?: {
        readonly fromZone?: "banished" | "oblivion" | "accessory" | "hand";
        readonly afterEnter?: readonly AcEffect[];
        readonly enterWithCounter?: string;
        readonly additionalResourceCost?: AcResourceCost;
        readonly banishOnLeave?: true;
        readonly banishAtEndOfTurn?: true;
      };
      readonly damageRedirect?: {
        readonly original: string;
        readonly recipient: string;
        readonly damageEffect: Extract<AcEffect, { type: "dealDamage" }>;
        readonly damageContext: Omit<EffectContext, "state">;
      };
      readonly damageIncrease?: {
        readonly bonus: number;
        readonly amount: number;
        readonly damageEffect: Extract<AcEffect, { type: "dealDamage" }>;
        readonly damageContext: Omit<EffectContext, "state">;
      };
      /** Paid prevention resumes the interrupted damage event after any bonus choices. */
      readonly paidDamagePrevention?: {
        readonly sendIds?: readonly string[];
        readonly limit?: number;
        readonly key: string;
        readonly targetId: string;
        readonly dealerId: string;
        readonly amount: number;
        readonly damageEffect?: Extract<AcEffect, { type: "dealDamage" }>;
        readonly damageContext?: Omit<EffectContext, "state">;
      };
      readonly playerId: PlayerId;
      readonly sourceId: string;
      readonly declaredTargetIds?: readonly string[];
      readonly selectedCardIds?: readonly string[];
      readonly friendlyAnchor?: PlayerId;
      readonly prompt: string;
      readonly options: readonly { readonly id: string; readonly label: string }[];
      readonly effects: readonly AcEffect[];
      /** Effects applied when the player declines ("if they don't", rule 608.2). */
      readonly declineEffects?: readonly AcEffect[];
      /**
       * A paid optional trigger ("You may engage your Contender. If you do,
       * draw one card."): the acceptance pays this cost (rule 603.5) before
       * the effects resolve; an unpayable cost declines instead. Absent when
       * the trigger carries no cost.
       */
      readonly cost?: AcAbilityCost;
      /** Bindings captured before the choice opened (rule 608.2). */
      readonly bindings?: Readonly<Record<string, string>>;
      /**
       * Chosen target the source card was played with (rule 113.6); the
       * deferred effects resolve their chosen selectors against it.
       */
      readonly targetId?: string;
      /** Event card captured from the triggering event (rule 603 Discover). */
      readonly eventCardId?: string;
      /** The event's source card ("that Clash card's controller"). */
      readonly eventSourceId?: string;
      /** Second declared target (two-target attachments, rule 113.6b). */
      readonly hostTargetId?: string;
    }
  | {
      readonly id: string;
      readonly kind: "modal";
      /** 603.3c: pick a triggered mode before declaring that mode's targets. */
      readonly triggerMode?: { readonly triggerId: string; readonly effectIndex: number };
      /** 603.3b: each controller chooses their own simultaneous trigger order. */
      readonly triggerOrder?: {
        readonly batch: readonly PendingTrigger[];
        /** Per-controller resolution order, chosen before any batch effect resolves. */
        readonly orderedIds: readonly string[];
      };
      /** A victim chooses prevention without taking control of the damage effect. */
      readonly damageContext?: Omit<EffectContext, "state">;
      readonly playerId: PlayerId;
      readonly sourceId: string;
      readonly declaredTargetIds?: readonly string[];
      readonly selectedCardIds?: readonly string[];
      readonly friendlyAnchor?: PlayerId;
      readonly prompt: string;
      readonly options: readonly {
        readonly id: string;
        readonly label: string;
        /** The individual card represented by this option, when applicable. */
        readonly cardId?: string;
        readonly effects: readonly AcEffect[];
      }[];
      /** Bindings captured before the choice opened (rule 608.2). */
      readonly bindings?: Readonly<Record<string, string>>;
      /** Chosen target the source card was played with (rule 113.6). */
      readonly targetId?: string;
      /** Event card captured from the triggering event (rule 603 Discover). */
      readonly eventCardId?: string;
      /** The event's source card ("that Clash card's controller"). */
      readonly eventSourceId?: string;
      /** Second declared target (two-target attachments, rule 113.6b). */
      readonly hostTargetId?: string;
    }
  | {
      readonly id: string;
      readonly kind: "target";
      /** 113.6a: this declaration may be confirmed without a target. */
      readonly optional?: true;
      /** Declare a queued trigger's target without resolving its effects. */
      readonly triggerTarget?: { readonly triggerId: string; readonly slot: number };
      readonly actionCopy?: {
        readonly item: StandbyItem & { readonly cardId: string };
        readonly slots: readonly {
          readonly index: number;
          readonly selectors: readonly AcTarget[];
        }[];
        readonly slotIndex: number;
      };
      /** A mandatory discard uses the existing card-selection protocol. */
      readonly discard?: {
        readonly remaining: readonly { readonly playerId: PlayerId; readonly amount: number }[];
        readonly cardTypes?: readonly AcCardType[];
        readonly subtypes?: readonly string[];
        readonly bind?: string;
        readonly firstDiscarded?: string;
        /** Current player's batch, retained across mandatory discard choices. */
        readonly batchCardIds?: readonly string[];
        readonly count: number;
        readonly context: Omit<EffectContext, "state">;
      };
      readonly playerId: PlayerId;
      readonly sourceId: string;
      readonly declaredTargetIds?: readonly string[];
      readonly selectedCardIds?: readonly string[];
      readonly friendlyAnchor?: PlayerId;
      readonly prompt: string;
      /** Legal candidates, resolved when the choice opened (rule 608.2). */
      readonly candidates: readonly string[];
      /** Choose the next prevention effect when remaining durations differ. */
      readonly damageBarrierOrder?: { readonly targetId: string };
      readonly effects: readonly AcEffect[];
      /** Bindings captured before the choice opened (rule 608.2). */
      readonly bindings?: Readonly<Record<string, string>>;
      /** Chosen target the source card was played with (rule 113.6). */
      readonly targetId?: string;
      /** Event card captured from the triggering event (rule 603). */
      readonly eventCardId?: string;
      /** The event's source card ("that Clash card's controller"). */
      readonly eventSourceId?: string;
      /** Second declared target (two-target attachments, rule 113.6b). */
      readonly hostTargetId?: string;
    }
  | {
      readonly id: string;
      readonly kind: "count";
      readonly playerId: PlayerId;
      readonly sourceId: string;
      readonly declaredTargetIds?: readonly string[];
      readonly selectedCardIds?: readonly string[];
      readonly friendlyAnchor?: PlayerId;
      readonly prompt: string;
      /** Upper bound of the declaration (0..max); live at resolve time. */
      readonly max: number;
      /** Effects that resolve once the number is declared. */
      readonly then: readonly AcEffect[];
      /** Bindings captured before the choice opened (rule 608.2). */
      readonly bindings?: Readonly<Record<string, string>>;
      readonly targetId?: string;
      readonly eventCardId?: string;
      readonly eventSourceId?: string;
      readonly hostTargetId?: string;
    }
  | {
      readonly id: string;
      readonly kind: "division";
      readonly playerId: PlayerId;
      readonly sourceId: string;
      readonly declaredTargetIds?: readonly string[];
      readonly selectedCardIds?: readonly string[];
      readonly friendlyAnchor?: PlayerId;
      readonly prompt: string;
      readonly total: number;
      readonly candidates: readonly string[];
      readonly maxTargets: number;
      /** One damage effect's shared barrier allocation across its recipients. */
      readonly sharedPrevention?: {
        readonly barrierId: string;
        readonly targetAmounts: Readonly<Record<string, number>>;
        readonly damageEffect: Extract<AcEffect, { readonly type: "dealDamage" }>;
        readonly damageContext: Omit<EffectContext, "state">;
      };
      /** Shared Clash prevention reserves recipient amounts, then source amounts. */
      readonly sharedClashPrevention?: {
        readonly barrierId: string;
        readonly targetId?: string;
        readonly amounts: Readonly<Record<string, number>>;
      };
      /** 610.7: allocation among damage sources, not Barrage targets. */
      readonly prevention?: {
        readonly targetId: string;
        readonly barrierIndex: number;
        readonly sourceAmounts: Readonly<Record<string, number>>;
      };
    }
) & {
  /** 107.3: retain the activation's declaration through suspended decisions. */
  readonly xValue?: number;
  readonly publicReveals?: readonly PublicRevealReference[];
  readonly sourceHostReference?: { readonly id: string; readonly objectVersion: number };
  /** Object referenced by the captured trigger event, independently of chosen targets. */
  readonly eventCardObjectVersion?: number;
  /** Identity of the Standby object answered when this response was declared. */
  readonly answeredStandbyId?: string;
  /** Chosen objects of the answered play, captured with their rule 400.6 versions. */
  readonly answeredTargets?: Readonly<Record<string, number>>;
  readonly sourceObjectVersion?: number;
  readonly sourceReferenceObjectVersion?: number;
  readonly targetObjectVersions?: Readonly<Record<string, number>>;
  /** Copies can keep an old object in one target slot and choose its new object in another. */
  readonly targetObjectVersionsByIndex?: Readonly<Record<number, number>>;
  readonly answeredPlayInitialCost?: number;
  readonly drawnAtPlay?: number;
  readonly paidResourceIds?: readonly string[];
  readonly playCostTotal?: number;
  readonly paidResourceColors?: readonly AcColor[];
  /** Origin of this actual play; copying an Action is not playing it. */
  readonly playedFrom?: AcZone;
  readonly resolvedController?: PlayerId;
  readonly initialAttackSnapshots?: Readonly<Record<string, number>>;
  readonly eventAmount?: number;
  readonly eventWeaponIds?: readonly string[];
  readonly continuations?: readonly {
    effects: readonly AcEffect[];
    context: Omit<EffectContext, "state">;
  }[];
};

export interface MoveLogEntry {
  readonly sequence: number;
  readonly playerId?: PlayerId;
  readonly type: string;
  readonly message: string;
  readonly public: boolean;
  /** Confirmed public damage, retained after combat cleanup for presentation. */
  readonly damage?: { readonly targetId: string; readonly amount: number };
  /** Public, resolved counter transfer for presentation; never drives rules. */
  readonly counterMove?: {
    readonly kind: string;
    readonly amount: number;
    readonly fromId: string;
    readonly toId: string;
  };
}

export interface MatchState {
  /** 103.5: declarations are public; card selections remain private until replacement. */
  /** Present until the last pre-draw choice and its continuations have resolved. */
  openingQueue?: PlayerId[];
  mulliganDeclarations: Partial<Record<PlayerId, boolean>>;
  mulliganSelections: Partial<Record<PlayerId, readonly string[]>>;
  mulligansResolved: boolean;
  clashgroundPlaysForbidden: boolean;
  drawsRestrictedUntil?: Partial<Record<PlayerId, true>>;
  clashgroundPlayLocks: {
    readonly playerIds: readonly PlayerId[];
    readonly grantedBy: PlayerId;
    readonly expires: "permanent" | "startOfGrantedNextTurn";
  }[];
  /** Historical token records support queued event information; these are not live objects. */
  retiredTokens: Record<string, RuntimeCard>;
  /** Defeated cards stay in play until their Defeat choices finish (504.2g). */
  /** A non-clash damage instruction can finish before the next 706
   * check. Remember lethal hits on the same objects, grouped by source instruction. */
  lethalNonClashBatches?: Record<string, number>[];
  pendingDefeats: Array<{
    cardId: string;
    destination: "oblivion" | "banished";
    returnEngaged?: boolean;
    shuffleAfterDefeat?: true;
  }>;
  pendingZoneReturns: Array<{
    cardId: string;
    objectVersion: number;
    previousZone: "clash" | "accessory" | "clashground" | "resource";
    untilId: string;
    untilObjectVersion: number;
    effectController: PlayerId;
  }>;
  pendingBanished: string[];
  pendingBanishedSnapshots: Record<string, { card: RuntimeCard; keywords: readonly AcKeyword[] }>;
  banishedThisTurn: Record<PlayerId, number>;
  readonly id: string;
  /**
   * Adapter-persisted monotonic version bookkeeping: incremented by the
   * server engine on every applied command. Commands that apply without a
   * log entry (startGame) must still advance it — persistence derives its
   * CAS version from this field, so moveLog length alone would replay
   * versions and silently drop updates.
   */
  stateID?: number;
  readonly cards: Record<string, RuntimeCard>;
  readonly definitions: Record<string, AcCardDefinition>;
  readonly players: Record<PlayerId, RuntimePlayer>;
  /** Instance ids per player's deck, top of deck first. */
  readonly deckOrder: Record<PlayerId, string[]>;
  /** Oblivion cards in top-first order (403.2, 704.26). */
  readonly oblivionOrder: Record<PlayerId, string[]>;
  extraTurns: PlayerId[];
  manifestedThisTurn: Record<PlayerId, boolean>;
  namedManifestThisTurn?: Partial<Record<PlayerId, string[]>>;
  forbiddenPlayNames?: Partial<Record<PlayerId, string[]>>;
  activePlayer: PlayerId;
  /** Global turn counter; increments when the turn passes to the next player. */
  turnNumber: number;
  phase: AcPhase;
  clash: ClashState | null;
  standby: StandbyItem[];
  /**
   * Triggered abilities waiting to resolve (rule 603.3): enqueued in APNAP
   * batches and resolved from the top at the next command boundary.
   * Damage-Step Defeat, Victory, and Challenge effects share that batch.
   */
  pendingTriggers: PendingTrigger[];
  /** Prefix already placed in Standby order; new triggers form the next APNAP batch. */
  placedTriggerCount: number;
  /** Cards played per player per card type this turn (static play limits). */
  healthGainedThisTurn: Record<PlayerId, number>;
  healthLostThisTurn: Record<PlayerId, number>;
  basicActionsPlayedThisTurn: Record<PlayerId, number>;
  /** Non-Relic Accessories played or set this turn, independent of observing sources. */
  nonRelicAccessoriesPlayedOrSetThisTurn: Record<PlayerId, number>;
  /** Harbinger Clash token hits on Contenders, independent of observing sources. */
  harbingerTokenClashHitsThisTurn: Record<PlayerId, number>;
  /** Creation events by effect controller, keyed by JSON [token type, name]. */
  tokenCreationEventsThisTurn: Record<PlayerId, Record<string, number>>;
  activationColorsThisTurn?: Record<PlayerId, Record<string, AcColor[]>>;
  /** Tracks entries, including cards put directly into play. */
  clashgroundsEnteredThisTurn?: Partial<Record<PlayerId, boolean>>;
  cardsPlayedThisTurn: Record<PlayerId, Partial<Record<AcCardType, number>>>;
  /** Declarations count even if the played card is later negated or leaves play. */
  cardsPlayedByNameThisTurn: Record<PlayerId, Record<string, number>>;
  cardsPlayedBySubtypeThisTurn: Record<
    PlayerId,
    Partial<Record<AcAccessorySubtype | AcActionSubtype, number>>
  >;
  /** Cards discarded by each player this turn (rule 608 discard-matter triggers). */
  discardedThisTurn: Record<PlayerId, number>;
  drawnThisTurn: Record<PlayerId, number>;
  discardedObjectsThisTurn: Record<string, number>;
  sentObjectsThisTurn?: Record<string, number>;
  readiedClashesThisTurn?: Partial<Record<PlayerId, Record<string, true>>>;
  /** Cards controlled by each player that were sent to Oblivion this turn. */
  sentToOblivionThisTurn: Record<PlayerId, number>;
  clashSentThisTurn?: Partial<Record<PlayerId, number>>;
  clashAmbushedThisTurn?: number;
  ambushFromHand?: Partial<Record<PlayerId, true>>;
  /** Actual own-Clash-Zone to own-hand movements, after zone replacement. */
  clashReturnedToHandThisTurn: Record<PlayerId, number>;
  /** Actual Clash entries, credited to the entry controller even after leaving play. */
  clashEnteredThisTurn: Record<PlayerId, number>;
  /**
   * The pending "the next card you play this turn costs N less" grants per
   * player; consumed by the first matching play cost (rule 115.4).
   */
  nextAttachReduction: Record<PlayerId, Partial<Record<AcColor, number>> | undefined>;
  nextReduction: Record<
    PlayerId,
    Array<{
      cardAlternatives?: Extract<AcEffect, { type: "nextCostReduction" }>["cardAlternatives"];
      playAtZero?: true;
      amount: number;
      color?: AcColor;
      cardTypes?: readonly AcCardType[];
      actionSubtypes?: readonly AcActionSubtype[];
      nameIncludes?: string;
      planets?: readonly string[];
      expiresAtTurn?: number;
      scope?: "play" | "trapActivation";
    }>
  >;
  playPermissions: {
    readonly fromZone?: "banished" | "oblivion" | "accessory" | "resource";
    readonly resourceUse?: { readonly sourceId: string; readonly key: string };
    readonly cardId: string;
    readonly objectVersion: number;
    readonly playerId: PlayerId;
    readonly turn: number;
    readonly anyColor: boolean;
    readonly free?: true;
    readonly banishOnLeave: boolean;
    readonly untilNextTurn?: true;
    readonly reducePips?: readonly AcColor[];
    readonly banishOnResolution?: true;
    readonly additionalResourceCost?: AcResourceCost;
  }[];
  pendingTurnStart: boolean;
  pendingDrawStep?: boolean;
  pendingExpansionDraw: boolean;
  responseWindow: ResponseWindow | null;
  pendingChoices: PendingChoice[];
  portalOpen: boolean;
  portalActivatedThisTurn?: boolean;
  firstClashPlays?: Partial<
    Record<
      PlayerId,
      Partial<Record<"all" | "multicolorAlphaOrHarbinger", { id: string; version: number }>>
    >
  >;
  nextWeaponGrants?: {
    readonly playerId: PlayerId;
    readonly sourceId: string;
    readonly effect: Extract<AcEffect, { type: "grantOnNextWeapon" }>;
  }[];
  nextEntryGrants?: {
    playerId: PlayerId;
    sourceId: string;
    grant: Extract<AcEffect, { type: "grantNextEntry" }>;
  }[];
  nextClashPipSubstitution?: Partial<
    Record<PlayerId, { color: AcColor; healthLoss: number; sourceId: string }>
  >;
  clashToBottomByController?: Partial<Record<PlayerId, boolean>>;
  moveLog: MoveLogEntry[];
  /** Keys of once-per-turn abilities already used this turn (key: cardId#abilityIndex). */
  clashgroundsLeftPlayThisTurn?: Partial<Record<PlayerId, number>>;
  /** Count every card diminished, including a batch with several Discover effects. */
  resolvedWrathThisTurn?: Partial<Record<PlayerId, true>>;
  preventedByAccessoryThisTurn?: Partial<Record<PlayerId, true>>;
  endOfTurnReadies?: {
    readonly sourceId: string;
    readonly controller: PlayerId;
    readonly cardId: string;
    readonly objectVersion: number;
  }[];
  firstClashDamageThisTurn?: Record<string, true>;
  markedOpposingClashThisTurn?: Partial<Record<PlayerId, true>>;
  exhaustedOwnCardThisTurn?: Partial<Record<PlayerId, true>>;
  sentOwnClashThisTurn?: Partial<Record<PlayerId, true>>;
  resolvedVictoryThisTurn?: Partial<Record<PlayerId, true>>;
  contenderWeaponEnteredThisTurn?: true;
  /** Count triggered abilities, even when their resolution is negated. */
  victoryTriggersThisTurn?: Partial<Record<PlayerId, number>>;
  diminishedThisTurn?: Partial<Record<PlayerId, { clash: number; nonClash: number }>>;
  discoversResolvedThisTurn?: Partial<Record<PlayerId, number>>;
  clashDamageToOpponentThisTurn?: Partial<Record<PlayerId, number>>;
  graftActivationsThisTurn?: Partial<Record<PlayerId, number>>;
  oncePerTurnUsed: Record<string, boolean>;
  /** 610.7: one resolved finite prevention total shared by all recipients. */
  sharedDamageBarriers: {
    readonly source?: Extract<AcEffect, { type: "preventNextGlobalDamage" }>["source"];
    readonly id: string;
    readonly controller: PlayerId;
    readonly sourceId: string;
    readonly damageType: "clash" | "non-clash" | "any";
    readonly expires: "endOfTurn" | "endOfClash";
    readonly dealer?: { readonly cardId: string; readonly version: number };
    readonly putOnBottomIfNoDamage?: true;
    remaining: number;
  }[];
  /** Rule 306.5 - target ids already buffed by a Clash Buff this turn. */
  buffedTargetsThisTurn: Record<string, boolean>;
  /**
   * Affiliations of the Clash cards defeated this turn (one entry per
   * defeat, across both players); resets each turn. Read by the
   * `defeatedCount` condition.
   */
  // Older saves stored a single symbol or null, never one item per symbol.
  defeatedThisTurn: (readonly AcAffiliation[] | AcAffiliation | null | undefined)[];
  defeatedCountersThisTurn: Record<string, number>[];
  defeatedOrSentClashTokensThisTurn?: string[];
  /** True when that player declared an attack against a Contender this turn. */
  attackedCardIdsThisTurn: string[];
  /** Absolute declaration ceilings installed by effects during this turn. */
  attackDeclarationLimitByPlayer: Partial<Record<PlayerId, number>>;
  attackedContenderThisTurn: Record<PlayerId, boolean>;
  /**
   * Attacks each player has declared this turn (rule 504.1), Contender or
   * Clash card alike; incremented at attack declaration (before the attack's
   * Trigger-Attack resolves, so "the second attack you have declared this
   * turn" conditions read the declaring attack's number) and reset when the
   * turn changes. Read by the `attacksDeclaredThisTurn` condition.
   */
  attacksDeclaredByPlayer: Record<PlayerId, number>;
  /**
   * Non-clash damage each player's cards have dealt this turn, credited at
   * application (prevented damage is not dealt). Backs the
   * `nonClashDamageDealtThisTurn` stat amount ("X is the total amount of
   * non-Clash damage you've dealt this turn"); reset when the turn changes.
   */
  /** Actual damage by source instance this turn; prevented damage is excluded. */
  damageDealtBySourceThisTurn: Record<string, number>;
  endOfTurnBanishes: {
    readonly thisTurn?: true;
    readonly zone: AcZone;
    readonly cardId: string;
    readonly objectVersion: number;
    readonly controller: PlayerId;
    readonly sourceId: string;
  }[];
  nextNonClashDefeat?: {
    readonly sourceId: string;
    readonly controller: PlayerId;
    readonly effects: readonly AcEffect[];
  }[];
  delayedDefeatTriggers: {
    readonly cardId: string;
    readonly objectVersion: number;
    readonly sourceId: string;
    readonly controller: PlayerId;
    readonly effects: readonly AcEffect[];
    /** 107.3i: retain the declaration that created this delayed trigger. */
    readonly xValue?: number;
    readonly turn: number;
    readonly thisClashOnly?: true;
  }[];
  delayedClashDamageTriggers: {
    readonly cardId: string;
    readonly objectVersion?: number;
    /** A one-shot damage watch also accepts non-clash and friendly Contender damage. */
    readonly anyDamage?: true;
    readonly sourceId: string;
    readonly controller: PlayerId;
    readonly effects: readonly AcEffect[];
    /** 107.3i: retain the declaration that created this delayed trigger. */
    readonly xValue?: number;
    readonly turn: number;
  }[];
  nonClashDamageDealtByPlayer: Record<PlayerId, number>;
  /** A resolved turn-long rule prevents positive Clash modifiers for these controllers. */
  preventClashStatIncreases: Record<PlayerId, boolean>;
  /**
   * The card type of each attack declared this turn, in declaration order.
   * Backs the `attackerCardTypes` filter of the `attacksDeclaredThisTurn`
   * condition (official errata: "the second attack you have declared with a
   * Clash card"); reset when the turn changes.
   */
  attackAttackerTypesByPlayer: Record<PlayerId, readonly AcCardType[]>;
  /** Mulberry32 RNG state; seeded for deterministic shuffles and discards. */
  rngState: number;
  nextInstanceNumber: number;
  nextChoiceNumber: number;
  nextLogNumber: number;
  nextStandbyNumber: number;
}

export interface EffectContext {
  publicReveals?: readonly PublicRevealReference[];
  /** Attachment host as a card object when the source's trigger was collected. */
  readonly sourceHostReference?: { readonly id: string; readonly objectVersion: number };
  /** 603.6: event references do not follow a card through another zone change. */
  readonly eventCardObjectVersion?: number;
  /** Identity of the Standby object answered when this response was declared. */
  readonly answeredStandbyId?: string;
  /** Chosen objects of the answered play, captured with their rule 400.6 versions. */
  readonly answeredTargets?: Readonly<Record<string, number>>;
  readonly sourceObjectVersion?: number;
  /** Source reference advanced only by this sequence's explicit self/source moves. */
  sourceReferenceObjectVersion?: number;
  readonly targetObjectVersions?: Readonly<Record<string, number>>;
  /** Copies can keep an old object in one target slot and choose its new object in another. */
  readonly targetObjectVersionsByIndex?: Readonly<Record<number, number>>;
  readonly answeredPlayInitialCost?: number;
  readonly drawnAtPlay?: number;
  readonly paidResourceIds?: readonly string[];
  readonly playCostTotal?: number;
  readonly paidResourceColors?: readonly AcColor[];
  /** Origin of this actual play; copying an Action is not playing it. */
  readonly playedFrom?: AcZone;
  /** Initial attack at trigger time, used if the referenced object leaves play. */
  readonly initialAttackSnapshots?: Readonly<Record<string, number>>;
  /** Player named by the event, captured independently of later control changes. */
  readonly eventPlayerId?: PlayerId;
  /** Resolve another card's effects as controlled by this player, without transferring it. */
  readonly resolvedController?: PlayerId;
  /** Actual amount carried by the triggering event, retained through choices. */
  readonly eventAmount?: number;
  readonly eventWeaponIds?: readonly string[];
  readonly declaredTargetIds?: readonly string[];
  readonly selectedCardIds?: readonly string[];
  readonly state: MatchState;
  /** Controller of the source card/effect ("you" on the card, rule 112.10). */
  readonly playerId: PlayerId;
  /**
   * Overrides which player "friendly"/"opponent" selectors resolve against
   * during this resolution — used by resolution-time player choices, where
   * the choosing player is not the source's controller (each-player
   * turn-start choices).
   */
  readonly friendlyAnchor?: PlayerId;
  readonly sourceId: string;
  /** Player-chosen target for `chosen` selectors (rule 113). */
  readonly targetId?: string;
  /**
   * Ordered chosen targets for multi-target activations: the k-th top-level
   * effect resolves its `chosen` selector against the k-th entry.
   */
  readonly effectTargets?: readonly (string | undefined)[];
  /** Parallel to effectTargets: the host binding of two-target attachments. */
  readonly effectHostTargets?: readonly (string | undefined)[];
  /** Host card id for an executing two-target attachment (rule 113.6b). */
  readonly hostTargetId?: string;
  /** Card an event happened to, for event-scoped triggers. */
  readonly eventCardId?: string;
  /** The event's own source card ("that Clash card" that dealt/attacked). */
  readonly eventSourceId?: string;
  /** Declared X value for "x" effect amounts and X costs (rule 107.3). */
  readonly xValue?: number;
  /**
   * Cards captured by earlier effects in the same resolution (`bind`, rule
   * 608.2); read by `boundProperty` amounts.
   */
  readonly bindings?: Readonly<Record<string, string>>;
  /**
   * Scratch written by a handToDeck effect and read by a following
   * movedCount amount within the same ability resolution ("draw that many").
   * Not readonly on purpose: the ability's context carries it forward.
   */
  movedCount?: number;
  /** Actual tokens created by the latest creation instruction. */
  createdTokenCount?: number;
  movedResourceCostTotal?: number;
  movedAttackPower?: number;
  /** Whether a card in the latest diminish instruction had its own Discover ability. */
  diminishedHadDiscover?: boolean;
  /**
   * Cards discarded by the most recent `discard` effect in this ability
   * resolution ("-1/-1 for each card discarded this way").
   */
  discardedCount?: number;
  countersAddedCount?: number;
  countersRemovedCount?: number;
  /**
   * The number the controller declared to a pending `chooseCount` choice in
   * this ability resolution ("You may discard any number of cards ...").
   */
  chosenCount?: number;
}

export type AcCommand =
  | AcJudgeCommand
  | { readonly type: "startGame" }
  | { readonly type: "declareMulligan"; readonly playerId: PlayerId; readonly take: boolean }
  | { readonly type: "mulligan"; readonly playerId: PlayerId; readonly cardIds: readonly string[] }
  | { readonly type: "deployResource"; readonly playerId: PlayerId; readonly cardId: string }
  | {
      readonly type: "playCard";
      readonly costReductionSacrificeIds?: readonly string[];
      readonly resourcePayment?: readonly AcResourcePayment[];
      /** Pay the full cost instead of using an optional self discount. */
      readonly declineZeroCost?: boolean;
      readonly declineSelfCostReduction?: boolean;
      /** Decline selected independent optional conditional discounts. */
      readonly declinedConditionalDiscounts?: readonly number[];
      /** Number of eligible per-card pip reductions to apply; omitted applies all. */
      readonly selfCostReductionCount?: number;
      readonly modeIndex?: number;
      readonly modeIndices?: readonly number[];
      readonly sendCostCardIds?: readonly string[];
      readonly playerId: PlayerId;
      readonly cardId: string;
      readonly targetId?: string;
      readonly discardCostIds?: readonly string[];
      /** Second and further declared targets of two-target plays (113.6b). */
      readonly targetIds?: readonly string[];
      readonly xValue?: number;
      /**
       * Alternate cost payment (rule 115.5): the Clash cards sent to
       * Oblivion instead of paying the resource cost.
       */
      readonly alternateCostCardIds?: readonly string[];
      readonly manifest?: true;
      readonly manifestCardIds?: readonly string[];
      /** 704.39e, choose one replacement when two different Manifest costs exist. */
      readonly manifestIndex?: number;
      /** Original nonmatching pips being paid with the granted color. */
      readonly substitutePips?: readonly AcColor[];
    }
  | { readonly type: "setCard"; readonly playerId: PlayerId; readonly cardId: string }
  | {
      readonly type: "respond";
      readonly alternateCostCardIds?: readonly string[];
      readonly manifest?: true;
      readonly manifestCardIds?: readonly string[];
      /** 704.39e, choose one replacement when two different Manifest costs exist. */
      readonly manifestIndex?: number;
      /** Original nonmatching pips being paid with the granted color. */
      readonly substitutePips?: readonly AcColor[];
      readonly resourcePayment?: readonly AcResourcePayment[];
      /** Pay the full cost instead of using an optional self discount. */
      readonly declineZeroCost?: boolean;
      readonly declineSelfCostReduction?: boolean;
      /** Decline selected independent optional conditional discounts. */
      readonly declinedConditionalDiscounts?: readonly number[];
      /** Number of eligible per-card pip reductions to apply; omitted applies all. */
      readonly selfCostReductionCount?: number;
      readonly discardCostIds?: readonly string[];
      readonly playerId: PlayerId;
      readonly cardId: string;
      readonly targetId?: string;
      readonly targetIds?: readonly string[];
      readonly healthReduction?: number;
      /** Trap mode selected before targets and payment (702.1a). */
      readonly modeIndex?: number;
      readonly modeIndices?: readonly number[];
      readonly sendCostCardIds?: readonly string[];
      readonly costReductionSacrificeIds?: readonly string[];
      readonly xValue?: number;
    }
  | { readonly type: "activatePortal"; readonly playerId: PlayerId }
  | {
      readonly type: "attachWeapon";
      readonly playerId: PlayerId;
      readonly weaponId: string;
      /** When omitted, use the first payable printed price. */
      /** 119.2e.2: remove one Temper Counter for the specified color. */
      readonly spendTemper?: AcColor;
      readonly spendTemperCount?: number;
      readonly spendCounters?: AcAttachCounterPayment;
      readonly diminishForAttach?: number;
      readonly sendForAttachId?: string;
      readonly banishForAttachIds?: readonly string[];
      readonly costOption?: AcAttachOption;
      readonly targetId: string;
    }
  | {
      readonly type: "detachWeapon";
      readonly playerId: PlayerId;
      readonly weaponId: string;
      readonly sendForAttachId?: string;
      readonly banishForAttachIds?: readonly string[];
      readonly costOption?: AcAttachOption;
    }
  | {
      readonly type: "initiateClash";
      readonly playerId: PlayerId;
      readonly attackerId: string;
      readonly targetId: string;
    }
  | {
      readonly type: "declareObstructors";
      readonly playerId: PlayerId;
      readonly obstructorIds: readonly string[];
    }
  | {
      readonly type: "activateAbility";
      readonly resourcePayment?: readonly AcResourcePayment[];
      readonly useFreeAction?: true;
      readonly declineGraftTemper?: true;
      readonly sendCostCardIds?: readonly string[];
      readonly discardCostIds?: readonly string[];
      readonly playerId: PlayerId;
      readonly cardId: string;
      readonly abilityIndex: number;
      /** 0 pays the default cost; 1..N select alternateCosts. */
      readonly costIndex?: number;
      readonly targetId?: string;
      /** Ordered chosen targets for abilities with several chosen effects. */
      readonly targetIds?: readonly string[];
      readonly xValue?: number;
    }
  | { readonly type: "pass"; readonly playerId: PlayerId }
  | { readonly type: "endTurn"; readonly playerId: PlayerId }
  | {
      readonly type: "resolveChoice";
      readonly playerId: PlayerId;
      readonly choiceId: string;
      /** Explicit resources for an accepted optional resource cost. Omit for automatic payment. */
      readonly resourcePayment?: readonly AcResourcePayment[];
      /** Declaration and payment for a card played during effect resolution. */
      readonly play?: Omit<
        Extract<AcCommand, { type: "playCard" }>,
        "type" | "playerId" | "cardId"
      >;
      readonly optionId?: string;
      readonly orderedIds?: readonly string[];
      readonly division?: Readonly<Record<string, number>>;
      /** Ordered groups; each group is first-to-last in native draw order. */
      readonly deckOrder?: Readonly<Record<string, readonly string[]>>;
    }
  | { readonly type: "concede"; readonly playerId: PlayerId };

export interface CommandResult {
  /** Present only for a read-only payment quote. */
  readonly resourceCost?: AcResourceCost;
  readonly success: boolean;
  readonly error?: string;
  readonly state: MatchState;
}

/** Trigger event dispatched by the engine; mirrors card-facing AcTriggerEvent. */
export interface TriggerEvent {
  /** Version in the first destination zone for a prepared simultaneous move. */
  readonly eventCardObjectVersion?: number;
  readonly eventPlayerId?: PlayerId;
  readonly fromZone?: AcZone;
  readonly enteredByAmbush?: boolean;
  readonly eventWeaponIds?: readonly string[];
  /** Last known characteristics before the event card left play. */
  readonly cardBeforeMove?: RuntimeCard;
  /** Last known characteristics of the entering object for Oblivion observers.
   * Unlike a leave event, the sources that can observe are post-move. */
  readonly observedBeforeMove?: RuntimeCard;
  readonly initialAttackBeforeMove?: number;
  readonly gainedSynthoriaBeforeMove?: boolean;
  readonly keywordsBeforeMove?: readonly AcKeyword[];
  readonly grantedAbilitiesBeforeMove?: readonly AcAbility[];
  readonly suppressedBeforeMove?: boolean;
  readonly event: AcTriggerEvent;
  /** 703.4a.1: cancel the entering play's trigger effects, without stopping entry. */
  readonly negateEnterEffects?: boolean;
  /** Source of the effect, separate from the Contender that gained health. */
  readonly effectSourceId?: string;
  /** Controller of the resolving effect that caused the event, excluding costs. */
  readonly effectController?: PlayerId;
  readonly sourceId?: string;
  readonly eventCardId?: string;
  /** Damage amount for dealtClashDamage/dealtNonClashDamage/contenderDamaged events. */
  readonly amount?: number;
  /** Played card type for cardPlayed events (matches AcTrigger's discriminator). */
  readonly cardType?: AcCardType;
  readonly firstBasicActionThisTurn?: boolean;
  readonly firstActionThisTurn?: boolean;
  readonly firstNonClashThisTurn?: boolean;
  readonly firstHealthGainThisTurn?: boolean;
  readonly replacedOpposingClashground?: boolean;
  readonly firstOfTypeInBatch?: boolean;
  readonly diminishedBatch?: Readonly<Record<string, number>>;
  readonly firstNonClashDefeatInBatch?: boolean;
  readonly firstDiminishedCategoryThisTurn?: "clash" | "nonClash";
  readonly firstDiscoverThisTurn?: boolean;
  readonly declaredPhase?: AcPhase["name"];
  /** Damage kind for contenderDamaged events (matches AcTrigger's discriminator). */
  readonly combatKind?: "clash" | "non-clash";
}

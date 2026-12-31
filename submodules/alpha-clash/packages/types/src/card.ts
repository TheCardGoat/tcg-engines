/**
 * Alpha Clash TCG data model.
 *
 * See the Comprehensive Rulebook v8.0 and the owner rules skill.
 * The model intentionally makes illegal card shapes unrepresentable: each
 * card type is a refinement carrying only the characteristics that type has
 * (rule 109.3, 300-310).
 */

/** Rule 105 (v8): five colors; a colorless card has an empty color array. */
export type AcColor = "white" | "blue" | "black" | "red" | "green";

/** Rule 208.1a - the seven affiliations. */
export type AcAffiliation =
  | "alpha"
  | "alpha-hunter"
  | "rogue"
  | "discarded"
  | "harbinger"
  | "progenitor"
  | "dragon";

/**
 * Official print rarities as published on physical cards (Common through Iconic
 * Rare), plus the promo/starter treatment rarities tracked by distributors.
 */
export type AcRarity =
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "iconic-rare"
  | "alpha-rare"
  | "axo"
  | "starter-rare"
  | "legendary"
  | "promo";

/** Rule 204.2a - the five card types. */
export type AcCardType = "contender" | "clash" | "clashground" | "accessory" | "action";

/** Rules 304-310 - Accessory subtypes. */
export type AcAccessorySubtype = "trap" | "weapon" | "relic" | "contender-weapon";

/** Rules 306–308, 311. */
export type AcActionSubtype = "basic" | "quick" | "clash-buff" | "empowerment";

/** Rules 114.1, 304.8, 308.3 - response trigger tags. */
export type AcCounterTag = "counter-attack" | "counter-play" | "counter-trap";

/** Rule 704 - keyword abilities implemented by the engine. */
export type AcKeyword =
  | "consume"
  | "toss"
  | "ambush"
  | "awe-factor"
  | "barrage"
  | "bound"
  | "breakthrough"
  | "brutal"
  | "close-combat"
  | "daunting"
  | "enrage"
  | "exclusive"
  | "flight"
  | "fortitude"
  | "interception"
  | "irrefutable"
  | "magnitude"
  | "merge"
  | "resonance"
  | "necrotic"
  | "observant"
  | "recover"
  | "restore"
  | "rivaled"
  | "safeguard"
  | "shroud"
  | "siege"
  | "superspeed"
  | "torment"
  | "undisputed"
  | "unrivaled";

/** Rule 400.1 - the eleven zones. The Portal is tracked as a status flag. */
export type AcZone =
  | "contender"
  | "clashground"
  | "clash"
  | "accessory"
  | "resource"
  | "hand"
  | "deck"
  | "oblivion"
  | "banished"
  | "standby";

/**
 * Effect controllers: relative to the source, both players, whoever's turn
 * it is, or the controller of the triggering event's card ("that Clash
 * card's controller").
 */
export type AcController = "friendly" | "opponent" | "any" | "active" | "eventSource";

/** Rule 115.6 / 202 - initial resource cost with optional colored pips inside it. */
export interface AcResourceCost {
  /** 105.2c, 106.1a: choose distinct generated colors for this payment. */
  readonly distinctColors?: true;
  readonly total: number;
  readonly pips?: Readonly<Partial<Record<AcColor, number>>>;
  /**
   * Rule 107.3/115.4 - the cost includes an [X] the controller declares when
   * playing/activating; the paid total is `total + xValue`.
   */
  readonly x?: boolean;
}

export interface AcComparison {
  readonly operator: "eq" | "gt" | "gte" | "lt" | "lte";
  readonly value: number;
}

/**
 * Target selectors for effects. Card targets resolve to runtime card ids;
 * `self` resolves to the source card, or to the attached host when the source
 * is an attached Weapon/Contender Weapon (rules 305.5, 703.2).
 */
export type AcTarget =
  | { readonly type: "deckBottom"; readonly controller: AcController }
  | { readonly type: "boundContender"; readonly controllerBinding: string }
  | {
      /** A separate targeting instruction declared before payment (601.1c). */
      readonly type: "declared";
      /** Optional targeting may omit this trailing declaration (113.6a). */
      readonly optional?: true;
      readonly index: number;
      readonly selector: Extract<
        AcTarget,
        { type: "card" | "contender" | "contenderOrClash" | "player" }
      >;
    }
  | {
      readonly type: "selected";
      readonly recheckVersions?: true;
      /** Recheck only the declared side of a paired instruction. */
      readonly group?: "first" | "second";
      readonly zones?: readonly AcZone[];
      /** Recheck each declared target, including target protection, at resolution. */
      readonly selector?: Extract<AcTarget, { type: "card" }>;
    }
  | { readonly type: "answeredTargets"; readonly selector: Extract<AcTarget, { type: "card" }> }
  | { readonly type: "self" }
  | {
      /**
       * The card carrying the ability itself, even when that card is an
       * attached Accessory (unlike `self`, which resolves to the attached
       * host per rules 305.5/703.2). "This card gets +1/+0 …" printed on an
       * attached Weapon targets the Weapon itself.
       */
      readonly type: "source";
      /** Restrict an explicit source reference to these current zones. */
      readonly zones?: readonly AcZone[];
    }
  | { readonly type: "eventCard"; readonly zones?: readonly AcZone[] }
  /** Weapons attached to the defeated card at the damage event. */
  | { readonly type: "eventWeapons" }
  | { readonly type: "capturedHost" }
  | { readonly type: "attacking" }
  | {
      /**
       * The card captured under an earlier effect's `bind` (rule 608.2),
       * keyed by the binding name ("the revealed card").
       */
      readonly type: "bound";
      readonly binding: string;
    }
  | {
      /** "Target Contender or Clash card": either object, chosen at play. */
      readonly type: "contenderOrClash";
      readonly controller?: AcController;
      readonly chosen?: boolean;
    }
  | {
      /**
       * The Clash cards currently obstructing the clash under way ("each
       * Clash card obstructing it", "the total attack power of all cards
       * obstructing it"). Resolves during obstruct/attacker-buff triggers.
       */
      readonly type: "obstructors";
      readonly controller?: AcController;
      readonly cardTypes?: readonly AcCardType[];
    }
  | {
      readonly type: "contender";
      readonly controller: AcController;
      /** Contender color requirement ("target red Contender"). */
      readonly colors?: readonly AcColor[];
      /** "With more health than your Contender": checked when declared and resolved. */
      readonly healthAboveFriendly?: true;
      /** Resolve against the target declared at play time (rule 113.6). */
      readonly chosen?: boolean;
    }
  | {
      /** Cards controlled by a declared player; the cards are not separate targets. */
      readonly type: "playerCards";
      readonly player: Extract<AcTarget, { type: "declared" | "player" }>;
      readonly selector: Extract<AcTarget, { type: "card" }>;
    }
  | { readonly type: "player"; readonly controller: AcController; readonly chosen?: boolean }
  | {
      readonly type: "card";
      readonly controller?: AcController;
      readonly zones?: readonly AcZone[];
      /** Current Oblivion object created by a discard this turn (703.7a). */
      readonly discardedThisTurn?: true;
      readonly enteredPlayThisTurn?: true;
      /** The same Oblivion object that was sent (not discarded, defeated or diminished) this turn. */
      readonly sentThisTurn?: true;
      /** Exclude resources actually used for the current play. */
      readonly excludePaidResources?: true;
      readonly defeatedInClashThisTurn?: true;
      readonly cardTypes?: readonly AcCardType[];
      readonly colors?: readonly AcColor[];
      /** An empty color array is colorless (105). */
      readonly colorless?: true;
      readonly planets?: readonly string[];
      /** Mixed alternatives on one attach line, e.g. Mecha Drailia / Alpha Hunter. */
      readonly planetOrAffiliation?: {
        readonly planet: string;
        readonly affiliation: AcAffiliation;
      };
      /** Exclude printed planets ("non-[Earth]"). */
      readonly excludePlanets?: readonly string[];
      readonly affiliations?: readonly AcAffiliation[];
      /** Affiliation exclusion ("Non-[Harbinger symbol] Clash cards"). */
      readonly excludeAffiliations?: readonly AcAffiliation[];
      /** Printed character-name requirement (205), independent of the card title. */
      readonly characterName?: string;
      /** Exclude this printed character name (205), independent of the title. */
      readonly excludeCharacterName?: string;
      /** Any one of these printed character names (205), independent of the title. */
      readonly characterNames?: readonly string[];
      /** A literal substring in the card title. */
      readonly nameIncludes?: string;
      readonly excludeNameIncludes?: string;
      /** Any one of these literal title substrings; not printed character names. */
      readonly names?: readonly string[];
      readonly exactNames?: readonly string[];
      /** Only Clash tokens match ("Clash tokens you control"). */
      readonly tokenOnly?: boolean;
      /** Only non-token cards match ("non-token Clash cards"). */
      readonly nonToken?: boolean;
      /** A copied Action in Standby has no associated physical card (708.3). */
      readonly nonCopy?: true;
      readonly hasGraft?: boolean;
      /** 305.10, 704.36b. Target must be able to carry this Weapon. */
      readonly canHostSourceWeapon?: true;
      /** Match only cards that are not attached to another card. */
      readonly unattached?: boolean;
      /** Match cards currently attached to an in-play host. */
      readonly attached?: true;
      /** Match the attached host independently of this card's own controller. */
      readonly attachedTo?: Extract<AcTarget, { type: "card" | "self" | "source" }>;
      /** Subtype exclusion ("target non-Trap Accessory"). */
      readonly excludeSubtypes?: readonly string[];
      /** Subtype requirement ("target Relic"). */
      readonly subtypes?: readonly string[];
      readonly keywords?: readonly AcKeyword[];
      readonly excludeKeywords?: readonly AcKeyword[];
      /** Faction-symbol requirement ("[Sentinel Symbol] Clash cards"). */
      readonly symbols?: readonly string[];
      /**
       * "Clash cards they control" where "they" is the controller of the
       * event's card ("When this card deals clash damage to a player's
       * Contender, that player must send all Clash cards they control ...").
       */
      readonly controllerOfEventCard?: boolean;
      readonly status?: "ready" | "engaged";
      readonly exhausted?: boolean;
      readonly faceDown?: boolean;
      /** true selects the attacker; false excludes it. */
      readonly attacking?: boolean;
      /** This exact card object has a pending Trap activation in Standby. */
      readonly activating?: true;
      /** A physical card currently being played, excluding copies and Trap activations. */
      readonly beingPlayed?: true;
      /** The current attacker or a declared obstructor. */
      readonly attackingOrObstructing?: true;
      /** The attacker or any current defender, including an unobstructed attack target. */
      readonly attackingOrDefending?: true;
      /** Resource-entry restrictions apply to this target (704.19d, 704.25d). */
      readonly canEnterOwnerResource?: true;
      readonly topOfOblivion?: true;
      /** true selects the current attack target; false excludes it. */
      readonly beingAttacked?: boolean;
      /** Defenders are obstructors if declared, otherwise the original target (Appendix A). */
      readonly defending?: boolean;
      /** Current attack power requirement ("attack power of five or more"). */
      readonly attackAtLeast?: number;
      /** Current attack power ceiling ("attack power of three or less"). */
      readonly attackAtMost?: number;
      readonly attackAtMostSourceHost?: true;
      readonly initialAttackAtMostFriendlyAccessories?: true;
      /** Current defense, including modifiers and damage (211.1). */
      readonly defenseAtMost?: number;
      readonly defenseAtMostSourceDefense?: true;
      readonly attackLessThanSource?: boolean;
      /** Initial resource cost ceiling ("cost of three or less"). */
      readonly costAtMost?: number;
      /** Initial cost no greater than this player's live Resource Zone total. */
      /** First play is counted at declaration, independently of entry order. */
      readonly firstClashPlayed?: "all" | "multicolorAlphaOrHarbinger";
      readonly costAtMostResourceCount?: "friendly" | "opponent";
      readonly specificCostAtMostResourceCount?: true;
      readonly costAtMostDiminishedThisTurn?: true;
      readonly costAtMostBinding?: string;
      /** AC8-076 FAC restricts both printed classes, independently of present targets. */
      readonly actionCanTargetInPlay?: true;
      readonly basicOrUnrivaled?: true;
      readonly costAtMostClashDamageToOpponent?: true;
      /** Initial resource cost floor ("cost of five or more"). */
      readonly costAtLeast?: number;
      readonly excludeSelf?: boolean;
      /** "Another" Clash relative to the source Weapon's captured attachment host. */
      readonly excludeSourceHost?: true;
      /** Resolution-time exclusion of a card captured by an earlier effect. */
      readonly excludeBinding?: string;
      /**
       * `chosen` targets must be supplied by the player when the card is
       * played/activated (rule 113); unmarked selectors broadcast over all
       * matching cards (e.g. "your Clash cards get ...").
       */
      readonly chosen?: boolean;
      /** The card carries one or more of this Counter ("with a Bounty Counter"). */
      readonly hasVictoryAbility?: true;
      readonly hasCounter?: string;
      /** Minimum count for `hasCounter`; omitted means at least one. */
      readonly counterAtLeast?: number;
      readonly withoutCounter?: string;
      readonly totalCountersAtLeast?: number;
      /**
       * Cards attached to the named player's Contender ("for each card
       * attached to your Contender").
       */
      readonly attachedToContender?: boolean;
      /**
       * The candidate card has one or more Weapons attached to it ("Cards
       * with Weapons attached get +1/+0", rule 305.5).
       */
      readonly hasGraftedWeapon?: true;
      readonly costComparedToX?: "eq" | "lte";
      readonly hasAttachedWeapon?: boolean;
      readonly hasNonTokenWeapon?: boolean;
      readonly hasTokenWeapon?: boolean;
      readonly weaponCountAtLeast?: number;
      readonly attachedTokenWeaponName?: string;
      readonly excludeOwnTokenWeapon?: string;
      readonly limit?: number;
    };

/** Rule 603 - trigger events implemented by the engine. */
export type AcTriggerEvent =
  | "clashPutOnBottomFromPlay"
  | "banished"
  | "voidTriggered"
  | "enterPlay"
  | "gaveControl"
  | "grafted"
  | "attackDeclared"
  | "hostDealtDamageDuringClash"
  | "hostBeforeClashDamage"
  | "obstructDeclared"
  | "defeated"
  | "putIntoOblivion"
  | "sentToOblivion"
  | "leavesPlay"
  | "victory"
  | "dealtClashDamage"
  | "dealtClashDamageToContender"
  | "dealtDamageToContender"
  | "dealtNonClashDamage"
  | "startOfTurn"
  | "hostReadied"
  | "startOfDrawStep"
  | "endOfTurn"
  | "endOfClash"
  | "contenderFlipped"
  | "portalActivated"
  | "trapActivated"
  | "trapResolved"
  | "cardPlayed"
  | "cardSet"
  | "cardDrawn"
  | "returnedFromOblivion"
  | "cardDiscarded"
  /** One event per player and completed discard instruction or cost. */
  | "cardsDiscarded"
  | "diminished"
  | "discoverResolved"
  | "attached"
  | "detached"
  | "becomesEngaged"
  | "revealedForWrath"
  | "firstWrathResolved"
  | "wrathResolved"
  | "firstOpposingBounty"
  | "firstFriendlyExhaust"
  | "friendlyClashAmbushed"
  | "opposingClashMarked"
  | "firstOwnClashSent"
  | "toxicCountersPlaced"
  | "returnedClashToHand"
  | "firstAccessoryPrevention"
  | "ambushResolved"
  | "targetedByOpponent"
  | "targetedByFriendlyAction"
  | "contenderWouldGainHealth"
  | "contenderGainedHealth"
  | "contenderLostHealth"
  /**
   * "Whenever non-clash damage is dealt to this Contender": fires when damage
   * is applied to a Contender, from the clash and non-clash paths alike.
   */
  | "contenderDamaged";

export type AcTrigger =
  | { readonly event: "cardPlayed"; readonly firstClashgroundPlayThisTurn: true }
  | { readonly event: "enterPlay"; readonly replacedOpposingClashground: true }
  | { readonly event: "clashPutOnBottomFromPlay"; readonly firstOpponentThisTurn: true }
  | { readonly event: "enterPlay"; readonly firstClashgroundThisTurn: true }
  | { readonly event: "enterPlay"; readonly firstContenderWeaponOnOwnTurn: true }
  | {
      readonly event: "dealtClashDamageToContender";
      /** Turn-wide history includes hits before the observing source entered play. */
      readonly firstHarbingerTokenHitThisTurn: true;
    }
  | {
      readonly event: "cardPlayed" | "cardSet";
      /** Shared event history, including events before this source entered play. */
      readonly firstNonRelicAccessoryThisTurn: true;
    }
  | { readonly event: "putIntoOblivion"; readonly fromOutsidePlay: true }
  | { readonly event: "enterPlay"; readonly fromZone: AcZone }
  | { readonly event: "enterPlay"; readonly fromOutsideHand: true }
  | {
      readonly event: "becomesEngaged";
      readonly byControlledEffect: true;
      readonly fromAnotherCard?: true;
    }
  | { readonly event: "discoverResolved"; readonly firstThisTurn: true }
  | { readonly event: "defeated"; readonly firstNonClashDefeatInBatch: true }
  | {
      readonly event: "diminished";
      readonly firstCategoryThisTurn?: "clash" | "nonClash";
      readonly firstOfTypeInBatch?: true;
      /** One trigger per instruction, selecting from its original Oblivion objects. */
      readonly firstInBatch?: true;
    }
  | { readonly event: AcTriggerEvent }
  | { readonly event: "contenderGainedHealth"; readonly firstThisTurn: true }
  | { readonly event: "contenderGainedHealth" | "cardDiscarded"; readonly fromCardType: AcCardType }
  | {
      readonly event: "cardPlayed";
      readonly cardType?: AcCardType;
      readonly subtype?: AcActionSubtype;
      readonly firstBasicActionThisTurn?: true;
      readonly firstActionThisTurn?: true;
      readonly firstNonClashThisTurn?: true;
      readonly duringPrimaryPhase?: true;
    }
  /**
   * "At the start of each player's turn" fires on both turn starts; the
   * plain startOfTurn trigger fires only for its controller's turn.
   */
  | { readonly event: "startOfTurn"; readonly eachPlayer: true }
  | { readonly event: "startOfTurn"; readonly opponentTurn: true }
  | { readonly event: "endOfTurn"; readonly eachPlayer: true }
  | { readonly event: "endOfTurn"; readonly opponentTurn: true }
  | {
      /**
       * Restrict a contenderDamaged trigger to one damage kind ("Whenever
       * non-clash damage is dealt to this Contender"); the plain
       * `{ event: "contenderDamaged" }` form fires for both kinds.
       */
      readonly event: "contenderDamaged";
      readonly combatKind: "clash" | "non-clash";
    };

/**
 * Conditions gate triggered and static abilities (rule 603.4, 604). Contender
 * health thresholds (301.3) are expressed with `healthThreshold` on the
 * ability itself; `magnitude` is rule 704.21.
 */
export type AcCondition =
  | { readonly type: "portalActivatedThisTurn" }
  | { readonly type: "sharesBoundType"; readonly left: string; readonly right: string }
  | { readonly type: "readiedAnotherClashThisTurn" }
  | { readonly type: "boundHasDefeatTrigger"; readonly binding: string }
  | { readonly type: "clashTargetDistracted" }
  | { readonly type: "eventCardDistractedThisTurn" }
  | { readonly type: "setAmbush" }
  | { readonly type: "answeredPlayTargetsHost" }
  | { readonly type: "playedCardTypeThisTurn"; readonly cardType: AcCardType }
  | { readonly type: "noVictoryResolvedThisTurn" }
  | {
      readonly type: "compareCounts";
      readonly left: AcTarget;
      readonly right: AcTarget;
      readonly operator: AcComparison["operator"];
    }
  | { readonly type: "compareContenderHealth"; readonly offset: number }
  | {
      readonly type: "playedNameThisTurn";
      readonly includes?: true;
      readonly name: string;
      readonly comparison: AcComparison;
    }
  | { readonly type: "boundCardHasKeyword"; readonly binding: string; readonly keyword: AcKeyword }
  | { readonly type: "playedFrom"; readonly zone: AcZone }
  | { readonly type: "declaredXAtLeast"; readonly value: number }
  | { readonly type: "paidResourceColor"; readonly color: AcColor }
  | { readonly type: "selectedCardType"; readonly cardType: AcCardType }
  | { readonly type: "boundCardInZone"; readonly binding: string; readonly zone: AcZone }
  | { readonly type: "eventCardIsHost" }
  | { readonly type: "attachedWeaponCount"; readonly comparison: AcComparison }
  | { readonly type: "selfAttached" }
  | { readonly type: "targetDeclared"; readonly index: number }
  | { readonly type: "hostColor"; readonly color: AcColor }
  | { readonly type: "hostControlledBy"; readonly controller: "friendly" | "opponent" }
  /** A Clashground controlled by this player left play earlier this turn. */
  | { readonly type: "clashgroundLeftPlayThisTurn"; readonly controller: "friendly" | "opponent" }
  | { readonly type: "targetDistractedThisTurn" }
  | { readonly type: "targetNameIncludes"; readonly name: string }
  /** Recheck the governing target for a compound printed effect (605.2h). */
  | {
      readonly type: "targetIsLegal";
      readonly target: AcTarget;
      /** An omitted optional target does not stop the governing printed effect. */
      readonly allowOmitted?: true;
    }
  | { readonly type: "countersAddedCountAtLeast"; readonly value: number }
  | { readonly type: "diminishedHadDiscover" }
  | {
      /** Compare amounts evaluated during resolution, including captured move costs. */
      readonly type: "compareAmounts";
      readonly left: AcEffectAmount;
      readonly right: AcEffectAmount;
      readonly operator: AcComparison["operator"];
    }
  | { readonly type: "countersRemovedCountAtLeast"; readonly value: number }
  | {
      /** Cards actually discarded by the current resolution. */
      readonly type: "discardedCountAtLeast";
      readonly value: number;
    }
  | {
      /** Printed card type of a card bound by an earlier effect. */
      readonly type: "boundCardType";
      readonly binding: string;
      readonly cardTypes: readonly AcCardType[];
      readonly subtypes?: readonly string[];
    }
  | {
      readonly type: "banishedCount";
      readonly controller: AcController;
      readonly comparison: AcComparison;
    }
  | {
      /** Compare a card property captured by an earlier effect's binding. */
      readonly type: "boundProperty";
      readonly binding: string;
      readonly property: Extract<AcEffectAmount, { type: "boundProperty" }>["property"];
      readonly comparison: AcComparison;
    }
  | { readonly type: "always" }
  | { readonly type: "targetIsAttacking" }
  | { readonly type: "opposingDefeatThisClash" }
  | { readonly type: "selfReady"; readonly ready: boolean }
  | { readonly type: "magnitudeAtLeast"; readonly value: number }
  | {
      /**
       * The triggering event's card carries one or more of this Counter
       * ("If the attached Weapon is Tempered"). Trigger-only: statics have
       * no event card and never satisfy it.
       */
      readonly type: "eventCardHasCounter";
      /**
       * The named Counter; omit to match any Counter (the engine does not
       * track who placed a Counter, so "a counter you control" resolves to
       * any Counter).
       */
      readonly counter?: string;
    }
  | {
      readonly type: "clashCardCount";
      readonly controller: AcController;
      readonly comparison: AcComparison;
    }
  | {
      /** Compare the current in-play Clash counts of two controllers. */
      readonly type: "compareClashCardCounts";
      readonly controller: "friendly" | "opponent";
      readonly comparedTo: "friendly" | "opponent";
      readonly operator: AcComparison["operator"];
    }
  | { readonly type: "finalThresholdActive" }
  | {
      readonly type: "contenderHealth";
      readonly controller: AcController;
      readonly comparison: AcComparison;
    }
  | {
      /** Clash cards returned from this player's Clash Zone to their own hand this turn. */
      readonly type: "clashReturnedToHandCount";
      readonly controller: AcController;
      readonly comparison: AcComparison;
    }
  | {
      /** Compare live Resource Zone totals, including engaged resources. */
      readonly type: "compareResourceCounts";
      readonly controller: "friendly" | "opponent";
      readonly comparedTo: "friendly" | "opponent";
      readonly operator: AcComparison["operator"];
      /** Added to the compared player's total before comparison. */
      readonly offset?: number;
    }
  | {
      readonly type: "resourceCount";
      readonly controller: AcController;
      readonly comparison: AcComparison;
    }
  | {
      /**
       * The source card's own live stat meets the threshold ("If this card's
       * attack power is ten or more") — evaluated against effective stats.
       */
      readonly type: "selfStatAtLeast";
      readonly stat: "attack" | "defense";
      readonly value: number;
    }
  | {
      /**
       * Sum of the named Counters across the controller's matching cards
       * ("If there are three or more Streak Counters among Clash cards you
       * control").
       */
      readonly type: "counterSum";
      readonly counter: string;
      readonly controller: AcController;
      readonly cardTypes?: readonly AcCardType[];
      readonly comparison: AcComparison;
    }
  | {
      /** The source card itself sits in this zone ("if this card is in your Oblivion"). */
      readonly type: "selfInZone";
      readonly zone: AcZone;
    }
  | {
      /**
       * Whose turn it is: "friendly" matches the source controller's turn,
       * "opponent" the other player's ("During your opponent's turn ...").
       */
      readonly type: "activeTurn";
      readonly owner: "friendly" | "opponent";
    }
  | {
      /**
       * The controller's Contender has a Weapon attached (optionally one
       * carrying the named Counter) — "If your Contender has a Weapon
       * attached to it".
       */
      readonly type: "contenderHasAttachedWeapon";
      readonly controller: "friendly" | "opponent";
      readonly counter?: string;
    }
  | {
      /** The source's Contender has less health than every opponent's. */
      readonly type: "healthBelowOpponent";
    }
  | {
      /** Actual health gained by the source controller this turn. */
      readonly type: "healthGainedThisTurn";
      readonly comparison: AcComparison;
    }
  | {
      /** Actual health lost by the source controller this turn, even if later regained. */
      readonly type: "healthLostThisTurn";
      readonly comparison: AcComparison;
    }
  | {
      /** Actual damage dealt by this source instance during the current turn. */
      readonly type: "damageDealtThisTurn";
      readonly comparison: AcComparison;
    }
  | {
      /** Cards the controller discarded this turn ("discard two or more"). */
      readonly type: "discardCount";
      readonly controller: AcController;
      readonly comparison: AcComparison;
    }
  | {
      /**
       * Cards controlled by the named player that were sent to Oblivion this
       * turn ("if a card you don't control was sent to Oblivion this turn").
       */
      readonly type: "sentToOblivionCount";
      readonly clashOnly?: true;
      readonly controller: AcController;
      readonly comparison: AcComparison;
    }
  | {
      /**
       * Clash cards defeated this turn ("If three or more (Alpha symbol)
       * and/or (Discarded symbol) Clash cards were defeated this turn").
       * Counts across both players; `affiliations` filters the defeated
       * cards' affiliations (omit to count every defeat).
       */
      readonly type: "defeatedCount";
      readonly affiliations?: readonly AcAffiliation[];
      readonly comparison: AcComparison;
      readonly hasCounter?: string;
    }
  | {
      /**
       * The named player's Contender carries this faction symbol ("If your
       * Contender is a [Savior Symbol]") — rule 208.2.
       */
      readonly type: "contenderHasSymbol";
      readonly controller: AcController;
      readonly symbol: string;
    }
  | {
      /** The source card has one or more attached Weapons (rule 305.5). */
      readonly type: "hasAttachedWeapon";
      /**
       * Require the attached Weapon to carry this Counter ("While this has
       * a Tempered Weapon attached ...").
       */
      readonly counter?: string;
      /** Require the attached Weapon to carry this name ("an attached [Nanoshield]"). */
      readonly nameIncludes?: string;
    }
  | {
      /** Counts all cards matching a selector anywhere in the game. */
      readonly type: "cardCount";
      readonly target: AcTarget;
      readonly comparison: AcComparison;
    }
  | {
      /** Declarations count even if the played card is later negated (601.1g). */
      readonly type: "playedSubtypeThisTurn";
      readonly controller: AcController;
      readonly subtype: AcAccessorySubtype | AcActionSubtype;
      readonly comparison: AcComparison;
    }
  | {
      /** Portal state (rule 118). */
      readonly type: "portal";
      readonly open: boolean;
    }
  | {
      /** Rule 119 - checked against the source card's counters. */
      readonly type: "counterCount";
      readonly counter: string;
      readonly comparison: AcComparison;
    }
  | {
      /** Sum one counter type across every card matching a live selector. */
      readonly type: "counterTotal";
      readonly target: AcTarget;
      readonly counter: string;
      readonly comparison: AcComparison;
    }
  | {
      /**
       * The Clash card currently being attacked carries this Counter ("If
       * this card is attacking a card with a Bounty Counter on it").
       */
      readonly type: "clashTargetHasCounter";
      readonly counter: string;
    }
  | {
      /** The source card is the attacker of the current clash (504.4a). */
      readonly type: "isAttacker";
    }
  | {
      /** The source is attacking an opposing Clash card (a Challenge, 504.1). */
      readonly type: "isChallenging";
    }
  | {
      /** The source, or an explicit target, is obstructing the current clash (504.4c). */
      readonly type: "isObstructor";
      readonly target?: AcTarget;
    }
  | {
      /** The source card is the target of the current clash (the attacked card). */
      readonly type: "isAttackTarget";
    }
  | {
      /** The source's host (an attached Weapon's holder) is the attacker (504.4a). */
      readonly type: "hostIsAttacker";
    }
  | {
      /**
       * The source card's attached host has this name substring ("If the
       * attached Clash card is an [Avenging Guy] ...") — an Accessory-side
       * gate on its host's character name.
       */
      readonly type: "hostNameIncludes";
      readonly nameIncludes: string;
    }
  | {
      /**
       * The declared target of the resolving effect has this Counter
       * ("If it's Tempered ..."): evaluated against ctx.targetId inside
       * deferred chooseTarget/conditional effects.
       */
      readonly type: "targetHasCounter";
      readonly counter: string;
    }
  | {
      /**
       * The Standby play this response is answering was a card of this type
       * ("Counter - Play: The next time a Clashground would enter play ...").
       * Gate for counter activations during a response window.
       */
      readonly type: "answeredPlayCardType";
      /** Effective keywords of the answered card at resolution. */
      readonly keywords?: readonly AcKeyword[];
      /** The answered play was declared during its controller's turn. */
      readonly onControllersTurn?: true;
      readonly cardType: AcCardType;
      readonly subtypes?: readonly string[];
      readonly trapActivation?: boolean;
      readonly costAtMost?: number;
      readonly costAtLeast?: number;
      readonly opponentOnly?: boolean;
    }
  | { readonly type: "answeredPlayTargets"; readonly target: Extract<AcTarget, { type: "card" }> }
  | {
      /** Negates an inner condition ("if that player did not ..."). */
      readonly type: "not";
      readonly condition: AcCondition;
    }
  | {
      /** Every inner condition holds ("during your opponent's turn, while in your Accessory Zone ..."). */
      readonly type: "allOf";
      readonly conditions: readonly AcCondition[];
    }
  | {
      /**
       * Cards moved by the most recent zone-move effect in this
       * resolution ("If two or more Clash cards were sent to Oblivion by
       * this effect ..."). Scratch condition: only meaningful mid-effect.
       */
      readonly type: "movedCountAtLeast";
      readonly value: number;
    }
  | {
      /**
       * The chosen target bound for this resolution carries one of these
       * affiliations ("If that card is an (Alpha symbol) Clash card").
       */
      readonly type: "chosenTargetHasAffiliation";
      readonly affiliations: readonly AcAffiliation[];
    }
  | {
      /**
       * The named player declared at least one attack against a Contender
       * this turn ("if that player did not declare an attack targeted at a
       * Contender").
       */
      readonly type: "contenderAttackedThisTurn";
      readonly controller: AcController;
    }
  | {
      /**
       * Attacks the named player has declared this turn ("If this is the
       * second attack you have declared this turn") — rule 504.1. Counts
       * Contender and Clash-card attacks alike; the counter resets when the
       * turn changes, so during a Trigger - Attack it already reads the
       * declaring attack's number.
       *
       * `attackerCardTypes` narrows the count to attacks declared with those
       * card types (the official War, Legion Commander errata counts only
       * attacks "declared with a Clash card", so a Contender attack does not
       * advance it).
       */
      readonly type: "attacksDeclaredThisTurn";
      readonly controller: AcController;
      readonly comparison: AcComparison;
      readonly attackerCardTypes?: readonly AcCardType[];
    }
  | {
      /** The current phase ("... is defeated during a Primary Phase"). */
      readonly type: "activePhase";
      readonly name: "expansion" | "primary" | "clash" | "endOfTurn";
    }
  | {
      /** The triggering event's card carries non-clash damage this turn. */
      readonly type: "eventCardHasPhaseDamage";
    };

/**
 * Static stat amounts: a constant, or a value scaled by the Counters of the
 * targeted card (rule 119; "+1/+0 for each Streak Counter on it").
 */
export type AcStatAmount =
  | number
  | { readonly perCounter: string; readonly times?: number }
  | { readonly type: "keywordCount" };

/**
 * A live stat-mod amount resolved at execution time (rule 606): a constant,
 * a count over a selector, the turn's play/discards, a bound card property,
 * or the summed property across a selector ("total attack power of all
 * cards obstructing it").
 */
export type AcStatModAmount =
  | { readonly type: "defeatedOrSentClashTokens"; readonly name: string }
  | { readonly type: "declaredX"; readonly times?: number }
  | { readonly type: "targetCounters"; readonly counter: string; readonly times?: number }
  | { readonly type: "countersRemovedCount" }
  | number
  | { readonly type: "attacksDeclaredThisTurn" }
  | { readonly type: "drawnAtPlay" }
  | {
      readonly type: "count";
      readonly target: AcTarget;
      readonly times?: number;
      readonly minus?: number;
    }
  | { readonly type: "playedThisTurn"; readonly cardType: AcCardType }
  | { readonly type: "discardedCount"; readonly times?: number }
  | { readonly type: "chosenCount" }
  | { readonly type: "movedCount"; readonly times?: number }
  | { readonly type: "createdTokenCount" }
  | {
      /**
       * "-ATK/-DEF equal to its printed cost" on a stat-mod target: the
       * mod target's own initial resource cost, negated. Resolved per
       * target at application time.
       */
      readonly type: "targetPrintedCost";
    }
  | {
      readonly type: "boundProperty";
      readonly binding: string;
      readonly property:
        | "resourceCostTotal"
        | "specificResourceCost"
        | "initialAttack"
        | "attack"
        | "defense"
        | "health";
      /** Scale the captured property, for example -X/-X from its printed cost. */
      readonly times?: number;
      readonly plus?: number;
      readonly max?: number;
    }
  | {
      readonly type: "sumProperty";
      readonly target: AcTarget;
      readonly property: "attack" | "defense";
    };

/** A stat amount counted from a live card selector ("for each X in play/hand"). */
export interface AcCountAmount {
  /** Use summed initial resource cost rather than number of cards. */
  readonly initialCost?: true;
  readonly distinctNames?: true;
  readonly type: "count";
  readonly target: AcTarget;
  readonly times?: number;
  /** Count a card once when its current attack OR defense is below its initial value. */
  readonly belowInitialStats?: true;
  /** Sum these counters rather than count matching cards. */
  readonly counter?: string;
  /** Maximum resulting stat bonus. */
  readonly max?: number;
}

/**
 * "X is the total amount of non-Clash damage you've dealt this turn" — the
 * live per-turn damage tally credited to the controller (relative to the
 * static's source) by applyDamage; reset when the turn changes.
 */
export interface AcDamageDealtAmount {
  readonly type: "nonClashDamageDealtThisTurn";
  readonly controller: AcController;
}

/** Rule 703.17 - how long a temporary modification lasts. */
export type AcEffectDuration =
  | "endOfTurn"
  | "endOfClash"
  | "endOfNextClash"
  | "endOfNextClashThisTurn"
  /** "Until the start of your next turn": survives the opponent's turn. */
  | "startOfGrantedNextTurn"
  | "endOfGrantedNextTurn"
  /** Explicit ongoing modification. Without a stated duration use 608.2a (clash or turn). */
  | "permanent";

/**
 * Numeric amounts in effects, resolved at execution time (rule 606):
 * a constant, the declared X (rule 107.3), a property of a bound card, or a
 * count over a target selector.
 */
export type AcEffectAmount =
  | { readonly type: "playCostTotal" }
  | { readonly type: "countersRemovedCount" }
  /** Positive difference between two live card counts. */
  | { readonly type: "countDifference"; readonly left: AcTarget; readonly right: AcTarget }
  /** Actual Clash entries this turn, including tokens and cards that later left. */
  | { readonly type: "counterTotal"; readonly target: AcTarget; readonly counter: string }
  | { readonly type: "clashEnteredThisTurn"; readonly controller: AcController }
  /** Printed initial cost of the play answered by this response, captured at declaration. */
  | { readonly type: "answeredPlayInitialCost" }
  | { readonly type: "discardedCount"; readonly minus?: number }
  | { readonly type: "eventAmount"; readonly ifEventCard?: string; readonly max?: number }
  | { readonly type: "selectedCount" }
  | { readonly type: "createdTokenCount" }
  /** Attack power of the first card actually sent by the preceding send instruction. */
  | { readonly type: "movedAttackPower" }
  /** Sum of initial costs of cards actually moved by the last tutor or send. */
  | { readonly type: "movedResourceCostTotal" }
  | number
  | "x"
  | {
      /** The number the controller declared to a pending `chooseCount`. */
      readonly type: "chosenCount";
    }
  | {
      /**
       * How many cards the most recent handToDeck effect in this ability
       * moved ("put your hand on the bottom of your deck. If you do, draw
       * that many cards") — evaluated against the ability's scratch count.
       */
      readonly type: "movedCount";
    }
  | {
      /** "Clash cards you've played this turn" — the live per-turn play count. */
      readonly type: "playedThisTurn";
      readonly cardType: AcCardType;
    }
  | {
      /** Property of a card captured by an earlier effect's `bind` (rule 608.2). */
      readonly type: "boundProperty";
      readonly binding: string;
      readonly property:
        | "resourceCostTotal"
        | "specificResourceCost"
        | "initialAttack"
        | "attack"
        | "defense"
        | "health";
      readonly plus?: number;
      readonly max?: number;
    }
  | {
      /**
       * A live property of the effect's own source card ("deal damage equal
       * to this card's ATK") — evaluated at execution time, after modifiers.
       */
      readonly type: "sourceProperty";
      readonly property:
        | "resourceCostTotal"
        | "specificResourceCost"
        | "initialAttack"
        | "attack"
        | "defense"
        | "health";
      readonly plus?: number;
    }
  | {
      /**
       * A property of the triggering event's card ("deal damage equal to its
       * cost" on a defeated-observer trigger) — evaluated at execution time.
       */
      readonly type: "eventCardProperty";
      readonly property:
        | "resourceCostTotal"
        | "specificResourceCost"
        | "initialAttack"
        | "attack"
        | "defense"
        | "health";
      readonly plus?: number;
    }
  | {
      /** "the number of ..." — count of cards matching a selector right now. */
      readonly type: "count";
      readonly target: AcTarget;
    };

/**
 * Effect vocabulary executed by the engine (rule 606). The union is closed:
 * adding a variant must break the engine's exhaustive switch until handled.
 */
export type AcEffect =
  | {
      readonly type: "withX";
      readonly amount: AcEffectAmount;
      readonly effects: readonly AcEffect[];
    }
  | { readonly type: "copyTokens"; readonly target: AcTarget; readonly distinctNames?: true }
  | {
      readonly type: "nextClashPipSubstitution";
      readonly color: AcColor;
      readonly healthLoss: number;
    }
  | { readonly type: "requireEqualKeywordsToObstruct" }
  | { readonly type: "redirectNextNonClashDamage"; readonly target: AcTarget }
  | { readonly type: "prohibitObstruction"; readonly clashDefenseAtLeast?: number }
  /** 704.30, Glossary Discovered. Run after the last choice in the triggered effect. */
  | { readonly type: "finishDiscoverResolution" }
  | {
      /** One printed paragraph: recheck its declared targets before resolving any instruction (605.2h). */
      readonly type: "effectGroup";
      readonly effects: readonly AcEffect[];
    }
  | {
      readonly type: "resolveDrawReplacement";
      readonly sourceId: string;
      readonly effects: readonly AcEffect[];
    }
  | { readonly type: "watchNextNonClashDefeat"; readonly effects: readonly AcEffect[] }
  | { readonly type: "playSourceFromOblivion"; readonly enterWithCounter: string }
  | { readonly type: "playSourceFromHand"; readonly afterEnter: readonly AcEffect[] }
  | { readonly type: "returnEngagedAfterDefeat" }
  | { readonly type: "shuffleAfterDefeat" }
  | { readonly type: "addExistingCounterToEachPermanent" }
  | {
      readonly type: "useDefenseForClashDamage";
      readonly target: AcTarget;
      readonly attacking?: true;
      readonly untilEndOfTurn?: true;
    }
  | { readonly type: "drawToHandSize"; readonly size: number }
  | { readonly type: "restrictDrawsToDrawSteps" }
  | { readonly type: "extraTurn"; readonly controller: AcController }
  | {
      /** A resolved continuous effect grants Enter abilities before the next qualifying entry. */
      readonly type: "grantNextEntry";
      readonly target: Extract<AcTarget, { type: "card" }>;
      readonly triggers: Readonly<Partial<Record<AcColor, AcGrantedTrigger>>>;
    }
  | { readonly type: "grantNamedManifest"; readonly target: AcTarget }
  | { readonly type: "finishVictoryResolution" }
  | { readonly type: "finishWrathResolution" }
  | { readonly type: "finishAmbushResolution" }
  | {
      readonly type: "wrath";
      readonly effects: readonly AcEffect[];
      readonly cardId?: string;
      readonly otherwise?: readonly AcEffect[];
      readonly declareTargets?: true;
    }
  | {
      readonly type: "diminishPick";
      readonly amount: number;
      readonly pick: 1;
      readonly cardIds?: readonly string[];
    }
  | {
      readonly type: "turnFaceUp";
      readonly target: AcTarget;
      readonly bind?: string;
      readonly bindOwner?: string;
    }
  | { readonly type: "shuffleIntoOwnerDecks"; readonly target: AcTarget }
  | { readonly type: "putIntoOwnerResource"; readonly target: AcTarget; readonly engaged?: boolean }
  | {
      readonly type: "forbidClashgroundPlays";
      readonly controller?: AcController;
      readonly duration?: "permanent" | "startOfGrantedNextTurn";
    }
  | {
      /** Each player chooses a friendly Clash in APNAP order, then sends together. */
      readonly type: "eachPlayerSendClash";
      /** Engine-resume progress; no chosen card moves before both players finish. */
      readonly playersChosen?: number;
      readonly chosenCardIds?: readonly string[];
    }
  | {
      /** APNAP selections, simultaneous banishes, then each player's own draw count. */
      readonly type: "eachPlayerBanishDraw";
      readonly playersChosen?: number;
      readonly chosenCardIds?: readonly string[];
    }
  | { readonly type: "returnAnsweredToDeckTop" }
  | { readonly type: "sendAfterClash"; readonly target: AcTarget }
  | { readonly type: "replayVictory"; readonly target: AcTarget }
  | { readonly type: "replayEnter"; readonly target: AcTarget }
  | {
      /** Choose and order Enter effects once, then queue the complete batch (603.3b). */
      readonly type: "selectEnterEffects";
      readonly target: AcTarget;
      readonly available?: readonly {
        readonly cardId: string;
        readonly ability: AcGrantedTrigger;
      }[];
      readonly selected?: readonly {
        readonly cardId: string;
        readonly ability: AcGrantedTrigger;
      }[];
    }
  | {
      readonly type: "queueEnterEffects";
      readonly selected: readonly { readonly cardId: string; readonly ability: AcGrantedTrigger }[];
    }
  | {
      readonly type: "playClashFromOblivion" | "playClashFromBanish" | "playClashFromAmbush";
      readonly target: AcTarget;
      readonly additionalResourceCost?: AcResourceCost;
      readonly banishOnLeave?: true;
      readonly banishAtEndOfTurn?: true;
    }
  | {
      readonly type: "grantPlayFromOblivion";
      readonly untilNextTurn?: true;
      readonly reducePips?: readonly AcColor[];
      readonly banishOnResolution?: true;
      readonly target: AcTarget;
      readonly anyColor?: true;
      readonly free?: true;
      readonly banishOnLeave?: true;
    }
  | {
      readonly type: "resolveReplayedAbility";
      readonly cardId: string;
      readonly ability: AcGrantedTrigger;
    }
  | { readonly type: "restore"; readonly amount: number }
  | { readonly type: "distract"; readonly target: AcTarget }
  | {
      readonly type: "playerChoice";
      readonly target?: Extract<AcTarget, { type: "player" | "declared" }>;
      readonly controller: AcController;
      readonly controllerBinding?: string;
      readonly effects: readonly AcEffect[];
    }
  | {
      readonly type: "selectCards";
      /** Player-facing instruction for this selection step. */
      readonly prompt?: string;
      /** Printed targets must obey targeting protection when selected. */
      readonly targeted?: true | "ignoreSafeguard";
      /** Only offer legal moves (605.2b); sendOblivion also checks send prohibitions. */
      readonly moveRequirement?: AcZone | "sendOblivion";
      readonly target: AcTarget;
      readonly min: AcEffectAmount;
      readonly max: AcEffectAmount;
      readonly distinctTypes?: boolean;
      /** Restrict the choice to this many current top cards of the controller's deck. */
      readonly fromTop?: number;
      readonly distinctNames?: true;
      readonly combinedCostAtMost?: number;
      readonly sameController?: boolean;
      readonly selected?: readonly string[];
      readonly then: readonly AcEffect[];
    }
  | {
      readonly type: "resolveSelected";
      readonly payShroud?: true;
      readonly cardIds: readonly string[];
      readonly effects: readonly AcEffect[];
    }
  | {
      readonly type: "bindTarget";
      readonly binding: string;
      readonly target?: AcTarget;
      readonly controllerBinding?: string;
    }
  | {
      readonly type: "setFaceDown";
      readonly target: AcTarget;
      readonly fromZone?: "hand" | "oblivion";
    }
  | {
      readonly type: "banishOnLeave";
      readonly target: AcTarget;
      readonly duration?: AcEffectDuration;
    }
  | {
      readonly type: "optionalSetAmbush";
      readonly target: AcTarget;
      readonly then?: readonly AcEffect[];
    }
  | {
      /** Move a controlled in-play Ambush Clash to the Accessory Zone face down. */
      readonly type: "putClashFaceDown";
      readonly target: AcTarget;
      /** Runs only after at least one eligible card reaches that zone. */
      readonly thenIfMoved?: readonly AcEffect[];
    }
  | {
      readonly type: "banishTop";
      readonly controller: AcController;
      readonly optional?: true;
      readonly thenIfMoved?: readonly AcEffect[];
    }
  | {
      readonly type: "foretell";
      /** Declared player whose deck is inspected; omission uses controller. */
      readonly target?: AcTarget;
      readonly topOnly?: boolean;
      readonly amount: number;
      readonly controller?: "friendly" | "opponent";
      readonly then?: readonly AcEffect[];
    }
  | {
      readonly type: "orderDeckCards";
      readonly controller?: "friendly" | "opponent";
      readonly bottomOnly?: boolean;
      readonly topOnly?: boolean;
      readonly remaining: readonly string[];
      readonly top: readonly string[];
      readonly bottom: readonly string[];
      readonly then: readonly AcEffect[];
    }
  | {
      readonly type: "lookTopPick";
      /** After taking a card, before ordering the rest. */
      readonly losePickedPips?: true;
      readonly mayBanishRemaining?: true;
      readonly amount: AcEffectAmount;
      readonly target: AcTarget;
      readonly optionalPick?: boolean;
      /** Reveal only the chosen card, not the looked-at window. */
      readonly revealPick?: true;
      readonly remainderDestination?: "top" | "bottom" | "oblivion";
      /** Show the whole examined window before the single-card choice. */
      readonly revealWindow?: true;
      readonly destination?: "hand" | "clash" | "topOfDeck";
      readonly enterEngaged?: boolean;
    }
  | {
      readonly type: "revealTopChoice";
      readonly take: readonly AcEffect[];
      readonly decline: readonly AcEffect[];
      readonly binding: string;
    }
  /** v8 704.34: let the controller order Void triggers after banishing finishes. */
  | { readonly type: "orderVoidTriggers"; readonly cardIds: readonly string[] }
  | { readonly type: "triggerVoid"; readonly cardId: string }
  | {
      readonly type: "playerChoice";
      readonly target?: Extract<AcTarget, { type: "player" | "declared" }>;
      readonly controller: AcController;
      readonly controllerBinding?: string;
      readonly effects: readonly AcEffect[];
    }
  | {
      readonly type: "selectCards";
      /** Player-facing instruction for this selection step. */
      readonly prompt?: string;
      /** Printed targets must obey targeting protection when selected. */
      readonly targeted?: true | "ignoreSafeguard";
      /** Only offer legal moves (605.2b); sendOblivion also checks send prohibitions. */
      readonly moveRequirement?: AcZone | "sendOblivion";
      readonly target: AcTarget;
      readonly min: number;
      readonly max: AcEffectAmount;
      readonly distinctTypes?: boolean;
      /** Restrict the choice to this many current top cards of the controller's deck. */
      readonly fromTop?: number;
      readonly distinctNames?: true;
      readonly combinedCostAtMost?: number;
      readonly sameController?: boolean;
      readonly selected?: readonly string[];
      readonly then: readonly AcEffect[];
    }
  | {
      readonly type: "resolveSelected";
      readonly payShroud?: true;
      readonly cardIds: readonly string[];
      readonly effects: readonly AcEffect[];
    }
  | {
      readonly type: "bindTarget";
      readonly binding: string;
      readonly target?: AcTarget;
      readonly controllerBinding?: string;
    }
  | {
      readonly type: "setFaceDown";
      readonly target: AcTarget;
      readonly fromZone?: "hand" | "oblivion";
    }
  | {
      readonly type: "banishOnLeave";
      readonly target: AcTarget;
      readonly duration?: AcEffectDuration;
    }
  | {
      readonly type: "optionalSetAmbush";
      readonly target: AcTarget;
      readonly then?: readonly AcEffect[];
    }
  | {
      readonly type: "banishTop";
      readonly controller: AcController;
      readonly optional?: true;
      readonly thenIfMoved?: readonly AcEffect[];
    }
  | {
      readonly type: "foretell";
      /** Declared player whose deck is inspected; omission uses controller. */
      readonly target?: AcTarget;
      readonly topOnly?: boolean;
      readonly amount: number;
      readonly controller?: "friendly" | "opponent";
      readonly then?: readonly AcEffect[];
    }
  | {
      readonly type: "orderDeckCards";
      readonly controller?: "friendly" | "opponent";
      readonly bottomOnly?: boolean;
      readonly topOnly?: boolean;
      readonly remaining: readonly string[];
      readonly top: readonly string[];
      readonly bottom: readonly string[];
      readonly then: readonly AcEffect[];
    }
  | {
      readonly type: "lookTopPick";
      /** After taking a card, before ordering the rest. */
      readonly losePickedPips?: true;
      readonly mayBanishRemaining?: true;
      readonly amount: AcEffectAmount;
      readonly target: AcTarget;
      readonly optionalPick?: boolean;
      /** Reveal only the chosen card, not the looked-at window. */
      readonly revealPick?: true;
      readonly remainderDestination?: "top" | "bottom" | "oblivion";
      /** Show the whole examined window before the single-card choice. */
      readonly revealWindow?: true;
      readonly destination?: "hand" | "clash" | "topOfDeck";
      readonly enterEngaged?: boolean;
    }
  | {
      readonly type: "revealTopChoice";
      readonly take: readonly AcEffect[];
      readonly decline: readonly AcEffect[];
      readonly binding: string;
    }
  /** v8 704.34: let the controller order Void triggers after banishing finishes. */
  | { readonly type: "orderVoidTriggers"; readonly cardIds: readonly string[] }
  | { readonly type: "triggerVoid"; readonly cardId: string }
  | {
      /** 708: copy an Action currently in Standby, preserving its declaration. */
      readonly type: "copyAction";
      readonly target: AcTarget;
      readonly chooseNewTargets?: true;
    }
  | {
      /** Mark Clash cards defeated without dealing damage (v8 glossary, 706.5). */
      readonly type: "defeat";
      /** Copy the defeated object's last known values only on successful defeat. */
      readonly inherit?: { readonly attack: AcEffectDuration; readonly keywords: AcEffectDuration };
      readonly target: AcTarget;
    }
  | {
      /** Each target deals its own non-clash damage to its controller's Contender. */
      readonly type: "damageOwnController";
      readonly target: AcTarget;
      readonly amount: number;
      readonly selectedSource?: string;
    }
  | {
      readonly type: "dealDamage";
      /** One replacement attempt per object and damage event (609.5). */
      readonly offeredIncreases?: readonly string[];
      /** Redirect each recipient independently before prevention (609.5). */
      readonly redirectedDamage?: Readonly<Record<string, string>>;
      readonly remainsUntilNextClashEnds?: true;
      readonly minimumDefeats?: number;
      readonly unpreventable?: true;
      /** Saved allocation of a shared barrier across simultaneous recipients. */
      readonly sharedBarrierAllocations?: Readonly<
        Record<string, Readonly<Record<string, number>>>
      >;
      /** Engine-resume ordering for overlapping prevention (610.7, 610.14). */
      readonly preventionSelections?: Readonly<Record<string, readonly string[]>>;
      /** Serialized decisions for paid prevention of this damage event (610). */
      readonly paidPreventionDecisions?: Readonly<Record<string, boolean | number>>;
      readonly banishDefeated?: boolean;
      /** Follow-up requires a positive amount of damage after prevention. */
      readonly thenIfDealt?: readonly AcEffect[];
      /** Threshold uses the amount actually dealt after prevention. */
      readonly minimumDealt?: number;
      /** 603.7: queue the follow-up when this damage defeats a Clash card. */
      readonly thenIfDefeated?: readonly AcEffect[];
      readonly target: AcTarget;
      readonly amount: AcEffectAmount;
      readonly damageType: "clash" | "non-clash";
    }
  | {
      readonly type: "draw";
      /** Serialized per-card payments for draw replacements. */
      readonly paidDrawTaxSources?: readonly string[];
      readonly duringDrawStep?: true;
      readonly controller: AcController;
      readonly amount: AcEffectAmount;
      readonly target?: AcTarget;
    }
  | {
      readonly type: "gainHealth";
      readonly controller: AcController;
      readonly amount: AcEffectAmount;
      /**
       * "Target Contender gains N health": heal the targeted contender's
       * player instead of the controller's own. When omitted the controller
       * form applies.
       */
      readonly target?: AcTarget;
    }
  | {
      readonly type: "loseHealth";
      readonly controller: AcController;
      readonly amount: AcEffectAmount;
      /** "Target Contender loses N health" — same binding as gainHealth. */
      readonly target?: AcTarget;
    }
  | {
      readonly type: "modifyStats";
      /** Follow-up for each target newly defeated by this stat modification. */
      readonly thenIfDefeated?: readonly AcEffect[];
      readonly target: AcTarget;
      readonly attack?: AcStatModAmount;
      readonly defense?: AcStatModAmount;
      /**
       * "Set this card's ATK to N": the given attack amount replaces the
       * previous value for the duration instead of modifying it (rule 604.7
       * set-characteristic effects); later modifications and continuing statics still add.
       */
      readonly setAttack?: boolean;
      /** "Set this card's DEF to N" — see setAttack. */
      readonly setDefense?: boolean;
      /** Rule 608.2a. Without printed duration, resolve the default at effect time. */
      readonly duration: AcEffectDuration | "endOfClashOrTurn";
    }
  | {
      /** Snapshot both current values, then set the switched characteristics (604.7). */
      readonly type: "switchStats";
      readonly target: AcTarget;
      readonly duration: AcEffectDuration;
    }
  | {
      /** Lose this keyword and prohibit gaining it for the stated duration. */
      readonly type: "stripKeyword";
      readonly target: AcTarget;
      readonly keyword: AcKeyword;
      readonly duration: AcEffectDuration;
    }
  | {
      readonly type: "copyKeywords";
      readonly target: AcTarget;
      readonly duration: AcEffectDuration;
    }
  | {
      readonly type: "gainKeyword";
      /** Ends on the next legal attack declared against the recipient. */
      readonly untilAttacked?: true;
      readonly value?: number;
      readonly target: AcTarget;
      readonly keyword: AcKeyword;
      readonly duration: AcEffectDuration;
    }
  | {
      readonly type: "sendToOblivion";
      /** Send the declared host’s attachments, leaving the host in play. */
      readonly attachmentsOnly?: true;
      readonly target: AcTarget;
      /** 113.6a, 603.3. On triggering, expand an optional declared selector up
       * to the source's keyword count. It is a single plural instruction. */
      readonly upToKeywordCount?: true;
      /** Additional declared targets sent in the same simultaneous instruction. */
      readonly additionalTargets?: readonly AcTarget[];
      /** 101.2: an explicit printed "must" overrides send prohibitions. */
      readonly must?: true;
      /** Capture the first legal target's controller before the move, even if protected. */
      readonly bindController?: string;
      readonly amount?: AcEffectAmount;
      /** Capture the first moved card's instance id for later `boundProperty` reads. */
      readonly bind?: string;
    }
  | {
      /** 607.3: return this banished object immediately after the selected permanent leaves play. */
      readonly type: "banishUntilLeavesPlay";
      readonly target: AcTarget;
      readonly until: AcTarget;
    }
  | {
      readonly type: "banish";
      readonly thenIfDifferentTypes?: readonly AcEffect[];
      readonly target: AcTarget;
      /** 101.2: an explicit printed "must" overrides banishment prohibitions. */
      readonly must?: true;
      /** Capture the first banished card's instance id for later `boundProperty` reads. */
      readonly bind?: string;
    }
  | {
      readonly type: "discardHand";
      readonly controller: AcController;
      readonly target?: AcTarget;
      readonly cardTypes?: readonly AcCardType[];
    }
  | {
      readonly type: "discard";
      readonly controller: AcController;
      readonly target?: AcTarget;
      /** A controller captured by an earlier effect overrides the relative controller. */
      readonly controllerBinding?: string;
      readonly amount: AcEffectAmount;
      /** A random discard only when printed text expressly requires it. */
      readonly random?: true;
      /** Restrict eligible accessory/action subtypes. */
      readonly subtypes?: readonly string[];
      /** Restrict eligible cards ("discard a Clash card"). */
      readonly cardTypes?: readonly AcCardType[];
      /** Capture the first discarded card's instance id for later `boundProperty` reads. */
      readonly bind?: string;
    }
  | {
      /**
       * Discard the card the enclosing `chooseTarget` picked ("you may
       * discard a non-Clash card from your hand. If you do, ..." under an
       * `optional` trigger): a real discard — hand to Oblivion, counts
       * toward `discardedThisTurn`, fires discard-matter triggers.
       */
      readonly type: "discardTarget";
    }
  | {
      /**
       * "Put target ... on top of its owner's deck": remove from play and
       * place on top of the owner's deck order (rule 410).
       */
      readonly type: "returnToDeckTop";
      readonly target: AcTarget;
    }
  | {
      /** "Return this card to your hand": remove from play into the hand. */
      readonly type: "returnToHand";
      readonly max?: AcEffectAmount;
      readonly preventSameNameThisTurn?: true;
      readonly target: AcTarget;
    }
  | {
      /** "Put that card on the bottom of your deck" (Wrath, rule 704.19). */
      readonly type: "returnToDeckBottom";
      readonly target: AcTarget;
      /** Other targets moved by this same instruction, resolved together. */
      readonly additionalTargets?: readonly AcTarget[];
    }
  | {
      /**
       * "This card can't be dealt clash damage this Clash": the targeted
       * cards prevent the listed damage type for the effect's duration.
       */
      readonly type: "grantProtection";
      /** 610.5: grant these stats per point prevented by this effect. */
      readonly preventedDamageStatBonus?: { readonly attack: number; readonly defense: number };
      readonly target: AcTarget;
      readonly damageType: "clash" | "non-clash" | "any";
      readonly duration: AcEffectDuration;
    }
  /** 610.7: a finite barrier, consumed by matching damage across events. */
  | {
      /** A resolved continuous effect prohibits sends, including costs and Necrotic (703.6). */
      readonly type: "preventSendingToOblivion";
      readonly target: AcTarget;
      readonly duration: AcEffectDuration;
    }
  | {
      /** One finite barrier shared by all damage recipients, not one per card. */
      readonly type: "preventNextGlobalDamage";
      /** 606.5: one declared source rather than every source of this class. */
      readonly target?: AcTarget;
      readonly putOnBottomIfNoDamage?: true;
      /** Rechecked when damage is dealt (610.9), relative to this barrier's controller. */
      readonly source?: {
        readonly cardTypes?: readonly AcCardType[];
        readonly controller?: "friendly" | "opponent" | "any";
      };
      readonly amount: AcEffectAmount;
      readonly damageType: "clash" | "non-clash" | "any";
      readonly duration: "endOfTurn" | "endOfClash";
    }
  | {
      readonly type: "preventNextDamage";
      readonly target: AcTarget;
      readonly amount: AcEffectAmount;
      readonly damageType: "clash" | "non-clash" | "any";
      readonly duration: AcEffectDuration;
    }
  /** 610: prevent all clash damage this Clash, optionally only from a chosen source. */
  | {
      readonly type: "preventClashDamage";
      readonly target?: AcTarget;
      readonly allFromSource?: true;
      readonly duration?: "endOfTurn";
    }
  /** Rule 110.3: control changes do not leave or re-enter play. */
  | { readonly type: "flipContender"; readonly controller: "friendly" | "opponent" }
  | {
      readonly type: "preventClashStatIncreases";
      readonly controller: AcController;
      readonly duration: "endOfTurn";
    }
  | {
      readonly type: "copyClashUntilEndOfTurn";
      readonly target: Extract<AcTarget, { type: "declared" }>;
      readonly original: Extract<AcTarget, { type: "declared" }>;
    }
  | {
      readonly type: "takeControl";
      readonly recipient?: "opponent";
      readonly target: AcTarget;
      readonly ready?: boolean;
      readonly duration?: "endOfTurn" | "untilSourceLeaves";
    }
  /** Replace all current defenders; offensive-side targets keep only other instructions. */
  | { readonly type: "replaceDefenders"; readonly target: AcTarget }
  | { readonly type: "ready"; readonly target: AcTarget }
  /** 504.8: ready this object after the current Clash, if it remains in play. */
  | { readonly type: "readyAfterClash"; readonly target: AcTarget }
  | { readonly type: "readyAtEndOfTurn"; readonly target: AcTarget }
  | {
      readonly type: "engage";
      readonly target: AcTarget;
      /** Follow-up requires at least one target to become engaged by this instruction. */
      readonly thenIfEngaged?: readonly AcEffect[];
    }
  /** Card effect: the selected card cannot declare attacks for this duration (101.2). */
  | {
      readonly type: "preventAttacking";
      readonly againstContendersOnly?: true;
      readonly target: AcTarget;
      /** Restrict attacks only against cards controlled by these players. */
      readonly againstController?: AcController;
      readonly duration: AcEffectDuration;
    }
  | {
      readonly type: "preventObstructing";
      readonly target: AcTarget;
      readonly duration: AcEffectDuration;
    }
  /** Rule 703.18 (v8): engage and skip the owner's next Ready Step. */
  | { readonly type: "exhaust"; readonly target: AcTarget }
  | { readonly type: "removeExhaust"; readonly target: AcTarget }
  /** Replacement for a Clash card entering from the answered Standby play. */
  | { readonly type: "engageIncomingClash"; readonly target?: AcTarget }
  /** 603.6b: wait for the answered Clash play to enter before applying these effects. */
  | { readonly type: "onIncomingClashEnter"; readonly effects: readonly AcEffect[] }
  | { readonly type: "onIncomingEnter"; readonly effects: readonly AcEffect[] }
  | {
      /** 603.7: the caster draws/effects resolve if this object is defeated this turn. */
      readonly type: "watchDefeat";
      readonly thisClashOnly?: true;
      readonly target: AcTarget;
      readonly effects: readonly AcEffect[];
    }
  | {
      /** 603.7: the caster's one-shot delayed effect watches damage from this object. */
      readonly type: "watchDamageToContender";
      readonly target: AcTarget;
      readonly effects: readonly AcEffect[];
      readonly duration: "endOfTurn";
    }
  | {
      readonly type: "watchClashDamageToContender";
      readonly target: AcTarget;
      readonly effects: readonly AcEffect[];
      readonly duration: "endOfTurn";
    }
  | { readonly type: "returnIncomingInsteadOfEntering" }
  /** Replace the answered card's entry with a send (609.1, 704.10b). */
  | {
      readonly type: "sendIncomingInsteadOfEntering";
      readonly target?: AcTarget;
      /** 605.2b: offer the incoming controller a fully payable discard. */
      readonly unlessDiscard?: number;
    }
  | {
      readonly type: "preventClashBuffs";
      readonly controller: "friendly" | "opponent";
      readonly duration: "endOfTurn" | "endOfClash";
    }
  | {
      readonly type: "preventAttachment";
      /** Consume forbids another host for the remainder of this turn. */
      readonly exceptCurrentHost?: true;
      readonly target: AcTarget;
      readonly hostTypes: readonly AcCardType[];
      readonly duration: AcEffectDuration;
    }
  | { readonly type: "grantOnNextWeapon"; readonly target: AcTarget; readonly keyword: AcKeyword }
  | { readonly type: "activatePortal"; readonly then?: readonly AcEffect[] }
  | { readonly type: "allowAmbushFromHand" }
  /** Limit each affected player to this many further attack declarations this turn. */
  | {
      readonly type: "limitFurtherAttacks";
      readonly controller: AcController;
      readonly target?: AcTarget;
      readonly amount: number;
    }
  | {
      /** Rule 119.3: remove and place counters together after validating both objects. */
      readonly type: "moveCounters";
      readonly source: AcTarget;
      readonly target: AcTarget;
      readonly counter: string;
      readonly amount: AcEffectAmount;
    }
  /** 119.1, 605.2e. Choose several counters across cards, then remove together. */
  | {
      readonly type: "removeCountersAmong";
      /** When set, remove the declared number or as many as are available (606.3). */
      readonly declaredX?: true;
      readonly target: Extract<AcTarget, { type: "card" | "declared" }>;
      readonly counter?: string;
      readonly min: number;
      readonly max: number;
      readonly selected?: readonly { readonly id: string; readonly counter: string }[];
      readonly then?: readonly AcEffect[];
    }
  /** 704.40. A choice, not a declared target. */
  | { readonly type: "accumulate"; readonly objectId?: string }
  | {
      /** Remove counters from one declared or selected card; `then` requires the full amount. */
      readonly type: "removeCounters";
      /** Serialized selection progress; removals apply together after all choices. */
      readonly selected?: Readonly<Record<string, number>>;
      readonly target:
        | (Extract<AcTarget, { type: "card" }> & { readonly chosen: true })
        | Extract<AcTarget, { type: "selected" }>
        | Extract<AcTarget, { type: "self" }>
        | (Extract<AcTarget, { type: "declared" }> & {
            readonly selector: Extract<AcTarget, { type: "card" }>;
          });
      /** Omitted when the player may remove counters of any name (119.1). */
      readonly counter?: string;
      readonly amount: number;
      readonly then?: readonly AcEffect[];
    }
  | {
      /** Rule 119 - put named Counters on the target cards. */
      readonly type: "addCounters";
      readonly target: AcTarget;
      readonly counter: string;
      readonly amount: AcEffectAmount;
      /** Schedule removal of the added amount after this Clash (119.1). */
      readonly removeAfterClash?: boolean;
    }
  | {
      /** Add the current count of each distinct counter name (119.2). */
      readonly type: "doubleCounters";
      readonly target: AcTarget;
    }
  | {
      /**
       * Rule 703.4a - cancel the Standby object this card/effect is answering;
       * a negated card is put into its owner's Oblivion (Irrefutable cards
       * can't be prevented from entering play, 704.10b). With `toZone:
       * "hand"` the negated card returns to its owner's hand instead
       * ("return that Clashground to its owner's hand"). `setAccessory`
       * cancels a Trap activation and puts its source face down in its
       * owner's Accessory Zone without an intermediate Oblivion move.
       * `sendOblivion` cancels a Trap activation, then explicitly sends its
       * source; sending observers and move protection apply.
       */
      readonly type: "negate";
      readonly target?: AcTarget;
      readonly toZone?: "oblivion" | "hand" | "setAccessory" | "sendOblivion";
    }
  | {
      /** 703.4a.1: negate this pending play's Enter effects when they occur. */
      readonly type: "negateEnterEffects";
      readonly target: AcTarget;
    }
  | {
      /** Rule 703.4b - end the current Clash after Standby resolves; no further steps. */
      readonly type: "negateAttack";
    }
  | {
      /**
       * "Contenders cannot be attacked until end of turn": both Contender
       * cards reject attack declarations until the current turn ends.
       */
      readonly type: "preventContenderAttack";
    }
  | {
      /**
       * "Loses all card effects and abilities until end of turn" (rule 112.8):
       * the target cards are suppressed — printed triggers, statics,
       * activations, and granted abilities stop applying — until the current
       * turn ends.
       */
      readonly type: "suppressAbilities";
      readonly target: AcTarget;
    }
  | {
      readonly type: "redirectEffectToSource";
      readonly from: AcTarget;
      readonly selection?: {
        readonly effectId: string;
        readonly targetId: string;
        readonly version: number;
      };
    }
  | { readonly type: "changeTarget"; readonly reattachSource?: true; readonly replacement?: string }
  | { readonly type: "mustAttackNextTurn"; readonly target: AcTarget }
  | {
      /**
       * Rule 611 - a Forced Attack Effect: each target card must attack the
       * effect's source's attached host (the victim) — its declared attack
       * target is locked to that card, and the controller cannot end the
       * turn while the forced attack is still declarable (611.2a/d).
       */
      readonly type: "forceAttack";
      readonly target: AcTarget;
    }
  | {
      readonly type: "optional";
      readonly prompt: string;
      /** 605.2b: do not offer acceptance when the declared move is impossible. */
      readonly moveRequirement?: {
        readonly target: AcTarget;
        readonly destination: AcZone | "sendOblivion";
      };
      readonly cost?: AcAbilityCost;
      readonly effects: readonly AcEffect[];
    }
  | {
      /** Randomize the named player's deck, including after a failed search. */
      readonly type: "shuffleDeck";
      readonly controller: AcController;
    }
  | {
      /** Search the deck for matching cards and move them (rule 410). */
      readonly type: "tutor";
      /** 703.23c. Enter already attached to this card as a Grafted Weapon. */
      readonly graftToSource?: true;
      readonly enterAttachedTo?: string;
      /** Resolve only for the actual new object, before its Enter trigger resolves. */
      readonly afterEntering?: readonly AcEffect[];
      readonly enterEngaged?: boolean;
      /** A successful resource move uses the Resource Step deployment (408.1). */
      readonly countsAsResourceDeployment?: true;
      /** 704.15d: this search explicitly permits finding an Unrivaled card. */
      readonly allowUnrivaled?: true;
      readonly controller: AcController;
      readonly target: AcTarget;
      readonly destination:
        | "hand"
        | "topOfDeck"
        | "secondFromTop"
        | "bottomOfDeck"
        | "accessoryZone"
        | "clash"
        | "clashground"
        | "resource"
        | "oblivion";
      readonly amount?: AcEffectAmount;
      /**
       * "Cards that enter play this way lose all effects and abilities until
       * end of turn": cards moved by this tutor are suppressed for the turn.
       */
      readonly suppressUntilEndOfTurn?: boolean;
      /** 603.7: banish the returned object at its effect controller's next end of turn. */
      readonly banishAtEndOfTurn?: boolean;
      /** 505.2. The current turn, regardless of controller. */
      readonly banishAtEndOfThisTurn?: true;
      /** "Each player then shuffles their deck": shuffle after moving. */
      readonly shuffleAfter?: boolean;
      /**
       * "Look at the top N cards of your deck" (rule 606.3: look at as many
       * as remain): the search only considers the deck's first N cards, and
       * the looked-at cards that were not taken go to the bottom of the deck
       * ("put the remaining cards on the bottom of your deck in any order").
       * Without it the tutor searches the whole deck and leaves its order
       * otherwise untouched.
       */
      readonly fromTop?: number;
    }
  | {
      /** Blind mandatory insertion; hidden illegal resources go to Oblivion (605.2i). */
      readonly type: "putTopIntoResource";
      readonly controller: AcController;
      readonly amount: AcEffectAmount;
      readonly engaged: boolean;
    }
  | {
      /** Rule 113 - "Choose one -": the controller picks one option's effects. */
      readonly type: "chooseOne";
      /** Naming a card type is a choice during resolution, not a declared mode (603.3c). */
      readonly duringResolution?: true;
      readonly prompt?: string;
      readonly options: readonly {
        readonly label: string;
        /** Runtime identity when this option selects an individual card. */
        readonly cardId?: string;
        /** 605.2b: offer a move option only if at least one card can make the move. */
        readonly moveRequirement?: {
          readonly target: AcTarget;
          readonly destination: AcZone | "sendOblivion";
        };
        readonly effects: readonly AcEffect[];
      }[];
    }
  | {
      /**
       * Rule 113.6 - "Target …" chosen at resolution time: the controller
       * picks one candidate matching the selector, then the deferred
       * effects resolve their chosen selectors against that binding.
       */
      readonly type: "chooseTarget";
      readonly target: AcTarget;
      /** Resolution-time choices cannot select an impossible move (605.2b). */
      readonly moveRequirement?: AcZone | "sendOblivion";
      readonly prompt?: string;
      readonly effects: readonly AcEffect[];
    }
  | {
      /**
       * Move the controller's whole hand to the top or bottom of the deck
       * ("put all cards in your hand on the bottom of your deck"), stashing
       * the moved count for a following movedCount amount.
       */
      readonly type: "handToDeck";
      readonly oneAtRandom?: true;
      readonly controller: AcController;
      readonly destination: "topOfDeck" | "bottomOfDeck";
    }
  | {
      /**
       * "Each player may discard a card. If they don't, that player's
       * Contender loses N health": every player chooses in turn order; a
       * declining player's Contender pays the penalty (or portalPenalty
       * while the Portal is open).
       */
      readonly type: "eachPlayerMayDiscard";
      readonly penalty: number;
      readonly portalPenalty?: number;
    }
  | {
      /** Detach the resolved Weapons (rule 305.7): back to the Accessory Zone. */
      readonly type: "detach";
      readonly target: AcTarget;
      /** Unattach every Weapon on the resolved host; only the host is targeted. */
      readonly attachedWeapons?: true;
      /** Capture the host before detaching a single Weapon. */
      readonly detachedHostBinding?: string;
      /** Runs only after at least one attached Weapon is actually detached. */
      readonly thenIfDetached?: readonly AcEffect[];
    }
  | {
      /** Create a one-shot delayed unattachment for the current Clash (603.7). */
      readonly type: "detachAfterClash";
      readonly target: AcTarget;
    }
  | {
      /** Choose a legal free attachment pair, or decline the attachment. */
      readonly type: "optionalAttach";
      /** 504.2f. Move the attached Weapon to another combatant. */
      readonly transferInClash?: true;
      /** Must choose an eligible pair if possible. */
      readonly required?: true;
      /** 703.23c. Enter from hand attached as either a printed Weapon or a card with Graft. */
      readonly fromHandIncludingGraft?: true;
      /** Runs when the attachment is declined or cannot happen. */
      readonly otherwise?: readonly AcEffect[];
      /** Pay the recovered Weapon's normal attach cost instead of attaching freely. */
      readonly payAttachCost?: true;
      /** Runs only after a successful attachment; selected refers to the host. */
      readonly then?: readonly AcEffect[];
      readonly weapon: AcTarget;
      readonly host: AcTarget;
      /** Engine-resume selection; selectors and attachment rules are rechecked. */
      readonly selection?: {
        readonly weaponId: string;
        readonly hostId: string;
        readonly costOption?: AcAttachOption;
        readonly spendTemper?: AcColor;
        readonly spendTemperCount?: number;
        readonly spendCounters?: AcAttachCounterPayment;
        readonly diminishForAttach?: number;
        readonly sendForAttachId?: string;
        readonly banishForAttachIds?: readonly string[];
      };
    }
  | {
      /** 703.23. Change types only after both objects are rechecked. */
      /** 311.4. Attach the resolving Action, or move an attachment as explicitly permitted. */
      readonly type: "empower";
      readonly target: AcTarget;
      readonly attachment?: AcTarget;
      readonly relicBecomesClash?: true;
    }
  | {
      /** A card's express instruction overrides 311.5 for itself (101.1). */
      readonly type: "endEmpowerment";
      readonly attachment?: AcTarget;
      readonly destination: "hand" | "oblivion" | "bottomOfDeck";
    }
  | {
      readonly type: "attachGraft";
      /** Not an activation. Choose the host as the effect resolves. */
      readonly card: AcTarget;
      readonly optional?: true;
      readonly bonus?: { readonly attack: number; readonly defense: number };
      readonly selected?: { readonly cardId: string; readonly hostId: string };
    }
  | {
      readonly type: "graft";
      readonly temper?: true;
      readonly target: AcTarget;
    }
  | {
      /** Attach the resolved Weapon to the resolved host without payment. */
      readonly type: "attach";
      /** 504.2f. Move the attached Weapon to another combatant. */
      readonly transferInClash?: true;
      /** Follow-ups distinguish an actual attachment from an impossible instruction. */
      readonly then?: readonly AcEffect[];
      readonly otherwise?: readonly AcEffect[];
      /** Internal continuation after optionalAttach paid the normal cost. */
      readonly costPaid?: true;
      /** Select one legal host if a captured reference names several cards. */
      readonly chooseHost?: true;
      readonly selectedHostId?: string;
      readonly weapon: AcTarget;
      /** Defaults to the source card itself. */
      readonly host?: AcTarget;
    }
  | {
      /** Reduce the cost of the next Weapon attachment this turn. */
      readonly type: "nextAttachCostReduction";
      readonly color: AcColor;
      readonly amount: number;
    }
  | {
      /**
       * "The next card you play this turn costs N less": stashes a one-shot
       * play-cost reduction consumed by the first matching play (rule 115.4).
       */
      readonly type: "nextCostReduction";
      /** Offer an alternative base cost of zero, before increases (115.8). */
      readonly playAtZero?: true;
      /** Alternative printed card categories share one consumption. */
      readonly cardAlternatives?: readonly Pick<
        Extract<AcTarget, { type: "card" }>,
        "cardTypes" | "subtypes" | "characterName"
      >[];
      readonly actionSubtypes?: readonly AcActionSubtype[];
      readonly untilEndOfTurn?: boolean;
      readonly controller: AcController;
      readonly amount: AcEffectAmount;
      /** "costs U less": reduce this colored pip, not just the total. */
      readonly color?: AcColor;
      readonly cardTypes?: readonly AcCardType[];
      readonly nameIncludes?: string;
      readonly planets?: readonly string[];
      /** "play" includes Quick Actions; "trapActivation" covers Trap/Ambush activation. */
      readonly scope?: "play" | "trapActivation";
    }
  | {
      /** Engine continuation: move the Action after its effects and choices finish. */
      readonly type: "finishActionResolution";
    }
  | {
      /** Engine continuation: runs only after the Trap's effects and choices finish. */
      readonly type: "finishTrapResolution";
      readonly abilityOnly?: true;
    }
  | {
      /** "Target player diminishes N cards" - mill the top of a deck (rule 410). */
      readonly type: "diminish";
      /** Capture the first card actually moved so a later instruction can refer to it. */
      readonly bind?: string;
      /** The following instruction refers to an earlier move, not the deck size. */
      readonly preserveMovedCount?: true;
      /** If the whole amount was diminished, choose exactly one of those cards. */
      readonly thenChoose?: readonly AcEffect[];
      readonly controller: AcController;
      readonly target?: AcTarget;
      readonly amount: AcEffectAmount;
    }
  | {
      readonly type: "conditional";
      readonly condition: AcCondition;
      readonly then: readonly AcEffect[];
      readonly otherwise?: readonly AcEffect[];
    }
  | {
      /** Create tokens (rule 110) owned and controlled by the source's controller. */
      readonly type: "createTokens";
      readonly target?: AcTarget;
      /** One Action on this object's first turn can be activated for free. */
      readonly freeActionThisTurn?: true;
      /** Capture the first created token for later instructions in this resolution. */
      readonly binding?: string;
      readonly cannotAttackThisTurn?: true;
      readonly controller?: AcController;
      readonly token: AcTokenSpec;
      readonly amount: AcEffectAmount;
    }
  | {
      /**
       * "You may declare a number": opens a count choice (0..max) and runs
       * `then` with the declaration available as the `chosenCount` amount
       * ("You may discard any number of cards from your hand. For each card
       * you discarded, ...").
       */
      readonly type: "chooseCount";
      readonly controller: AcController;
      readonly max: AcEffectAmount;
      readonly prompt?: string;
      readonly then: readonly AcEffect[];
    }
  | { readonly type: "lookAtHand"; readonly target: AcTarget }
  | { readonly type: "revealHand"; readonly target: AcTarget }
  | { readonly type: "revealRandomToBottom"; readonly controller: AcController }
  | { readonly type: "discardSelected" }
  | { readonly type: "revealCards"; readonly target: AcTarget }
  | {
      /**
       * "Reveal the top N cards of your deck": the revealed cards are the
       * deck's top `count` in draw order. The first `pick.amount` cards
       * matching `pick.target` move to `pick.destination`. Use `lookTopPick`
       * with `revealWindow` for a player-chosen or optional single-card pick;
       * this variant performs mandatory moves in deck order. Every
       * every other revealed card moves to `remainder`. A destination of
       * "clash" with `pick.enterEngaged` enters the card engaged.
       */
      readonly type: "revealTop";
      readonly controller: AcController;
      /** The declared player reveals their deck, rather than the controller shorthand. */
      readonly target?: AcTarget;
      readonly count: AcEffectAmount;
      /** Capture the first revealed card's instance id (rule 608.2). */
      readonly bind?: string;
      readonly pick?: {
        readonly target: AcTarget;
        readonly destination:
          | "hand"
          | "clash"
          | "oblivion"
          | "topOfDeck"
          | "bottomOfDeck"
          | "accessoryZone";
        readonly amount?: AcEffectAmount;
        readonly enterEngaged?: boolean;
      };
      readonly remainder: "oblivion" | "topOfDeck" | "bottomOfDeck" | "hand";
    }
  | {
      /** 703.8d: inspect one top card without revealing it to other players. */
      readonly type: "lookTopCard";
      readonly controller: "friendly" | "opponent";
      readonly binding: string;
    }
  | {
      /** Reveal a window, optionally pick one Clash per group, then order the rest on the bottom. */
      readonly type: "revealTopPickGroups";
      readonly count: number;
      readonly groups: readonly { readonly label: string; readonly target: AcTarget }[];
      readonly enterEngagedIf?: AcCondition;
      /** Engine-resume state: do not reveal again or repeat a completed group. */
      readonly revealedCardIds?: readonly string[];
      readonly completedGroups?: readonly number[];
      readonly pickedCardIds?: readonly string[];
    }
  | {
      /**
       * "Roll a d6": the deterministic engine roll picks one range bucket
       * (first matching `max`) and resolves its effects.
       */
      readonly type: "rollDie";
      readonly sides: number;
      readonly ranges: readonly {
        /** Inclusive upper face of this bucket; buckets run low to high. */
        readonly max: number;
        readonly effects: readonly AcEffect[];
      }[];
    }
  | {
      /** "You win the game": the controller's opponent loses (rule 104.1). */
      readonly type: "winTheGame";
      readonly controller: AcController;
    }
  | {
      /**
       * "Target Clash card you don't control must obstruct this card if
       * able": the listed cards are auto-declared as obstructors at the
       * Obstruct Step unless an obstruction legality check rejects them.
       */
      readonly type: "requireObstruction";
      readonly nextAttackThisTurn?: true;
      readonly target: AcTarget;
    }
  | {
      /**
       * 605.2b/e: optionally send this in-play object and one chosen card
       * together. Only legal pairs are offered; `then` follows a full send.
       * The partner is selected at resolution, not declared as a target.
       */
      readonly type: "optionalSendSourceAndCard";
      readonly target: Extract<AcTarget, { type: "card" }> & { readonly chosen?: false };
      readonly then: readonly AcEffect[];
    }
  | {
      /**
       * "The defending player may send a Clash card they control to
       * Oblivion. If they don't, deal N damage to that player's Contender":
       * the defending player chooses; declining (or having no Clash card)
       * applies the penalty. The defender picks their first legal Clash
       * card when accepting (deterministic stand-in for the printed pick).
       */
      readonly type: "optionalSendClashThenDamage";
      readonly penalty: number;
      readonly damageType?: "clash" | "non-clash";
    }
  | {
      /**
       * "Attached Clash card gets, \"Trigger - ...\"" from a roll or one-shot
       * grant: the ability lives on the target while the granting mod lasts.
       */
      readonly type: "grantAbility";
      /** Capture the actual payment when X in the trigger is defined by payment. */
      readonly usePaidResourcesAsX?: true;
      readonly target: AcTarget;
      readonly ability:
        | AcGrantedTrigger
        | Extract<AcAbility, { kind: "activated" }>
        | Extract<AcAbility, { kind: "activated" | "static" }>;
      readonly duration?: AcEffectDuration;
    }
  | {
      /**
       * "Until the start of your next turn, the Portal can't be activated":
       * the source card carries the lockout for the given duration.
       */
      readonly type: "lockPortal";
      readonly duration: AcEffectDuration;
    };

/**
 * Rule 111 - a token's printed line. Tokens are instantiated at creation
 * time; the definition is synthesized into the match's definition table.
 */
export type AcTokenSpec = {
  readonly cost?: AcResourceCost;
  readonly planet?: string;
  readonly additionalSubtypes?: readonly string[];
  readonly name: string;
  readonly text?: string;
  readonly abilities?: readonly AcAbility[];
  readonly attack?: number;
  readonly defense?: number;
  readonly colors?: readonly AcColor[];
  readonly keywords?: readonly AcKeyword[];
} & (
  | { readonly cardType: "clash"; readonly affiliation?: AcAffiliation }
  | {
      readonly cardType: "accessory";
      readonly subtype?: "relic";
      readonly affiliation?: AcAffiliation;
    }
  | {
      readonly cardType: "accessory";
      readonly subtype: "weapon" | "contender-weapon";
      readonly effectAttachOnly?: true;
      readonly attachCost?: Readonly<Partial<Record<AcColor, number>>>;
      readonly affiliation?: AcAffiliation;
    }
);

/**
 * Cost of an activated ability (rule 602). Costs mutate state and are paid in
 * full before the ability's effects resolve; they are distinct from the
 * read-only `AcCondition` gates.
 */
export type AcAbilityCost =
  | {
      /** 603.1d: remove the full named-counter amount as one atomic payment. */
      readonly kind: "removeCounters";
      readonly target: AcTarget;
      readonly counter: string;
      readonly amount: number;
    }
  | {
      /** 603.1d, 116.4: a health payment must be payable in full. */
      readonly kind: "health";
      readonly amount: AcEffectAmount;
    }
  | {
      /** Send the in-play source to Oblivion to pay, rather than defeat it (703.6c). */
      readonly kind: "sendSelf";
    }
  | {
      /** Exhaust can be paid by an engaged card, but never an exhausted card. */
      readonly kind: "exhaust";
      /** Some costs require BOTH the ready-to-engaged transition and exhaustion. */
      readonly engage?: true;
      /** A different object (the host) engages as this payment exhausts its attachment. */
      readonly engageSource?: true;
      readonly target: AcTarget;
    }
  | {
      /** "You may engage this card. If you do, ..." — engage the source card. */
      readonly kind: "engage";
      readonly target: AcTarget;
    }
  | {
      /** "You may pay RR. If you do, ..." — engage ready resources to pay. */
      readonly kind: "resources";
      readonly cost: AcResourceCost;
      /** Engage (X) (704.31b) pays both the resource and engagement costs. */
      readonly engageSource?: true;
    }
  | {
      /**
       * "You may discard this card from your hand. If you do, ..." — the
       * hand card itself is discarded as the cost (rule 602.1c); it moves
       * to Oblivion and its cardDiscarded triggers fire before the effects.
       */
      readonly kind: "discardSelf";
    };

/** A triggered ability granted by a static ("gets, \"Trigger - …\""). */
export type AcGrantedTrigger = Extract<AcAbility, { kind: "triggered" }>;

/**
 * Rules 602-604 - abilities carried by Contenders, Clash cards, Clashgrounds,
 * and Accessories. `unparsed` is typed debt (rule segments the ingestion
 * compiler could not represent); the engine skips it explicitly and the
 * generated coverage meta counts it.
 */
export type AcAbility =
  | {
      readonly kind: "triggered";
      readonly text: string;
      /** Runtime binding for the permanent granting this trigger. */
      readonly grantedBy?: string;
      readonly grantedXValue?: number;
      readonly trigger: AcTrigger;
      readonly condition?: AcCondition;
      /** 704.34 and AC7-013 FAC. Optional payment to put Void into Standby. */
      readonly voidCost?: AcResourceCost;
      /** 603.4: an intervening if condition is checked again at resolution. */
      readonly recheckConditionOnResolution?: true;
      /** Rule 301.3 - contender threshold gate: active at or below this health. */
      readonly healthThreshold?: number;
      readonly optional?: boolean;
      /**
       * Who answers an optional trigger's yes/no choice. Defaults to the
       * ability's controller; "eventSource" serves printed text like
       * "that Clash card's controller may draw one card", where the
       * decision belongs to the event's card controller, not the watched
       * card's owner.
       */
      readonly choicePlayer?: "eventSource";
      /** Check on the second matching event, even if the condition changed after the first. */
      readonly secondTriggerWhen?: AcCondition;
      readonly oncePerTurn?: boolean;
      /** The granting permanent has one shared trigger across all recipients. */
      readonly oncePerGrantingCard?: true;
      /** One instruction that targets several distinct objects (113.6a). */
      readonly distinctTargets?: true;
      /** Abilities with the same key share their once-per-turn limit. */
      readonly oncePerTurnKey?: string;
      /**
       * Paid trigger cost ("you may pay U. If you do, ..."): paid when the
       * trigger resolves; if unpayable, the effects are skipped.
       */
      readonly cost?: AcAbilityCost;
      /**
       * Observer trigger: watch the event happen to OTHER cards. The
       * descriptor filters the event's card (the defeated/damaged card, or
       * the dealer for victory events); without it, defeated/victory
       * triggers only match their own card or controller.
       */
      readonly observer?: {
        readonly controller?: "friendly" | "opponent" | "any";
        /** For departure events, matched against the pre-move object. */
        readonly planets?: readonly string[];
        readonly zones?: readonly AcZone[];
        /** Ownership remains stable across control changes and identifies its Oblivion. */
        readonly owner?: "friendly" | "opponent";
        readonly excludeSelf?: boolean;
        readonly tokenOnly?: boolean;
        readonly nonToken?: boolean;
        readonly nameIncludes?: string;
        readonly characterName?: string;
        readonly hasCounter?: string;
        readonly totalCountersAtLeast?: number;
        readonly keywords?: readonly AcKeyword[];
        readonly affiliations?: readonly AcAffiliation[];
        readonly colors?: readonly AcColor[];
        readonly cardTypes?: readonly AcCardType[];
        /** Subtype requirement for accessory/action cards ("Clash Buff"). */
        readonly subtypes?: readonly string[];
        readonly attachedToFriendly?: true;
        /** Webber watches only an attachment made by the observing player. */
        readonly attachedToOpposingClash?: true;
        readonly attachedHostAffiliations?: readonly AcAffiliation[];
        readonly excludeSubtypes?: readonly string[];
        readonly excludeKeywords?: readonly AcKeyword[];
      };
      readonly effects: readonly AcEffect[];
    }
  | {
      readonly kind: "static";
      /** Controller may continuously inspect the current top deck card. */
      readonly lookAtTopDeckCard?: true;
      /** A public continuous reveal, including to spectators. */
      readonly revealOpposingDeckTop?: true;
      /** This card has each keyword among all face-up Clash cards in play. */
      readonly shareClashKeywords?: true;
      /** 703.23. Cost and timing grants for Graft. */
      readonly graftAnyColor?: true;
      readonly graftAsCounterAttack?: true;
      readonly graftReduction?: {
        readonly color: AcColor | "any";
        readonly amount: number;
        readonly firstAndTemper?: true;
      };
      /** The host loses all effects and abilities while this is attached. */
      readonly suppressHost?: true;
      readonly suppressHostKeywords?: true;
      readonly doubleClashDamageToHost?: true;
      /** Set the attached Contender to one, prevent further damage, then bottom this attachment. */
      readonly replaceLethalHealthLossToHost?: true;
      readonly keywordCountValue?: {
        readonly keyword: AcNumberedKeyword;
        readonly countPips?: true;
        readonly target: AcTarget;
      };
      readonly text: string;
      readonly condition?: AcCondition;
      /** Matching cards can't lose abilities while this static effect is active. */
      readonly abilityLossProtection?: { readonly target: AcTarget };
      /** Rule 301.3 - contender threshold gate: active at or below this health. */
      readonly healthThreshold?: number;
      readonly statMod?: {
        readonly target: AcTarget;
        readonly attack?: AcStatAmount | AcCountAmount | AcDamageDealtAmount;
        readonly defense?: AcStatAmount | AcCountAmount | AcDamageDealtAmount;
      };
      /** Characteristic-defining replacement for initial values, before normal modifiers. */
      readonly setInitialStats?: {
        readonly target: AcTarget;
        readonly attack?: number | AcCountAmount;
        readonly defense?: number | AcCountAmount;
      };
      /**
       * Static play limit: each player may play at most `amount` cards of the
       * listed types per turn ("Players may only play one Clash card during
       * their turn").
       */
      readonly playLimit?: {
        /** "You may only" applies to the source controller; omitted means all players. */
        readonly controller?: "friendly" | "any";
        readonly amount: number;
        readonly cardTypes?: readonly AcCardType[];
        /** Name-scoped limit ("You may only play one [X] per turn"). */
        readonly names?: readonly string[];
      };
      readonly grantKeyword?: {
        readonly target: AcTarget;
        readonly keyword: AcKeyword;
        /** Value for numbered keywords granted with one ("gets Brutal 1"). */
        readonly value?: number;
      };
      /** Additional zones that count toward this controller's Magnitude. */
      readonly additionalMagnitudeZones?: readonly AcZone[];
      readonly contenderWeaponLimit?: number;
      readonly distinctContenderWeapons?: true;
      /** Copy a friendly trigger while the named source is attached to an enemy. */
      readonly copyAttachedTrigger?: { readonly nameIncludes: string };
      readonly additionalNamedWeaponAttachments?: {
        readonly names: readonly string[];
        readonly amount: number;
      };
      readonly tokenCreationBonus?: {
        readonly name: string;
        readonly cardType: AcTokenSpec["cardType"];
        readonly amount: number;
        /** First matching creation event by this effect controller, even before this enters. */
        readonly firstCreationEachTurn?: true;
      };
      readonly drawCostForOpponent?: AcResourceCost;
      /** Applies to each player, only for the normal draw. */
      readonly normalDrawToHandSize?: number;
      readonly expansionDrawReplacement?: readonly AcEffect[];
      readonly restrictCheaperEnemyClashgrounds?: true;
      readonly protectContendersWithClash?: true;
      readonly wrathDragonCostBonus?: number;
      readonly clashWeaponLimit?: number | "unlimited";
      /** 305.10 exception granted to other Clash cards, e.g. AC2-130. */
      readonly clashWeaponLimitTarget?: AcTarget;
      /** Attached host may attach this many additional non-token Weapons (Badge). */
      readonly additionalNonTokenWeaponAttachments?: number;
      /** Each opposing effect targeting this permanent or its attachments costs more once. */
      readonly opposingTargetSurcharge?: number;
      readonly additionalWeaponAttachments?: number;
      readonly unlimitedWeaponAttachments?: true;
      readonly unlimitedTemperCounters?: true;
      readonly cannotLeavePlay?: true;
      readonly increaseFriendlyBrutal?: number;
      readonly preventClashBuffs?: true;
      readonly preventOpponentClashBuffs?: true;
      readonly allowVoidReplay?: boolean;
      readonly opposingClashAffiliationForEffects?: {
        readonly affiliation: AcAffiliation;
        readonly whileControlling: string;
      };
      /** Before the first clash damage each turn, diminish and prevent the number of printed pips. */
      readonly diminishToPreventFirstClashDamage?: true;
      /** Extend the non-clash damage this controller deals when the effect is active. */
      readonly keepNonClashDamageThisTurn?: true;
      /**
       * Damage the target cards simply never take ("can't be dealt non-clash
       * damage"). Binary: any matching damage is prevented outright.
       */
      readonly preventDamage?: {
        readonly target: AcTarget;
        /** 610.12. Additional instructions apply even to unpreventable damage. */
        readonly detachSource?: true;
        readonly diminishDamage?: true;
        readonly damageType: "clash" | "non-clash" | "any";
      };
      /** 610.1/610.5: pay before one damage event, then resolve the additional effects. */
      readonly paidDamagePrevention?: {
        readonly target: AcTarget;
        readonly damageType: "clash" | "non-clash" | "any";
        /** Omitted for the entire event; further effects require complete prevention. */
        readonly limit?: number;
        readonly effects: readonly AcEffect[];
      } & (
        | { readonly cost: AcResourceCost; readonly send?: never }
        | { readonly send: Extract<AcTarget, { type: "card" }>; readonly cost?: never }
      );
      readonly entersWithCounters?: { readonly counter: string; readonly amount: number };
      readonly additionalEntryCounter?: {
        readonly target: Extract<AcTarget, { type: "card" }>;
        readonly counter: string;
      };
      /**
       * Grant a triggered ability to the target cards for as long as this
       * static is active ("Attached Clash card gets, \"Trigger - Attack: …\"").
       */
      readonly grantAbility?: {
        readonly target: AcTarget;
        readonly ability: AcGrantedTrigger | Extract<AcAbility, { kind: "activated" }>;
      };
      /** Static cost increase for matching card plays (601.1f). */
      readonly playCostIncrease?: {
        readonly firstOfType?: true;
        readonly target: AcTarget;
        /** Additional resources of any color, before reductions (601.1f). */
        readonly amount: number;
      };
      /** Once each turn play one ready face-up resource, then replace it from hand. */
      readonly negateAttackTriggers?: true;
      readonly playReadyResource?: true;
      /** Static cost reduction for matching cards (rule 115.4). */
      readonly playCostReduction?: {
        /** Only the first card of its type declared this turn. */
        readonly firstOfType?: true;
        /** Reduce one of these printed colors, preserving a payable choice. */
        readonly colors?: readonly AcColor[];
        readonly anyColor?: boolean;
        /** Check the card's source zone before it moves to Standby (601.1f). */
        readonly fromOutsideHand?: boolean;
        readonly target: AcTarget;
        readonly amount: number;
        /**
         * "Costs U less": reduce this colored pip instead of the total.
         * Without it the amount reduces the total cost.
         */
        readonly color?: AcColor;
      };
      /**
       * Protected moves: the targeted cards can't be sent to Oblivion,
       * banished, or returned to hand by card effects ("can't be sent to
       * Oblivion ... by card effects"). Damage and state-based actions are
       * not card effects and still move them.
       */
      /** Target protection applies to selected targets, not untargeted effects. */
      readonly targetGuard?: {
        readonly target: AcTarget;
        readonly opponentsOnly?: boolean;
        readonly clashBuffsOnly?: true;
        readonly friendlyClashBuffsOnly?: true;
      };
      readonly moveGuard?: {
        readonly target: AcTarget;
        /** A printed "your hand" guard protects only its controller's hand. */
        readonly ownerHandOnly?: true;
        readonly opponentsOnly?: boolean;
        readonly destinations?: readonly AcZone[];
      };
      /**
       * Damage from Trap activations controlled by this static's controller
       * is increased ("When a Trap deals damage, it deals one additional
       * damage").
       */
      readonly trapDamageBonus?: number;
      /**
       * The targeted cards can't be obstructed by Clash cards of the listed
       * affiliations ("can't be obstructed by (Alpha symbol) Clash cards"),
       * or — with `attackerAttackAtMost` — by Clash cards whose initial
       * attack is at most that value ("Magnitude 10: this can't be
       * obstructed by cards with an initial attack of three or less").
       * Omitting both fields rejects every obstructor.
       */
      readonly obstructionGuard?: {
        readonly target: AcTarget;
        readonly restrictAffiliations?: readonly AcAffiliation[];
        readonly attackerAttackAtMost?: number;
        readonly obstructorAttackBelowInitialAttack?: true;
      };
      /**
       * The targeted cards can't be attacked by Clash cards of the listed
       * affiliations ("can't be attacked by (Alpha symbol) Clash cards").
       */
      readonly attackGuard?: {
        readonly target: AcTarget;
        readonly restrictAffiliations: readonly AcAffiliation[];
      };
      /** Additional generic resources paid by the attacking player to target these cards. */
      readonly attackTargetCost?: { readonly target: AcTarget; readonly amount: number };
      /**
       * The targeted cards can't obstruct ("This card can't obstruct.").
       */
      readonly obstructBan?: { readonly target: AcTarget };
      readonly canObstructAsContender?: true;
      readonly canAttackReady?: { readonly attacker: AcTarget; readonly target: AcTarget };
      /**
       * The targeted cards can only attack the listed card types ("This
       * card can only attack Clash cards.").
       */
      readonly attackRestriction?: {
        readonly target: AcTarget;
        readonly onlyCardTypes: readonly AcCardType[];
        /**
         * The targeted cards can't attack without an attached Weapon
         * ("This can't attack unless it has a Weapon attached.").
         */
        readonly requiresAttachedWeapon?: boolean;
      };
      /**
       * While this static is active, Contenders can't attack or be engaged
       * ("If the Portal is closed, Contenders can't attack or be engaged.").
       */
      readonly contenderLockout?: { readonly text: string };
      /**
       * Attach costs of matching Weapons cost this much less ("Attach costs
       * of Weapons you control are reduced by B") — color defaults to a
       * generic reduction of the attach cost total.
       */
      readonly attachCostReduction?: {
        readonly target?: AcTarget;
        readonly amount: number;
        readonly color?: AcColor;
      };
      /** Controller may use this color for any colored Weapon attach pip. */
      readonly attachPaymentColor?: AcColor;
      readonly faceDownResources?: true;
      readonly reduceHealthGain?: number;
      /** AC7-174. Convert each final pip and lose that much health. */
      readonly paySpecificAsColorless?: true;
      /** Reduces either player's standard Portal activation cost. */
      readonly portalCostReduction?: number;
      readonly portalCostIncreaseForOpponent?: number;
      readonly prohibitOpponentPortal?: true;
      /** While the Portal is open, Clash cards outside this planet lose their abilities. */
      readonly suppressOtherPlanets?: string;
      /** ST4-001. A continuous ability loss also removes later grants. */
      readonly suppressOpposingToxicExcept?: string;
      readonly expansionDrawExtra?: number;
      readonly expansionDiscard?: number;
      readonly banishOnLeave?: { readonly target: AcTarget };
      readonly mustAttack?: true | AcTarget;
      readonly clashDamageMultiplier?: {
        readonly target?: AcTarget;
        readonly affiliations?: readonly AcAffiliation[];
        readonly multiplier: number;
      };
      /**
       * Damage from sources this static's controller controls to opposing
       * Contenders/Clash cards is increased ("If a source you control would
       * deal non-clash damage to a Contender or Clash card you don't
       * control, it deals that much damage plus one instead").
       */
      /** 609.5: an optional replacement paid for by sending its source. */
      readonly sendToIncreaseNonClashDamage?: {
        readonly amount: number;
        readonly extraIfAny: readonly AcCondition[];
      };
      readonly damageAdjustment?: {
        /** Incoming damage to this permanent only, from the printed source type. */
        readonly receivedFrom?: AcCardType;
        readonly damageType: "clash" | "non-clash" | "any";
        readonly amount: number;
      };
      /**
       * The targeted cards lose this keyword and can't gain it ("(Alpha
       * symbol) Clash cards lose Flight and can't get Flight").
       */
      /** Before a permanent leaves play, move all counters of this kind here. */
      readonly collectDepartingCounters?: {
        readonly counter: string;
        readonly hostDefense: number;
      };
      readonly stripKeyword?: { readonly target: AcTarget; readonly keyword: AcKeyword };
    }
  | {
      readonly kind: "activated";
      readonly countsAsTrap?: true;
      /** 703.23. This ability becomes unavailable while Grafted. */
      readonly graft?: true;
      /** 703.22. Once per turn in the controller's Primary Phase, with empty Standby. */
      readonly action?: true;
      readonly twicePerTurn?: true;
      /** 380.80g. Track actual generated colors across activations and copies. */
      readonly colorHistory?: { readonly group: string; readonly unusedOnly?: true };
      /** Cards sent to Oblivion as an additional activation cost (602.2b). */
      readonly sendCost?: { readonly target: AcTarget; readonly amount: number };
      /** 107.3c. When xBonus is specified, X is that bonus plus the number discarded. */
      readonly discardCost?: {
        readonly min: number;
        readonly max?: number;
        readonly xBonus?: number;
      };
      /** Runtime id of the card granting the activation (e.g. a Grenade). */
      readonly grantedBy?: string;
      readonly text: string;
      readonly requiredTargets?: {
        readonly target: AcTarget;
        readonly amount: number;
        readonly portalAmount?: number;
        readonly sameController?: boolean;
      };
      /** Paid in full before the effects resolve (rule 602); absent for free activations. */
      readonly cost?: AcAbilityCost;
      /** Declared alternative payments for the same activated effect (602.2b). */
      readonly alternateCosts?: readonly AcAbilityCost[];
      /**
       * Where the ability activates from: "oblivion" activates the card from
       * its owner's Oblivion ("put this card into play from your Oblivion").
       * "hand" activates the card straight from hand — the Counter - Play /
       * Counter - Attack form whose source is sent to Oblivion or stays in
       * hand by its own effects ("Counter - Play: ... you may send this card
       * to Oblivion ..."). Default is in play.
       */
      readonly activation?: "oblivion" | "hand";
      /** Gate the activation ("If you control a ...") — unmet means illegal. */
      readonly condition?: AcCondition;
      readonly effects: readonly AcEffect[];
      readonly oncePerTurn?: boolean;
      /** The same printed activation on paired faces shares one turn limit. */
      readonly oncePerTurnKey?: string;
      /** "You may not activate this effect the turn this card enters play." */
      readonly notTheTurnItEntered?: boolean;
      /**
       * Phase gate: "during your Primary Phase" (default) or "during your
       * resource step" (a Resource-Step replacement such as putting the top
       * card of the deck into the Resource Zone).
       */
      readonly phase?: "primary" | "resource";
      /**
       * "Counter - Play/Attack": the activation may be made while the matching
       * response window is open; its effects resolve on top of the stack.
       */
      readonly counter?: "play" | "attack" | "trap";
    }
  | {
      /** Printed segment kept verbatim for audit; never executed. */
      readonly kind: "unparsed";
      readonly text: string;
    };

/**
 * One physical printing of a canonical card. Cards with interchangeable
 * names are the same card for all game purposes (rules 201.3, 100.2a), so a
 * reprint extends this list instead of producing a second definition.
 */
export interface AcPrinting {
  /** Stable catalog id for this collector printing, including folded aliases. */
  readonly id: string;
  readonly groupId: number;
  readonly setName: string;
  readonly collectorNumber: string;
  readonly rarity: AcRarity | null;
  readonly productId: number;
}

/** Each clause must match; alternatives within a clause are OR (100.2g). */
export interface AcDeckRestriction {
  /** Bracketed printed character names, independent of the title (205). */
  readonly characterNames?: readonly string[];
  readonly colors?: readonly AcColor[];
  readonly planets?: readonly string[];
  readonly names?: readonly string[];
  readonly affiliations?: readonly AcAffiliation[];
  readonly symbols?: readonly string[];
}
export type AcManifestCost =
  | { readonly kind: "diminish" | "health"; readonly amount: number }
  | { readonly kind: "wrathTemper" }
  | {
      readonly kind: "engage" | "return" | "send" | "discard" | "banish";
      readonly target: Extract<AcTarget, { type: "card" }>;
      readonly amount: number;
    }
  | {
      readonly kind: "removeCounters";
      readonly target: Extract<AcTarget, { type: "card" }>;
      readonly amount: number;
      readonly counter: string;
    };

interface AcDeckRules {
  readonly manifestCost?: AcManifestCost;
  readonly deckRestrictions?: readonly AcDeckRestriction[];
}
interface AcCardBase extends AcDeckRules {
  readonly additionalSubtypes?: readonly string[];
  readonly additionalDiscard?: number;
  /** Printed source for a card supplied outside the TCGCSV product catalog. */
  readonly sourceUrl?: string;
  readonly id: string;
  readonly name: string;
  readonly colors: readonly AcColor[];
  readonly rarity?: AcRarity;
  readonly planet?: string;
  readonly text?: string;
  /**
   * Every physical printing of this card, canonical (earliest published)
   * first. Absent for cards printed exactly once; the canonical printing of
   * a folded card is also the definition's own identity.
   */
  readonly printings?: readonly AcPrinting[];
  /**
   * Faction symbols this card carries ("[Sentinel Symbol]", "[Savior
   * Symbol]"), authored from the card's printed marker line.
   */
  readonly symbols?: readonly string[];
}

export interface AcContenderCard extends AcCardBase {
  /** Lowest printed contender ability threshold (107.4b, 301.3). */
  readonly finalHealthThreshold?: number;
  /** Before either opening hand, in starting-player order (AC2-074 FAC). */
  readonly openingEffects?: readonly AcEffect[];
  /** 704.33. Affinity applies to construction only. */
  readonly affinity?: "colorless";
  /** Printed character identity (205.1), independent of the card title. */
  readonly characterName?: string;
  /** Rule 711: definition of this permanent's opposite face. */
  readonly otherFaceId?: string;
  /** The required face at game setup; this can name this face or its opposite. */
  readonly startingFaceId?: string;
  readonly cardType: "contender";
  /** Absent when the printed card has no affiliation symbol. */
  readonly affiliation?: AcAffiliation;
  /** Additional printed symbols (e.g. AC8-035 carries Progenitor and Dragon). */
  readonly additionalAffiliations?: readonly AcAffiliation[];
  readonly health: number;
  readonly attack: number;
  readonly defense: number;
  readonly abilities?: readonly AcAbility[];
}

/**
 * Rule 704 - numbered keyword abilities whose value is part of the keyword.
 * Multiple instances do not stack; the highest value applies (704.2d/704.23e).
 */
export type AcNumberedKeyword =
  | "awe-factor"
  | "barrage"
  | "brutal"
  | "enrage"
  | "merge"
  | "recover"
  | "restore"
  | "shroud"
  | "siege";

/** Non-resource payments that replace a card's resource cost. */
export interface AcAlternateCost {
  readonly text: string;
  readonly payments: readonly {
    readonly amount: number;
    readonly target: Extract<AcTarget, { type: "card" }>;
    readonly destination: "oblivion" | "hand";
  }[];
}

export interface AcClashCard extends AcCardBase {
  readonly cardType: "clash";
  /** Absent when the printed card has no affiliation symbol. */
  readonly affiliation?: AcAffiliation;
  /** Additional printed symbols (e.g. AC8-035 carries Progenitor and Dragon). */
  readonly additionalAffiliations?: readonly AcAffiliation[];
  readonly ambushCost?: {
    readonly default: AcResourceCost;
    readonly portalOpen?: AcResourceCost;
    /** Discount per Clash that entered via Ambush this turn. */
    readonly reducePerAmbush?: AcColor;
    readonly onEntry?: readonly AcEffect[];
  };
  readonly responseCondition?: AcCondition;
  readonly cost: AcResourceCost;
  readonly attack: number;
  readonly defense: number;
  /** CR 211.3. Zero is the numeric fallback for a star, pending its characteristic effect. */
  readonly printedStats?: { readonly attack: "*"; readonly defense: "*" };
  readonly characterName?: string;
  readonly keywords?: readonly AcKeyword[];
  /**
   * Values for numbered keywords (rule 704). Numbered abilities do not stack;
   * the engine applies the highest value (704.2d).
   */
  readonly keywordValues?: Readonly<Partial<Record<AcNumberedKeyword, number>>>;
  /** Self play-cost discount (rule 115.4 self variant). */
  readonly selfCostReduction?: {
    /** The printed discount uses "may" and can be declined when declaring payment. */
    readonly optional?: boolean;
    /** "For each ... you may": choose the number of single-color counted pip reductions. */
    readonly chooseCount?: true;
    readonly conditionalPips?: readonly {
      readonly condition: AcCondition;
      readonly pips: Readonly<Partial<Record<AcColor, number>>>;
    }[];
    readonly condition?: AcCondition;
    readonly amount?:
      | number
      | "all"
      | {
          readonly type: "count";
          readonly distinctColors?: true;
          readonly distinctNames?: true;
          readonly target: AcTarget;
          readonly times?: number;
          readonly minus?: number;
        };
    /** Colored-pip reduction ("reduce ... by BBB"): reduces matching pips and total. */
    readonly pips?: Readonly<
      Partial<
        Record<
          AcColor,
          | number
          | {
              readonly type: "count";
              readonly distinctColors?: true;
              readonly distinctNames?: true;
              readonly target: AcTarget;
              readonly times?: number;
              readonly minus?: number;
            }
        >
      >
    >;
  };
  /** Alternative non-resource cost paid instead of the resource cost (601.1f). */
  readonly alternateCost?: AcAlternateCost;
  /** This card cannot enter play through a card effect (101.2, 110.4). */
  readonly cannotPutIntoPlay?: boolean;
  /** Oblivion replay (rule 115.6) - see AcClashRules.replay. */
  readonly replay?: {
    readonly text: string;
    readonly condition?: AcCondition;
  };
  /** Play gate ("You may only play this card if the Portal is open."). */
  readonly playCondition?: {
    readonly text: string;
    readonly condition: AcCondition;
  };
  /** Response tags an Ambush copy may answer with when set face down (704.17h). */
  readonly counterTags?: readonly AcCounterTag[];
  readonly abilities?: readonly AcAbility[];
}

export interface AcClashgroundCard extends AcCardBase {
  readonly selfCostReduction?: AcClashCard["selfCostReduction"];
  readonly keywords?: readonly AcKeyword[];
  readonly cardType: "clashground";
  readonly cost: AcResourceCost;
  readonly locationName?: string;
  readonly abilities?: readonly AcAbility[];
  /** Play gate - see AcClashCard.playCondition. */
  readonly playCondition?: {
    readonly text: string;
    readonly condition: AcCondition;
  };
}

export type AcAttachOption = "main" | "alternate";
export interface AcAttachCounterPayment {
  readonly cardId: string;
  readonly counters: readonly string[];
}

export interface AcAccessorySpecialRules {
  /** 703.14. A restriction on putting into play does not stop playing the card. */
  readonly cannotPutIntoPlay?: boolean;
  readonly selfCostReduction?: AcClashCard["selfCostReduction"];
  /** Applied on entry before triggered abilities see it. */
  readonly entersEngagedUnless?: AcCondition;
  /** No printed activated attach or detach. Effects may still attach this card. */
  readonly effectAttachOnly?: true;
  readonly onlyEnterFromHand?: true;
  /** 704.17: an Ambush activation may belong to a non-Clash permanent. */
  readonly ambush?: {
    readonly cost: AcResourceCost;
    readonly counterTags: readonly AcCounterTag[];
    readonly effects: readonly AcEffect[];
  };
  /** Conditional attach lines with a named host, health consequence, or counter discount. */
  readonly conditionalAttachCost?: {
    /** 305.8, 305.9, 310.7. Non-resource payments apply to both attach and detach. */
    readonly requiredPayment?:
      | { readonly kind: "send"; readonly target: AcTarget; readonly oncePerTurn?: true }
      | { readonly kind: "banishDifferentNames"; readonly loseHealth: number };
    readonly pips?: Readonly<Partial<Record<AcColor, number>>>;
    readonly portalDiscount?: AcColor;
    readonly perVictoryTrigger?: { readonly color: AcColor; readonly amount: number };
    /** Remove one or more counters from one friendly card for this pip. */
    readonly removeCountersFor?: AcColor;
    /** A player can pay this additional cost to lower the specified attach price. */
    readonly payForDiscount?: {
      readonly color: AcColor;
      readonly pips: number;
      readonly cost:
        | { readonly kind: "diminish"; readonly amount: number }
        | { readonly kind: "send"; readonly target: AcTarget };
    };
    readonly healthLoss?: { readonly amount: number; readonly unlessHost: AcTarget };
    readonly reduction?: {
      readonly distinctNames?: true;
      readonly counter?: string;
      readonly target: AcTarget;
      readonly color: AcColor | "each";
      readonly times?: number;
    };
  };
}

/**
 * Accessory cards, modeled per subtype so each carries exactly the
 * characteristics its rules grant (rules 304-310): Traps pay their cost on
 * activation and answer with counter tags; Weapons and Contender Weapons have
 * attach costs; Relics are plain static permanents.
 */
export type AcAccessoryCard =
  | (AcCardBase &
      AcAccessorySpecialRules & {
        readonly cardType: "accessory";
        readonly subtype: "trap";
        /** Discard payment declared and paid before activation enters Standby (602.1). */
        readonly activationDiscard?: {
          readonly amount: number;
          readonly cardTypes?: readonly AcCardType[];
        };
        readonly selfCostReduction?: AcClashCard["selfCostReduction"];
        readonly sacrificeCostReduction?: AcSacrificeCostReduction;
        readonly cost: AcResourceCost;
        readonly counterTags: readonly AcCounterTag[];
        /** Separate printed response lines; only the matching window's effects activate. */
        readonly counterEffects?: Readonly<Partial<Record<AcCounterTag, readonly AcEffect[]>>>;
        readonly effects: readonly AcEffect[];
        /** 601.1b, 702.1a: one mode is declared before activation costs. */
        readonly modes?: readonly AcDeclaredMode[];
        readonly attachCost?: never;
        /** Off-field triggered abilities, including Discover (704.30). */
        readonly abilities?: readonly AcGrantedTrigger[];
        readonly responseCondition?: AcCondition;
      })
  | (AcCardBase &
      AcAccessorySpecialRules & {
        readonly cardType: "accessory";
        readonly subtype: "weapon";
        readonly cost: AcResourceCost;
        readonly attachCost: Readonly<Partial<Record<AcColor, number>>>;
        readonly alternateAttachCost?: Readonly<Partial<Record<AcColor, number>>>;
        readonly keywords?: readonly AcKeyword[];
        readonly abilities?: readonly AcAbility[];
        /** "This Weapon can only be attached to a [X] Contender/Clash card." */
        readonly attachRestriction?: {
          readonly text: string;
          readonly host: AcTarget;
        };
        readonly counterTags?: never;
        readonly effects?: never;
      })
  | (AcCardBase &
      AcAccessorySpecialRules & {
        readonly cardType: "accessory";
        readonly subtype: "relic";
        readonly cost: AcResourceCost;
        readonly keywords?: readonly AcKeyword[];
        readonly abilities?: readonly AcAbility[];
        readonly attachCost?: never;
        readonly counterTags?: never;
        readonly effects?: never;
      })
  | (AcCardBase &
      AcAccessorySpecialRules & {
        readonly cardType: "accessory";
        readonly subtype: "contender-weapon";
        readonly cost: AcResourceCost;
        readonly attachCost: Readonly<Partial<Record<AcColor, number>>>;
        readonly alternateAttachCost?: Readonly<Partial<Record<AcColor, number>>>;
        readonly keywords?: readonly AcKeyword[];
        readonly abilities?: readonly AcAbility[];
        /** "This Weapon can only be attached to a [X] Contender/Clash card." */
        readonly attachRestriction?: {
          readonly text: string;
          readonly host: AcTarget;
        };
        readonly counterTags?: never;
        readonly effects?: never;
      });

export type AcTargetDeclaration = {
  /** A conditional instruction declares no targets if its condition is false. */
  readonly condition?: AcCondition;
  readonly target: Extract<AcTarget, { type: "card" | "contender" | "contenderOrClash" }>;
} & (
  | {
      readonly min: number;
      readonly max: number;
      readonly countX?: false;
      readonly finalTarget?: never;
      /** Equal-size distinct groups. Min and max apply to each group. */
      readonly pairedTarget?: Extract<AcTarget, { type: "card" }>;
    }
  | {
      readonly countX: true;
      readonly upToX?: true;
      readonly min?: never;
      readonly max?: never;
      readonly finalTarget?: Extract<AcTarget, { type: "card" }>;
      readonly pairedTarget?: never;
    }
);

/** 702.1: declared modes may have distinct targets and declaration conditions. */
export interface AcDeclaredMode {
  readonly label: string;
  readonly effects: readonly AcEffect[];
  readonly condition?: AcCondition;
}

export interface AcSacrificeCostReduction {
  readonly max: number;
  readonly color: AcColor;
  /** Printed colored-resource symbols on each sacrificed Clash, or a fixed amount. */
  readonly perCard: number | "specificResources";
  readonly condition?: AcCondition;
}

export interface AcActionCard extends AcCardBase {
  readonly sacrificeCostReduction?: AcSacrificeCostReduction;
  /** Additional colored or generic play cost, determined after proposal (601.1f). */
  readonly selfCostIncrease?: { readonly amount: number | AcCountAmount; readonly color?: AcColor };
  readonly modes?: readonly AcDeclaredMode[];
  readonly modeCount?: number;
  readonly additionalModeIf?: AcCondition;
  /** 601.1f: permanents sent in addition to paying the resource cost. */
  readonly additionalSend?: { readonly target: AcTarget; readonly amount: number };
  readonly keywords?: readonly AcKeyword[];
  readonly selfCostReduction?: AcClashCard["selfCostReduction"];
  readonly targetDeclaration?: AcTargetDeclaration;
  readonly distinctColorPayment?: true;
  readonly healthCostReduction?: { readonly max: number; readonly color: AcColor };
  /** Optional additional discard payment reducing a generic or specified cost. */
  readonly discardCostReduction?: {
    readonly amount: number;
    readonly reduction: number;
    /** Up to amount extra copies of this name, each paying reduction colored pips. */
    readonly perCopy?: AcColor;
    /** A fixed number of arbitrary cards pays this color instead of generic. */
    readonly color?: AcColor;
  };
  readonly abilities?: readonly AcAbility[];
  readonly cardType: "action";
  readonly subtype: AcActionSubtype;
  readonly cost: AcResourceCost;
  /** Response tags for Quick Actions (308.3). */
  readonly counterTags?: readonly AcCounterTag[];
  readonly effects: readonly AcEffect[];
  readonly responseCondition?: AcCondition;
  readonly playCondition?: { readonly text: string; readonly condition: AcCondition };
}

export type AcCardDefinition =
  | AcContenderCard
  | AcClashCard
  | AcClashgroundCard
  | AcAccessoryCard
  | AcActionCard;

/**
 * Behavior planes authored by hand in `packages/cards/src/cards`. Printed
 * ingestion never generates these fields; hand authoring is their only
 * source. Every rules-facing fact about a card lives here, never in the
 * printed record.
 */
export interface AcContenderRules extends AcDeckRules {
  /** Before either opening hand, in starting-player order (AC2-074 FAC). */
  readonly openingEffects?: readonly AcEffect[];
  /** 704.33. Affinity applies to construction only. */
  readonly affinity?: "colorless";
  readonly otherFaceId?: string;
  readonly startingFaceId?: string;
  readonly abilities?: readonly AcAbility[];
  readonly symbols?: readonly string[];
}

export interface AcClashRules extends AcDeckRules {
  readonly additionalDiscard?: number;
  readonly ambushCost?: AcClashCard["ambushCost"];
  readonly responseCondition?: AcCondition;
  readonly counterTags?: readonly AcCounterTag[];
  readonly abilities?: readonly AcAbility[];
  readonly keywords?: readonly AcKeyword[];
  readonly keywordValues?: Readonly<Partial<Record<AcNumberedKeyword, number>>>;
  readonly symbols?: readonly string[];
  /**
   * Self play-cost discount ("If you control two or more [Magnate] Clash
   * cards, you may reduce the resource cost to play this card by G"): the
   * optional condition gates the discount; the amount is a flat number or a
   * live count.
   */
  readonly selfCostReduction?: AcClashCard["selfCostReduction"];
  /** Alternative play cost - see AcClashCard.alternateCost. */
  readonly alternateCost?: AcAlternateCost;
  /**
   * Oblivion replay ("You may play this card from your Oblivion as though it
   * were in your hand if a card you don't control was sent to Oblivion this
   * turn"): the optional condition gates the replay window (rule 115.6).
   */
  readonly cannotPutIntoPlay?: boolean;
  readonly replay?: {
    readonly text: string;
    readonly condition?: AcCondition;
  };
  /** Play gate - see AcClashCard.playCondition. */
  readonly playCondition?: {
    readonly text: string;
    readonly condition: AcCondition;
  };
}

export interface AcClashgroundRules extends AcDeckRules {
  readonly selfCostReduction?: AcClashCard["selfCostReduction"];
  readonly playCondition?: { readonly text: string; readonly condition: AcCondition };
  readonly keywords?: readonly AcKeyword[];
  readonly abilities?: readonly AcAbility[];
  readonly symbols?: readonly string[];
}

/** Rule 304 - a Trap's resolution is a fully executable effect list. */
export interface AcTrapRules extends AcDeckRules {
  readonly abilities?: readonly AcGrantedTrigger[];
  readonly counterEffects?: Extract<AcAccessoryCard, { subtype: "trap" }>["counterEffects"];
  readonly activationDiscard?: Extract<AcAccessoryCard, { subtype: "trap" }>["activationDiscard"];
  readonly modes?: readonly AcDeclaredMode[];
  readonly selfCostReduction?: AcClashCard["selfCostReduction"];
  readonly sacrificeCostReduction?: AcSacrificeCostReduction;
  readonly effects: readonly AcEffect[];
  readonly responseCondition?: AcCondition;
}

/** Rules 305 - Weapons, Contender Weapons, and Relics carry abilities. */
export interface AcAccessoryRules extends AcAccessorySpecialRules, AcDeckRules {
  readonly additionalDiscard?: number;
  readonly abilities?: readonly AcAbility[];
  readonly symbols?: readonly string[];
  /** Accessory keyword abilities (a Relic's Safeguard/Unrivaled line). */
  readonly keywords?: readonly AcKeyword[];
  /** Attach host restriction - see the runtime AcAccessoryCard field. */
  readonly attachRestriction?: {
    readonly text: string;
    readonly host: AcTarget;
  };
}

/** Rules 306-308 - an Action's resolution is a fully executable effect list. */
export interface AcActionRules extends AcDeckRules {
  readonly sacrificeCostReduction?: AcSacrificeCostReduction;
  readonly additionalDiscard?: number;
  readonly selfCostIncrease?: AcActionCard["selfCostIncrease"];
  readonly modes?: readonly AcDeclaredMode[];
  readonly modeCount?: number;
  readonly additionalModeIf?: AcCondition;
  readonly additionalSend?: AcActionCard["additionalSend"];
  readonly symbols?: readonly string[];
  readonly keywords?: readonly AcKeyword[];
  readonly selfCostReduction?: AcClashCard["selfCostReduction"];
  readonly targetDeclaration?: AcTargetDeclaration;
  readonly distinctColorPayment?: true;
  readonly healthCostReduction?: { readonly max: number; readonly color: AcColor };
  /** Optional additional discard payment reducing a generic or specified cost. */
  readonly discardCostReduction?: AcActionCard["discardCostReduction"];
  readonly abilities?: readonly AcAbility[];
  readonly effects: readonly AcEffect[];
  readonly responseCondition?: AcCondition;
  readonly playCondition?: { readonly text: string; readonly condition: AcCondition };
}

/** Keeps `Omit` distributive so per-variant discriminants survive the union. */
type AcDistributiveOmit<Value, Key extends PropertyKey> = Value extends unknown
  ? Omit<Value, Key>
  : never;

/**
 * Printed record of a canonical card: everything published data derives,
 * minus the hand-authored behavior planes. One record per unique English
 * name (rule 201.3); reprints fold into `printings`. Authored card modules
 * reference a generated record and add behavior on top.
 */
export type AcPrintedCard =
  | AcDistributiveOmit<AcContenderCard, "abilities" | "openingEffects">
  | AcDistributiveOmit<
      AcClashCard,
      | "abilities"
      | "keywords"
      | "keywordValues"
      | "ambushCost"
      | "responseCondition"
      | "additionalDiscard"
    >
  | AcDistributiveOmit<AcClashgroundCard, "abilities" | "keywords">
  | AcDistributiveOmit<
      Extract<AcAccessoryCard, { readonly subtype: "trap" }>,
      | "abilities"
      | "effects"
      | "counterEffects"
      | "modes"
      | "responseCondition"
      | "sacrificeCostReduction"
      | "additionalDiscard"
      | "activationDiscard"
    >
  | AcDistributiveOmit<
      Extract<AcAccessoryCard, { readonly subtype: "weapon" | "relic" | "contender-weapon" }>,
      "abilities" | "additionalDiscard"
    >
  | AcDistributiveOmit<
      AcActionCard,
      | "modes"
      | "effects"
      | "abilities"
      | "responseCondition"
      | "playCondition"
      | "modeCount"
      | "additionalModeIf"
      | "additionalSend"
      | "healthCostReduction"
      | "distinctColorPayment"
      | "sacrificeCostReduction"
      | "discardCostReduction"
      | "selfCostIncrease"
      | "keywords"
      | "selfCostReduction"
      | "additionalDiscard"
    >;

/**
 * Behavior planes permitted for a printed card, resolved by its card type.
 * Adding a variant to `AcPrintedCard` must break this conditional until its
 * rules shape exists.
 */
export type AcRulesFor<Card extends AcPrintedCard> = Card extends {
  readonly cardType: "contender";
}
  ? AcContenderRules
  : Card extends { readonly cardType: "clash" }
    ? AcClashRules
    : Card extends { readonly cardType: "clashground" }
      ? AcClashgroundRules
      : Card extends { readonly cardType: "accessory"; readonly subtype: "trap" }
        ? AcTrapRules
        : Card extends { readonly cardType: "accessory" }
          ? AcAccessoryRules
          : Card extends { readonly cardType: "action" }
            ? AcActionRules
            : never;

/** CR 107.4c, 208. Read every printed affiliation symbol. */
export function affiliationsOf(
  definition: AcCardDefinition | AcPrintedCard,
): readonly AcAffiliation[] {
  if (definition.cardType !== "clash" && definition.cardType !== "contender") return [];
  return definition.affiliation
    ? [definition.affiliation, ...(definition.additionalAffiliations ?? [])]
    : [];
}

export function matchesAffiliation(
  definition: AcCardDefinition | AcPrintedCard,
  desired: readonly string[],
) {
  return affiliationsOf(definition).some((a) => desired.includes(a));
}

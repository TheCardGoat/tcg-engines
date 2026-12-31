import type { CardColor, CardType, KeywordEffect, KeywordEffectEntry, Zone } from "./card.ts";

// ── Duration ──────────────────────────────────────────────────────────────────
// How long a buff/debuff/grant lasts once applied.

export type EffectDuration =
  | "permanent" // While the card is in play / while the precondition holds
  | "thisTurn" // Until end of the current turn
  | "thisBattle" // Until end of the current battle
  | "whileLinked"; // While this unit is in a linked state

/**
 * Area protected by a zone-level damage-prevention effect.
 *
 * `zone` addresses one exact engine zone. In particular,
 * `{ kind: "zone", zone: "shieldArea" }` means only face-down Shields.
 * `shieldArea` follows rules 4-6-2/3 and covers both the Shield section and
 * the Base section. Keeping the printed area distinct from physical zones
 * prevents "Shields" and "shield area cards" from becoming synonyms.
 */
export type DamageProtectionArea = { kind: "zone"; zone: Zone } | { kind: "shieldArea" };

// ── Timing ────────────────────────────────────────────────────────────────────
// When an effect activates from a game event or player action.

export type EffectTiming =
  | "burst" // When this card's shield is flipped
  | "deploy" // When this card enters the battle area
  | "attack" // When this unit declares an attack
  | "whenPaired" // At the moment a pilot is paired with this unit
  | "whenLinked" // At the moment this unit links with a pilot
  | "destroyed" // When this card is sent to the trash by destruction
  | "whenHealed" // When this card's damage counters are reduced by a recoverHP action
  | "main" // Command card: can be played during Main Phase
  | "action" // Command card: can be played during Action Step
  | "activate:main" // Activated ability: pay cost during Main Phase
  | "activate:action" // Activated ability: pay cost during Action Step
  | "onEnemyEffectDamage" // When this unit receives enemy effect damage
  | "onEffectDamageReceived" // When a card receives effect damage
  | "onRestedByEnemyEffect" // When one of your cards is rested by an enemy effect
  | "onUnitEffectCostPaid" // When a player pays resources for one of their Unit effects
  | "onApReducedByEnemy" // When this unit's AP is reduced by an enemy effect
  | "onExResourcePlaced" // When you place an EX Resource
  | "onExResourceExiled" // When one of your EX Resources is exiled from the game
  | "onEnemyLinkUnitDestroyed" // When an enemy Link Unit is destroyed
  | "onUnitDestroyedByEffectDamage" // Lethal effect damage only, excluding direct destruction
  | "onDestroyByBattle" // When this Unit destroys an enemy Unit with battle damage (attacker side)
  | "onBattleDamageDealtToUnit" // When this Unit deals battle damage to an enemy Unit
  | "onRestedByEffect" // When this Unit is rested by an effect
  | "onSetActiveByEffect" // When this Unit is set active by an effect
  | "onBlocked" // When this Unit is blocked by an enemy Unit
  | "onShieldAreaCardDestroyByBattle" // When this Unit destroys an enemy shield-area card with battle damage
  | "onBattleDamageReceived" // When this card receives battle damage
  | "onDrawByEffect" // When a player draws one or more cards with an effect
  | "onSupportUsed" // When this card's <Support> increases a Unit's AP
  | "onCommandEffectActivated" // When a Command's Main/Action effect is activated
  | "startOfTurn" // Start step, after active-step effects (7-2-4-1)
  | "endOfTurn"; // At the end of the source controller's turn

// ── Effect Type ───────────────────────────────────────────────────────────────
// Game-rule category, maps to how the engine registers the effect.

export type EffectType =
  | "constant" // Passively evaluated; no event trigger
  | "triggered" // Fires automatically when the timing event occurs
  | "activated" // Player pays a cost to fire during their turn
  | "command" // One-time resolution when a Command card is played
  | "substitution"; // Replaces a game rule rather than adding to it

// ── Activation Cost ───────────────────────────────────────────────────────────
// What the player pays to activate the effect. Kept separate from conditions
// because costs mutate game state (you pay them), while conditions are read-only checks.

export interface EffectCost {
  /** Rest the card that owns this effect (e.g. "Rest this Base：") */
  restSelf?: boolean;
  /** Number of resources to rest, shown as ② in card text */
  payResources?: number;
  /** Discard N cards from hand as cost */
  discardCount?: number;
  /** Optional hand-card restriction for discard costs like "discard 1 (Zeon) Unit card". */
  discardFilter?: TargetFilter;
  /** Rest N friendly units as cost */
  restFriendlyUnits?: number;
  /** Rest the first matching friendly card as an activation cost. */
  restTarget?: TargetFilter;
  /** Destroy this many friendly Units as payment, separately from destroySelf. */
  destroyUnits?: { count: number; filter: TargetFilter; uniqueNames?: boolean };
  /** Choose and exile matching cards from your trash as an activation cost. */
  exileFromTrash?: TargetFilter;
  /** Return the card that owns this effect to its owner's deck as an activation cost. */
  returnSelfToDeck?: "top" | "bottom";
  /**
   * Destroy the card that owns this effect as part of paying the cost
   * (printed "Destroy this Unit：" — e.g. GD02-011 Moebius Peacemaker Team).
   *
   * Semantically a cost, not an effect action: paid up-front in `payCost`
   * before any directive resolves. Executes AFTER every other cost
   * component so any self-resting / resource-spending / discarding /
   * friendly-resting is observed before the source leaves play. In
   * practice mutually exclusive with `restSelf` (a printed cost doesn't
   * both rest and destroy the same card); if both are ever specified,
   * `destroySelf` still wins at the end.
   */
  destroySelf?: boolean;
}

// ── Restriction ───────────────────────────────────────────────────────────────
// Modifiers on when/how often an effect can activate.

export type EffectRestriction = { type: "oncePerTurn" } | { type: "optional" };

// ── Activation ────────────────────────────────────────────────────────────────
// Answers the question: WHEN does this effect activate?
// Triggered, activated, and command effects use timing. Constant and passive
// substitution effects are always evaluated and only use qualification,
// conditions, and restrictions.

export interface EffectActivation {
  /** When the effect fires. Multiple timings allowed, e.g. ["main", "action"]. */
  timing?: EffectTiming[];
  /**
   * Pilot attribute qualification for pair/link-gated effects.
   * Reuses AttributeFilter so any card attribute can be matched.
   * Undefined = any pilot qualifies (or timing doesn't involve pilot pairing).
   *
   * Example: 【When Paired･(Cyclops Team) Pilot】→ { attribute: "trait", comparison: "includes", value: "Cyclops Team" }
   */
  qualification?: AttributeFilter;
  /**
   * Board-state conditions that must all hold true (ANDed) before the effect can activate.
   * These are read-only checks — they do not mutate game state.
   */
  conditions?: EffectCondition[];
  /**
   * Meta-restrictions on activation: once-per-turn, optional, etc.
   */
  restrictions?: EffectRestriction[];
}

// ── Target Filter ─────────────────────────────────────────────────────────────
// Describes which card(s) an action targets or a condition inspects.
// Answers the question: TO WHOM does this effect apply?

export type TargetOwner = "self" | "friendly" | "opponent" | "any";

/**
 * A numeric reference to a stat on the effect's source card.
 *
 * Used as the `value` of a numeric AttributeFilter to express card text like
 * "enemy Unit whose Lv. is equal to or lower than this Unit" — the RHS of
 * the comparison is resolved at evaluation time from the source card's own
 * stat rather than a printed literal.
 *
 * For pilot-resident effects, "this Unit" refers to the paired unit (rule
 * 3-3-9-1); the engine reads via `ctx.selfIdentityCardId`, which is rebound
 * to the paired unit by `buildTargetResolutionContext`.
 */
export interface SourceStatRef {
  ref: "source" | "eventSource";
  stat: "hp" | "ap" | "cost" | "level";
}

/**
 * Structured attribute predicate for TargetFilter.
 *
 * Numeric attributes (hp, ap, cost, level) support ordered comparisons.
 * Single-value string attributes (color, zone, name) support equality checks.
 * Array string attributes (trait) support membership checks.
 *
 * The `or` variant composes a logical-OR of nested predicates. Because the
 * outer `attributeFilters` list is ANDed together, nesting `or` inside that
 * list gives full mixed AND/OR expressive power — e.g. "(Zeon) OR (Neo Zeon)
 * Unit with Lv.4 or lower" becomes a two-element list: `[OR{Zeon,NeoZeon}, lvLte4]`.
 */
export type AttributeFilter =
  | {
      attribute: "hp" | "ap" | "cost" | "level";
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      /**
       * A printed numeric literal, OR a `SourceStatRef` sentinel that resolves
       * to a stat on the effect source at evaluation time. See `SourceStatRef`.
       */
      value: number | SourceStatRef;
    }
  | {
      attribute: "color" | "zone";
      comparison: "eq" | "neq";
      value: string;
    }
  /** Exact bracketed Pilot name printed in a Unit's Link conditions. */
  | { attribute: "linkName"; comparison: "includes"; value: string }
  | {
      attribute: "name";
      comparison: "eq" | "neq" | "includes" | "excludes";
      value: string;
    }
  | {
      attribute: "trait";
      comparison: "includes" | "excludes";
      value: string;
    }
  | {
      /** Match the printed card category inside a composed attribute predicate. */
      attribute: "cardType";
      comparison: "eq" | "neq";
      value: CardType;
    }
  | {
      /** Match a printed or currently effective keyword. */
      attribute: "keyword";
      comparison: "includes" | "excludes";
      value: KeywordEffect;
    }
  | {
      /**
       * Match cards that carry an effect with the given activation timing,
       * e.g. "enemy Unit with a 【Destroyed】 effect".
       */
      attribute: "effectTiming";
      comparison: "includes" | "excludes";
      value: EffectTiming;
    }
  | {
      /**
       * "Unit (is paired with) / (has no paired) Pilot" predicate. `value:
       * true` matches a Unit currently paired with any Pilot; `value:
       * false` matches a Unit with no paired Pilot. Returns false for
       * non-unit cards (only units carry pair state).
       */
      attribute: "paired";
      comparison: "eq";
      value: boolean;
    }
  | {
      /**
       * "Unit paired with an (X)-trait Pilot" predicate. Matches a Unit
       * whose currently paired Pilot's traits list includes the named
       * trait (case-insensitive). With `comparison: "excludes"`, matches
       * a Unit that is either unpaired OR whose paired Pilot lacks the
       * trait. Returns false for non-unit cards.
       */
      attribute: "pairedPilotTrait";
      comparison: "includes" | "excludes";
      value: string;
    }
  | {
      /** Match the color of the Pilot currently paired with a Unit. */
      attribute: "pairedPilotColor";
      comparison: "eq" | "neq";
      value: CardColor;
    }
  | {
      /** Match the level of the Pilot currently paired with a Unit. */
      attribute: "pairedPilotLevel";
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      value: number | SourceStatRef;
    }
  | {
      /**
       * "Pilot paired with a Unit whose level is N" predicate. Matches a
       * Pilot in play by looking up the Unit currently paired to it.
       * Returns false for non-pilot cards or unpaired pilots.
       */
      attribute: "pairedUnitLevel";
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      value: number | SourceStatRef;
    }
  | {
      /**
       * Logical-OR composition of nested attribute predicates.
       * Matches when ANY of the `filters` matches. Nestable.
       *
       * Example — "(Zeon) OR (Neo Zeon) Unit":
       *   { attribute: "or", filters: [
       *       { attribute: "trait", comparison: "includes", value: "zeon" },
       *       { attribute: "trait", comparison: "includes", value: "neo zeon" },
       *   ]}
       */
      attribute: "or";
      filters: AttributeFilter[];
    }
  | {
      /**
       * Logical-AND composition of nested attribute predicates. This is
       * primarily useful inside an `or` branch, where the outer
       * `attributeFilters` array cannot express a grouped conjunction.
       */
      attribute: "and";
      filters: AttributeFilter[];
    };

export interface TargetFilter {
  owner: TargetOwner;
  /**
   * Restrict a runtime-synthesised interaction to this exact public set.
   * Card definitions normally use printed attributes instead; queued
   * replacement choices use IDs so the simulator can highlight each
   * eligible board object, including duplicate card names.
   */
  instanceIds?: readonly string[];
  cardType?: CardType | CardType[];
  /** "Choose 1" → count: 1 | "Choose 1 to 2" → count: { min: 1, max: 2 } | "All" → count: "all" */
  count?:
    | number
    | "all"
    | { min: number; max: number }
    /** The upper bound is the number of matching cards when this target is chosen. */
    | { min: number; maxMatching: TargetFilter };
  state?:
    | "rested"
    | "active"
    | "damaged"
    | "undamaged"
    | readonly ("rested" | "active" | "damaged" | "undamaged")[];
  /**
   * Zone the target must be in. When absent, defaults to BattleArea for units.
   * Used for effects like "this card in your hand gets cost -1".
   */
  zone?: Zone;
  /** Structured attribute predicates, ANDed together */
  attributeFilters?: AttributeFilter[];
  /** Restrict matches to cards with the highest value of this numeric property among candidates. */
  highest?: "level" | "cost" | "ap" | "hp";
  /** Restrict matches to cards with the lowest value of this numeric property among candidates. */
  lowest?: "level" | "cost" | "ap" | "hp";
  /** Candidate's owner must have the greatest number of Units among all opponents. */
  ownerHasMostUnits?: boolean;
  hasKeyword?: KeywordEffect;
  /** Restrict matches to cards that do not currently have this keyword. */
  lacksKeyword?: KeywordEffect;
  hasAnyKeyword?: boolean;
  isLinkUnit?: boolean;
  isToken?: boolean;
  /**
   * When true, the card owning the effect (the source) is excluded from
   * the candidate set. Used by "choose one OTHER friendly unit" phrasings
   * — Support (rule 13-1-3), "another friendly unit" activated abilities,
   * etc. Relies on the target-DSL context's `sourceCardId` to identify
   * the source at evaluation time.
   */
  excludeSource?: boolean;
  /**
   * Explicit instance ids to exclude from the candidate set. Used by
   * rules-management (battle-area excess) when multiple Units enter the
   * board in the same effect resolution and all must remain (11-4-2-2).
   */
  excludeInstanceIds?: readonly string[];
  /**
   * Combat-participation predicate for "battling" phrasings.
   *
   * - `true`  → card must be one of the two combatants in the current
   *             attack (`g.turnMetadata.pendingCombat.attackerId` or,
   *             when the target is a card rather than `"direct"`, the
   *             defending unit's id). On a direct attack the defender is
   *             a player rather than a card, but damage is routed by rule
   *             8-5-2-1 at the defender's Base (if any) and otherwise at
   *             shields — the resolver mirrors that routing, so the
   *             defender's baseSection card(s) (when present) or
   *             shieldArea cards (otherwise) also match `true`.
   * - `false` → card must NOT be a combatant in the current attack.
   * - omitted → no constraint (default).
   *
   * When no combat is in progress the battling set is empty: `true`
   * matches nothing and `false` matches every card. Composes naturally
   * with `owner` — e.g. `{ owner: "opponent", isBattling: true }` picks
   * the enemy unit currently in combat with the source, the canonical
   * "battling enemy Unit" phrasing (Carta's Graze Ritter GD02-073,
   * Moebius Peacemaker Team GD02-011, Heart Set on Revenge GD02-118).
   *
   * Object form `{ opponentMatches: <sub-filter> }` — card is battling AND
   * its current opponent matches `<sub-filter>`. Used for phrasing like
   * "battling a Unit with <Blocker>" where the constraint applies to the
   * combatant facing this card, not this card itself. Sub-filter must not
   * nest another `isBattling.opponentMatches` (depth-of-1 only).
   */
  isBattling?: boolean | { opponentMatches: TargetFilter };
  /** Match the defending card currently being attacked (never the attacker). */
  isBeingAttacked?: boolean;
}

/** A target filter that can only describe Unit candidates. */
export type UnitTargetFilter = Omit<TargetFilter, "cardType"> & { cardType: "unit" };

// ── Token Spec ────────────────────────────────────────────────────────────────
// Inline token definition found in card text:
// [Gundam]((White Base Team)·AP3·HP3) → { name:"Gundam", traits:["white base team"], ap:3, hp:3 }

export type UnitRestriction =
  | "cannotAttack"
  | "cannotBeAttacked"
  | "cannotSetActive"
  /** Only the affected Unit's controller is forbidden from readying it by effect. */
  | "cannotReadyByOwnEffect"
  | "cannotPairPilot"
  | "cannotActivateBlocker";

export interface TokenSpec {
  name: string;
  traits: string[];
  ap: number;
  hp: number;
  keywordEffects?: KeywordEffectEntry[];
  /** Static token text: "This Unit can't choose the enemy player as its attack target." */
  cantTargetPlayer?: boolean;
  /** Static restrictions printed on the generated Unit token. */
  restrictions?: UnitRestriction[];
  deployState: "active" | "rested";
  /**
   * Card number of the printed token card backing this token (e.g.
   * "T-001" for the Gundam token from White Base). When present, the
   * `deployToken` handler registers the printed card definition from
   * the catalog so the simulator's CDN image pipeline can resolve real
   * artwork. Absent → handler falls back to a synthetic UnitCard def
   * built from the inline TokenSpec, which renders only the tinted
   * fallback (no image).
   */
  printedCardNumber?: string;
}

// ── Conditions ────────────────────────────────────────────────────────────────
// Discriminated union. Engine switches on `type` to evaluate board state.
// These are read-only checks — they never mutate game state.

export type EffectCondition =
  | {
      /** Number of players other than the effect controller. */
      type: "enemyPlayerCount";
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      count: number;
    }
  | {
      /** Number of face-down Shield cards controlled by a player. */
      type: "shieldCount";
      owner: "friendly" | "opponent";
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      count: number;
    }
  | {
      type: "unitCount";
      owner: "friendly" | "opponent" | "any";
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      count: number;
      /**
       * Trait predicate. A single string matches cards whose trait list
       * includes that trait (case-insensitive). An array matches cards
       * carrying ANY one of the listed traits (OR semantics) — used for
       * "(Zeon)/(Neo Zeon) Units" and similar faction-OR preconditions.
       * An empty array matches nothing.
       */
      hasTrait?: string | readonly string[];
      /** Restrict the count to Units carrying this printed or effective keyword. */
      hasKeyword?: KeywordEffect;
      /** Additional structured Unit predicates, such as a paired Pilot trait. */
      attributeFilters?: AttributeFilter[];
      isToken?: boolean;
      /** True when "another" is used — the unit owning this effect is excluded from the count */
      excludeSelf?: boolean;
      /** True when the condition targets link units specifically */
      isLinkUnit?: boolean;
      /** Filter by exhaustion state — "rested" or "active" */
      state?: "rested" | "active";
    }
  | {
      type: "cardInZone";
      owner: "friendly" | "opponent";
      zone: Zone;
      cardType?: CardType;
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      count: number;
      /**
       * Trait predicate. A single string matches cards whose trait list
       * includes that trait (case-insensitive). An array matches cards
       * carrying ANY one of the listed traits (OR semantics) — e.g.
       * "(Zeon)/(Neo Zeon) Unit cards in your trash". An empty array
       * matches nothing.
       */
      hasTrait?: string | readonly string[];
      /** Match cards with the specified color. Resources and tokens without color do not match. */
      hasColor?: CardColor;
      /** Match cards whose name contains this substring (case-insensitive) */
      hasName?: string;
      /** Structured attribute predicates, ANDed together */
      attributeFilters?: AttributeFilter[];
    }
  | {
      type: "deployedThisTurnCount";
      owner: "friendly" | "opponent";
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      count: number;
      cardType?: CardType;
      hasTrait?: string | readonly string[];
      attributeFilters?: AttributeFilter[];
    }
  | {
      /** A Command matching this filter was activated during the current turn. */
      type: "activatedCommandThisTurn";
      owner: "friendly" | "opponent";
      target: TargetFilter;
    }
  | {
      type: "handCount";
      owner: "friendly" | "opponent";
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      count: number;
    }
  | {
      /** The opponent discarded through an effect originating from you this turn. */
      type: "opponentDiscardedByYourEffectThisTurn";
    }
  | { type: "unitEffectResourcesPaidThisTurn"; minimum: number }
  | { type: "drewByEffectThisTurn" }
  | { type: "noEnemyUnitsAttackedThisTurn" }
  | { type: "hasNotReadiedOwnResourceByEffectThisTurn" }
  | { type: "pairedUnitDestroyedEnemyInBattleThisTurn" }
  | {
      /** A friendly Unit was destroyed by a friendly card with this trait during this turn. */
      type: "friendlyUnitDestroyedByFriendlyTraitThisTurn";
      trait: string;
    }
  | { type: "selfIsDamaged" }
  | { type: "selfIsAttacking" }
  | { type: "selfIsUnpaired" }
  | {
      /**
       * 【During Pair】 — true while this Unit has a paired Pilot.
       *
       * For pilot-resident effects, "this Unit" resolves to the paired
       * unit via `selfIdentityCardId` (rule 3-3-9-1). This encodes rules
       * 13-2-10-1 / 13-2-10-2 as a continuous state gate rather than as
       * an activation timing.
       */
      type: "duringPair";
    }
  | {
      /**
       * 【During Link】 — true while this Unit is linked with a Pilot that
       * satisfies its link condition.
       *
       * For pilot-resident effects, "this Unit" resolves to the paired
       * unit via `selfIdentityCardId` (rule 3-3-9-1). This encodes rules
       * 13-2-12-1 / 13-2-12-2 as a continuous state gate rather than as
       * an activation timing.
       */
      type: "duringLink";
    }
  | {
      /**
       * "While this Unit is rested" — true when the source card (or, for
       * pilot-resident effects, the paired unit it identifies as) is in
       * the rested (exhausted) state. Returns false for cards that have
       * no rest state (commands, resources, pilots without a paired unit).
       */
      type: "selfIsRested";
    }
  | {
      /**
       * "While this Unit is active" — the inverse of `selfIsRested`.
       * Returns false for cards that have no rest state.
       */
      type: "selfIsActive";
    }
  | {
      /**
       * True when the source unit is attacking an opposing Unit, not the enemy player.
       * Reads `pendingCombat.target` and returns false for direct attacks.
       */
      type: "isAttackingUnit";
    }
  | {
      /**
       * True when the source unit is the attacker and the attack target is
       * the opposing player (i.e. a "direct" attack). Reads
       * `pendingCombat.target === "direct"` combined with
       * `isAttacking(self)`. Returns false when no combat is in progress,
       * the source is not the attacker, or the attack targets a unit.
       */
      type: "isAttackingPlayer";
    }
  | { type: "selfHasKeyword"; keyword: KeywordEffect }
  | { type: "selfHasTrait"; trait: string }
  | {
      /**
       * True when the source Unit is paired with a Pilot carrying the named
       * trait. For pilot-resident effects, "self" resolves to the paired
       * unit via rule 3-3-9-1 before checking that unit's paired Pilot.
       */
      type: "selfPairedPilotHasTrait";
      trait: string;
    }
  | {
      /**
       * True when the source Unit is paired with a Pilot of the specified
       * color. For pilot-resident effects, "self" resolves to the paired
       * unit before checking that unit's paired Pilot.
       */
      type: "selfPairedPilotHasColor";
      color: CardColor;
    }
  | {
      /**
       * True when the source card's current Deploy trigger came from the
       * specified zone. Used by text such as "If you deploy this Unit from
       * your trash...". Only meaningful on deploy-timed effects.
       */
      type: "deployedFromZone";
      zone: Zone;
    }
  | {
      /**
       * True when the event that triggered this effect references "this Unit".
       * For pilot-resident effects, "this Unit" resolves to the paired unit
       * via rule 3-3-9-1.
       */
      type: "eventCardIsSelf";
    }
  | {
      /**
       * True when the event that triggered this effect was caused by "this Unit".
       * For pilot-resident effects, "this Unit" resolves to the paired unit
       * via rule 3-3-9-1.
       */
      type: "eventSourceIsSelf";
    }
  | {
      /**
       * True when the card referenced by the triggering event matches the
       * supplied filter. Used by observer text such as "when one of your
       * (Tekkadan)/(Teiwaz) Units receives effect damage".
       */
      type: "eventCardMatches";
      target: TargetFilter;
    }
  | {
      /**
       * True when the card that caused the triggering event matches the
       * supplied filter. Used by "when your Unit deals battle damage..."
       * observer text.
       */
      type: "eventSourceMatches";
      target: TargetFilter;
    }
  | {
      /** True when an observed attack event targets an opposing Unit rather than the player. */
      type: "eventAttackTargetsUnit";
    }
  | {
      /** The trigger source (or its paired Unit) was the declared attack target. */
      type: "eventAttackTargetsSelf";
    }
  | {
      /**
       * True when the Unit defeated by the triggering battle event matches
       * the supplied filter. Pair-sensitive predicates use the Pilot that
       * was attached when the Unit was defeated, even after both cards have
       * moved to trash.
       */
      type: "eventDefeatedCardMatches";
      target: TargetFilter;
    }
  | {
      /**
       * True when the triggering event's player is the source controller.
       * Used by "when you ..." event text.
       */
      type: "eventPlayerIsSelf";
    }
  | {
      /**
       * True when the triggering event's player is the source controller's opponent.
       * Used by text like "by one of your opponent's effects".
       */
      type: "eventPlayerIsOpponent";
    }
  | {
      /** Compares the number of EX Resources used by the triggering event. */
      type: "eventPaidExResources";
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      count: number;
    }
  | {
      /** True when the damage event came from the source controller's opponent. */
      type: "eventDamageSourceIsOpponent";
    }
  | {
      /** Restricts a triggered effect to battle or effect damage events. */
      type: "eventDamageType";
      damageType: "battle" | "effect";
    }
  | {
      /**
       * "the unit this pilot is linked to has trait X" — evaluated against
       * the paired unit's trait list when the effect source is a pilot.
       * A single string matches when the linked unit carries that trait;
       * an array matches when the linked unit carries ANY of the listed
       * traits (OR semantics — mirrors PR #118's trait-OR shape).
       *
       * Returns false when the source is not a pilot, the pilot is not
       * paired, or the linked unit carries none of the specified traits.
       * An empty array matches nothing (deliberately vacuously false, to
       * avoid card-data bugs producing an always-true gate).
       *
       * Case-insensitive, matching `selfHasTrait` / `AttributeFilter.trait`.
       */
      type: "linkedUnitHasTrait";
      trait: string | readonly string[];
    }
  | {
      /**
       * True when the linked unit's color matches the specified value.
       *
       * Semantics mirror `linkedUnitHasTrait`: resolves via the
       * pilot-rebound `selfIdentityCardId` (rule 3-3-9-1) and is false
       * when the source is not a pilot, the pilot is not paired, or the
       * linked unit's color does not match.
       */
      type: "linkedUnitHasColor";
      color: CardColor;
    }
  | { type: "selfIsColor"; color: CardColor }
  | {
      /** "this Unit has 5 or more AP" — checks a stat on the card owning this effect */
      type: "selfStat";
      stat: "ap" | "hp";
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      value: number;
    }
  | { type: "isTurn"; whose: "friendly" | "opponent" }
  | {
      type: "playerLevel";
      comparison: "eq" | "lt" | "lte" | "gt" | "gte";
      value: number;
    }
  | { type: "friendlyBaseInPlay"; color?: CardColor; hasTrait?: string }
  | { type: "enemyLinkUnitDestroyedDuringAttack" }
  | {
      /** Compound condition: all sub-conditions must hold */
      type: "and";
      conditions: EffectCondition[];
    }
  | {
      /** Compound condition: at least one sub-condition must hold. */
      type: "or";
      conditions: EffectCondition[];
    };

// ── Actions ───────────────────────────────────────────────────────────────────
// Discriminated union — every variant is fully typed.
// Answers the question: WHAT happens?

export type EffectAction =
  | { action: "draw"; count: number }
  /** Draw cards for the player recorded as destroying the triggering card. */
  | { action: "drawEventDestroyer"; count: number }
  | {
      /** Draw first, then open a player choice over the updated hand. */
      action: "drawThenDiscard";
      drawCount: number;
      discardCount: number;
      activateDiscardedCommand?: { trait: string; timing: "main" | "action" };
    }
  | {
      /** Draw and then discard once for each opposing player. */
      action: "drawThenDiscardByOpponentCount";
    }
  | {
      /**
       * Optionally resolve an action, evaluate a condition against the
       * resulting public state, then enqueue a normal follow-up effect.
       * With `first`, this models printed "Do A. Then, if ..., choose ..."
       * text whose later targets are not legal until A has finished. Without
       * `first`, it stages a fresh player-input window after a modal choice.
       */
      action: "resolveThenQueue";
      first?: EffectAction;
      condition?: EffectCondition;
      followUp: CardEffect;
    }
  | {
      /**
       * Stage a fresh effect whose choices belong to the opposing player.
       * The queued effect treats that opponent as "you"; queueing the same
       * action from it hands a follow-up choice back to the original player.
       */
      action: "queueEffectForOpponent";
      effect: CardEffect;
    }
  | {
      /** Queue one independently controlled copy of an effect for every player in scope. */
      action: "queueEffectForPlayers";
      scope: "all" | "opponents";
      effect: CardEffect;
    }
  | { action: "drawIfTargetMatches"; count: number; target: TargetFilter }
  | { action: "drawAll"; count: number }
  | {
      /** Effect-step resource payment for text like "You may pay ①. If you do..." */
      action: "payResources";
      count: number;
    }
  | {
      /**
       * Create a temporary trigger that watches a later game event during
       * the declared duration, then resolves `effect` if the event's card
       * matches `eventCardFilter`.
       */
      action: "createDelayedTrigger";
      duration: EffectDuration;
      eventType:
        | "attackerDestroyedDefender"
        | "enemyCardDestroyedByBattle"
        | "battleDamageDealtToUnit"
        | "unitDestroyed"
        | "turnEnded";
      /** Additional event paths that satisfy the same delayed condition. */
      additionalEventTypes?: readonly (
        | "attackerDestroyedDefender"
        | "battleDamageDealtToUnit"
        | "shieldAreaCardDestroyedByBattle"
        | "unitDestroyed"
        | "turnEnded"
      )[];
      eventDamageType?: "battle" | "effect";
      oncePerSimultaneousGroup?: boolean;
      /** Unit chosen now to receive the delayed effect. */
      target?: TargetFilter;
      eventCardFilter: TargetFilter;
      eventSourceFilter?: TargetFilter;
      effect: CardEffect;
    }
  | {
      /** Continuous replacement: matching Units enter the battle area rested. */
      action: "deployRested";
      target: TargetFilter;
    }
  | {
      /** Continuous replacement whose level ceiling is 1 plus friendly name matches. */
      action: "deployRestedByFriendlyNameCount";
      names: readonly string[];
      target: TargetFilter;
    }
  | {
      action: "discard";
      count: number;
      /** Optional hand-card restriction for text like "discard 1 red card". */
      filter?: TargetFilter;
    }
  | {
      /** Discard cards explicitly selected through the pending-choice protocol. */
      action: "discardChosen";
      target: TargetFilter;
      activateDiscardedCommand?: { trait: string; timing: "main" | "action" };
    }
  | {
      /**
       * Add the chosen trash card(s) to hand, then open a new discard
       * choice over the updated hand. The follow-up is intentionally
       * staged so a recovered card can itself be selected for discard.
       */
      action: "addFromTrashThenDiscard";
      target: TargetFilter;
      discardCount: number;
    }
  | { action: "millDeckThenDrawIfTrait"; count: number; trait: string; drawCount: number }
  | {
      action: "millDeckThenDamageIfTrait";
      count: number;
      owner: TargetOwner;
      traits: string | readonly string[];
      damage: number;
      target: TargetFilter;
    }
  | {
      action: "millDeckThenDamageByTraitCount";
      count: number;
      owner: TargetOwner;
      traits: string | readonly string[];
      target: TargetFilter;
    }
  | {
      action: "millDeckThenStatModifierIfTrait";
      count: number;
      owner: TargetOwner;
      traits: string | readonly string[];
      stat: "ap" | "hp";
      amount: number;
      duration: EffectDuration;
      target: TargetFilter;
    }
  | {
      action: "millDeckThenStatModifierIfLevel";
      count: number;
      owner: TargetOwner;
      minLevel: number;
      stat: "ap" | "hp";
      amount: number;
      duration: EffectDuration;
      target: TargetFilter;
    }
  | {
      /**
       * Apply a stat modifier whose magnitude is `amountPerMatch` multiplied
       * by the number of cards matching `countFilter`.
       */
      action: "statModifierByCount";
      countFilter: TargetFilter;
      stat: "ap" | "hp";
      amountPerMatch: number;
      duration: EffectDuration;
      target: TargetFilter;
    }
  | {
      /**
       * Apply a stat modifier whose magnitude is `amountPerUniqueName`
       * multiplied by the number of distinct card names matching
       * `countFilter`.
       */
      action: "statModifierByUniqueNameCount";
      countFilter: TargetFilter;
      stat: "ap" | "hp";
      amountPerUniqueName: number;
      duration: EffectDuration;
      target: TargetFilter;
    }
  | {
      /** Constant AP/HP bonus equal to the damage currently marked on the card. */
      action: "statModifierByDamageReceived";
      stat: "ap" | "hp";
      target: TargetFilter;
    }
  | { action: "dealDamage"; amount: number; target: TargetFilter }
  | {
      /**
       * Deal one amount to the chosen target, or a replacement amount when
       * that same target has the specified effective keyword.
       */
      action: "dealDamageByTargetKeyword";
      amount: number;
      keyword: KeywordEffect;
      keywordAmount: number;
      target: TargetFilter;
    }
  | {
      /**
       * Deal damage, then draw only if a Unit damaged by this action is
       * destroyed by that damage.
       */
      action: "dealDamageThenDrawIfDestroyed";
      amount: number;
      target: TargetFilter;
      drawCount: number;
    }
  | {
      /**
       * Deal damage to the card that caused the triggering event.
       * Used for "that Unit" retaliation text after battle damage.
       */
      action: "dealDamageEventSource";
      amount: number;
      sourceFilter?: TargetFilter;
    }
  | {
      /** Deal damage to the first card in the opposing player's Shield Area. */
      action: "dealDamageToFirstOpponentShield";
      amount: number;
    }
  | {
      /** Destroy the first cards in the opposing player's Shield Area without choosing hidden cards. */
      action: "destroyTopOpponentShields";
      count: number;
    }
  | {
      /**
       * Destroy the card referenced by the triggering event.
       * Used for "when this Unit deals battle damage to an enemy Unit,
       * destroy that Unit."
       */
      action: "destroyEventCard";
    }
  | {
      /**
       * Return the card referenced by the triggering event to its owner's hand.
       * Used for "when this Unit deals battle damage to an enemy Unit,
       * return that Unit to its owner's hand."
       */
      action: "returnEventCardToHand";
    }
  | {
      /**
       * Deal damage equal to the number of cards matching `countFilter`.
       * Used by effects such as "damage equal to the number of friendly
       * Unit tokens in play".
       */
      action: "dealDamageByCount";
      countFilter: TargetFilter;
      /** Use the immediately preceding action's affected IDs as the count. */
      countPreviousResolvedTargets?: boolean;
      target: TargetFilter;
    }
  | {
      /**
       * Deal damage based on the source Unit's effective stat. `divisor`
       * models "for each N AP/HP" by flooring stat / divisor.
       */
      action: "dealDamageBySourceStat";
      stat: "ap" | "hp";
      divisor: number;
      damagePerStep: number;
      target: TargetFilter;
    }
  | {
      /**
       * Deal damage to a target whose level is equal to or lower than the
       * Unit selected by an earlier directive in the same effect.
       */
      action: "restThenDamageByChosenUnitLevel";
      amount: number;
      referenceTarget: TargetFilter;
      target: TargetFilter;
    }
  | { action: "dealDamageAll"; amount: number; target: TargetFilter }
  /** Continuous modifier on individual effect and battle damage events. */
  | { action: "increaseDamage"; amount: number; source: TargetFilter; target: TargetFilter }
  | { action: "recoverHP"; amount: number; target: TargetFilter }
  | {
      /**
       * Recover HP from the card referenced by the triggering event.
       * Used by observer text such as "that friendly Unit may recover 2 HP"
       * after a battle-destroy event.
       */
      action: "recoverHPEventCard";
      amount: number;
      sourceFilter?: TargetFilter;
    }
  | {
      action: "rest";
      target: TargetFilter;
      allowSubstitution?: boolean;
      /** Resolve this instruction only when the enclosing play paid one or more EX Resources. */
      requiresPaidExResources?: boolean;
    }
  | {
      /** Typed marker consumed by the generic Base-rest substitution path. */
      action: "substituteBaseRestWithSelf";
    }
  | {
      /** Typed marker for a Base that may rest instead of a friendly Unit. */
      action: "substituteUnitRestWithSelf";
      sourceUnitTrait: string;
    }
  | {
      action: "setActive";
      target: TargetFilter;
      /** Apply the printed attack restriction to the same chosen cards after readying them. */
      cantAttackDuration?: EffectDuration;
    }
  /** "Change the attack target of the battling enemy Unit to it." */
  | { action: "changeAttackTarget"; target: TargetFilter }
  | { action: "returnToHand"; target: TargetFilter }
  /**
   * Place a chosen public card into its owner's trash without treating the
   * move as destruction. Used by rules management for field-limit excess.
   */
  | { action: "placeInTrash"; target: TargetFilter }
  /** Return the Pilot that was paired with the triggering Unit to its owner's hand. */
  | { action: "returnPairedPilotToHand"; color?: CardColor }
  /** Runtime choice for simultaneous movement into a private deck (4-1-7). */
  | {
      action: "returnOrderedPair";
      unitId: string;
      position: "top" | "bottom";
      outermost: "unit" | "pilot";
    }
  /** Return the card paired with the triggering Unit to its owner's deck. */
  | { action: "returnPairedCardToDeck"; position: "top" | "bottom" }
  | {
      action: "returnToDeck";
      target: TargetFilter;
      position: "top" | "bottom";
      /** Shuffle each affected owner's deck after the return completes. */
      shuffle?: boolean;
    }
  | { action: "destroy"; target: TargetFilter }
  /**
   * Begin a Unit-vs-Unit battle that performs only its damage step. Unlike an
   * ordinary attack, this does not rest the source or open attack/block/action
   * windows; it still applies battle damage, First Strike, prevention, and
   * battle-destruction triggers.
   */
  | { action: "beginDamageStepBattle"; target: TargetFilter; attackingUnitId?: string }
  /** CR 5-22-4. The first chosen Unit attacks. The second choice may belong
   * to the opposing player and must be requested after the first. */
  | {
      action: "chooseBattleAttacker";
      target: TargetFilter;
      defenderChosenBy: "controller" | "opponent";
    }
  | { action: "destroyEventCard" }
  | { action: "exile"; target: TargetFilter }
  /** Exile the card whose effect is resolving (for example, from 【Destroyed】). */
  | { action: "exileSelf" }
  | { action: "deploy"; target: TargetFilter; deployState?: "rested" }
  /**
   * "Place the top N cards of the specified player's deck into that player's trash."
   *
   * Mill semantics — see Freeden (GD02-127) 【Destroyed】. `owner` follows the
   * same resolution semantics as other actions:
   *   - `"self"` / `"friendly"` → source controller's deck → own trash
   *   - `"opponent"` → opponent's deck → opponent's trash
   *   - `"any"` → treated as `"self"` (no printed card currently uses `"any"`
   *     for mill; included only for union parity with other actions).
   *
   * `count` greater than the remaining deck is clamped — the handler mills
   * whatever's left and never crashes on an empty / short deck.
   */
  | {
      action: "millDeck";
      count: number;
      owner: TargetOwner;
      /** Test only the cards moved by this instruction. Choose targets after they enter trash. */
      ifMilledTrait?: { trait: string; followUp: CardEffect };
    }
  | {
      /** Mill cards, then choose one matching card from only that mill to return to hand. */
      action: "millDeckThenAddToHand";
      count: number;
      target: TargetFilter;
    }
  | {
      action: "deployFromTrash";
      target?: TargetFilter;
      levelAtMost?: number;
      /** If true, the player must pay the card's printed cost */
      payCost: boolean;
    }
  /** Q498 deploys the same kind of token with no damage or applied effects. */
  | { action: "deployMatchingToken"; target: TargetFilter; deployState: "active" | "rested" }
  | {
      action: "deployToken";
      token: TokenSpec;
      count?: number;
      /** Defaults to the effect controller. Q542 refers to the actual destroyed Unit's owner. */
      recipient?: "destroyedUnitOwner";
    }
  /** "Add this card to your hand." — universal Burst clause on Pilots/Commands */
  | { action: "addSelfToHand" }
  /** "Deploy this card." — Base Burst clause */
  | { action: "deploySelf" }
  /** Deploy this physical card as a Unit with the printed effect's AP/HP override. */
  | { action: "deploySelfAsUnit"; ap: number; hp: number }
  | { action: "addShieldToHand"; count: number; target?: TargetFilter }
  | { action: "addFromTrash"; target: TargetFilter }
  | {
      /** Place the top normal Resource from the controller's resource deck. */
      action: "placeResource";
      state: "active" | "rested";
    }
  | {
      /**
       * Place new EX Resource token(s) into the source controller's resource
       * area. Unlike legacy `placeResource`, this does not move the source
       * card itself.
       */
      action: "placeExResource";
      count?: number;
      state: "active" | "rested";
      recipients?: "source" | "all";
    }
  | {
      /** A named printed Base token with its own traits and HP. */
      action: "deployBaseToken";
      printedCardNumber: string;
      count?: number;
    }
  | {
      /** Deploy new EX Base token(s) into the source controller's base section. */
      action: "deployExBase";
      count?: number;
    }
  | {
      action: "lookAtTopDeck";
      count: number;
      /** "trash" places all cards except the optional revealed card in trash. */
      return: "topAndBottom" | "chooseTop" | "topOrTrash" | "trash";
      /**
       * Destination for revealed cards not selected to stay on top when
       * `return: "chooseTop"` models "return 1 to the top. Place the
       * remaining card(s) ...". When set, the first remaining revealed
       * card stays on top and the rest move to this destination. Omit for
       * legacy tutor-style effects that return all non-tutored cards to
       * the deck bottom.
       */
      remainingDestination?: "bottom" | "trash";
      /**
       * The effect, rather than the player, randomizes every non-tutored
       * revealed card before placing that group on the deck bottom. Printed
       * text uses this for "return the remaining cards randomly to the bottom".
       * When true, clients must not ask the player to order those cards.
       */
      randomizeRemainingToBottom?: boolean;
      /** If present, player may reveal a matching card and add it to hand */
      tutorFilter?: TargetFilter;
      /** Where a tutored matching card goes. Defaults to hand. */
      tutorDestination?: "hand" | "battleArea" | "deckTop" | "pair";
      /** A card must be taken if the looked-at group contains a legal one. */
      tutorRequired?: boolean;
      /** Defaults to the printed "you may reveal" action. A private look
       * that replaces a return to the deck never reveals the chosen card. */
      revealTutor?: boolean;
    }
  /** "Activate this card's 【Main】." — Burst redirects to another timing */
  | { action: "activateTiming"; timing: "main" | "action" }
  /** Activate the paired card's printed Main or Action effect. */
  | { action: "activatePairedCardTiming"; timing: "main" | "action" }
  | { action: "pairPilot"; target: TargetFilter }
  | {
      action: "pairSourceFromZone";
      target: UnitTargetFilter;
      /**
       * The source card must currently be in this zone to pair.
       *
       * Command cards whose text says "pair this card from your trash"
       * use this guard so replaying their Main while they are paired does
       * not make the in-play card a legal source for the trash instruction.
       */
      requiredZone: Zone;
    }
  | { action: "pairEventCardAsPilot"; target: TargetFilter }
  | {
      action: "grantKeyword";
      keyword: KeywordEffect;
      /** The keyword's numeric parameter, e.g. 3 in <Breach 3> */
      keywordValue?: number;
      /** Multiply `keywordValue` by the number of matching cards in play. */
      countFilter?: TargetFilter;
      duration: EffectDuration;
      target: TargetFilter;
    }
  | {
      /** Grant a keyword to the card carried by the triggering event. */
      action: "grantKeywordEventCard";
      keyword: KeywordEffect;
      keywordValue?: number;
      duration: EffectDuration;
      sourceFilter?: TargetFilter;
    }
  | {
      /** Grant a keyword to the card that caused the triggering event. */
      action: "grantKeywordEventSource";
      keyword: KeywordEffect;
      keywordValue?: number;
      duration: EffectDuration;
      sourceFilter?: TargetFilter;
    }
  | {
      /** Copy printed keyword effects from a chosen source card onto target. */
      action: "copyKeywordEffects";
      source: TargetFilter;
      target: TargetFilter;
      duration: EffectDuration;
    }
  | {
      action: "grantTrait";
      trait: string;
      duration: EffectDuration;
      target: TargetFilter;
    }
  | {
      action: "statModifier";
      stat: "ap" | "hp" | "cost";
      amount: number;
      /** Replace the base amount once, without applying two modifiers. */
      insteadIfKeyword?: { keyword: KeywordEffect; amount: number };
      /** Modify only the previous action's recipients, even if they were already rested. */
      usePreviousTargets?: boolean;
      /** Only when this bonus actually raises a Link Unit's AP (GD06-023). */
      readySourceOnLinkApIncrease?: boolean;
      duration: EffectDuration;
      target: TargetFilter;
    }
  | {
      /**
       * Modify a stat by the resource count carried on the triggering
       * `unitEffectCostPaid` event. Used by text like "increase AP by an
       * amount equal to the cost paid."
       */
      action: "statModifierByEventPaidCost";
      stat: "ap" | "hp";
      duration: EffectDuration;
      target: TargetFilter;
    }
  /**
   * "This Unit's AP can't be reduced by enemy effects."
   *
   * `source` narrows which effects are blocked:
   *   - `"enemy"` — only reductions originating from the opponent are blocked.
   *   - omitted / undefined — ALL reductions are blocked (legacy behaviour).
   */
  | { action: "preventStatReduction"; stat: "ap" | "hp"; target: TargetFilter; source?: "enemy" }
  /**
   * "can't receive battle damage from enemy Units with N or less AP"
   *
   * `damageType` narrows to battle-only or effect-only damage. When
   * absent, ALL damage from matching sources is prevented (legacy
   * behaviour).
   *
   * `sourceCardType` narrows the source to a specific card type — used
   * by "can't receive effect damage from enemy Commands" (Gundam Leopard
   * GD02-064). When absent, any card type qualifies.
   */
  | {
      action: "preventDamage";
      target: TargetFilter;
      unitFilter?: TargetFilter;
      damageType?: "battle" | "effect";
      sourceCardType?: CardType;
      /** Restrict prevention to damage originating from an opposing player's card. */
      source?: "enemy";
      /** Prevent only damage whose original amount is at or below this threshold. */
      maxDamageAmount?: number;
      /**
       * How long the prevention persists. Defaults to "permanent" when
       * omitted (preserves the original handler behavior). Cards printing
       * "during this turn" / "during this battle" set the field
       * explicitly so the entry expires on the right cleanup boundary.
       */
      duration?: EffectDuration;
    }
  | {
      /**
       * Reduce damage the target receives. `exResourceAmount` applies
       * instead of `amount` when the resolving Command was paid with one
       * or more EX Resources.
       */
      action: "reduceNextDamage";
      /** Qualifies the source of the incoming damage relative to the protected Unit. */
      unitFilter?: TargetFilter;
      amount: number;
      exResourceAmount?: number;
      target: TargetFilter;
      damageType?: "battle" | "effect";
      source?: "enemy";
      duration: EffectDuration;
      /**
       * Consume the reduction after it applies. Defaults to true for
       * one-shot effects; set false for text such as "during this turn,
       * whenever" that applies to every matching damage event.
       */
      consuming?: boolean;
    }
  | {
      /** Battle damage the target would receive is dealt to redirectTo instead. */
      action: "redirectBattleDamage";
      target: TargetFilter;
      redirectTo: TargetFilter;
      duration: EffectDuration;
    }
  | {
      /** "can't be destroyed by enemy effects" */
      action: "preventDestroy";
      target: TargetFilter;
      source?: "enemy";
      duration: EffectDuration;
    }
  /** "it may choose an active enemy Unit that is Lv.N or lower as its attack target" */
  | {
      action: "chooseAttackTarget";
      unit: TargetFilter;
      /** Alternate `unit.count` when this Command was paid with an EX Resource. */
      exResourceUnitCount?: TargetFilter["count"];
      attackTarget: TargetFilter;
      /** How long the option persists. Defaults to "permanent" when omitted. */
      duration?: EffectDuration;
    }
  /** "Enemy Units must choose that Unit as their attack target when attacking." */
  | {
      action: "forceAttackTarget";
      unit: TargetFilter;
      attackTarget: TargetFilter;
      /** How long the restriction persists. Defaults to "permanent" when omitted. */
      duration?: EffectDuration;
    }
  /** "It won't be set as active during the start phase of your opponent's next turn." */
  | { action: "preventActive"; target: TargetFilter }
  /** "It can't attack during this turn" */
  | { action: "cantAttack"; duration: EffectDuration; target: TargetFilter }
  /** "It may attack on the turn it is deployed." */
  | {
      action: "allowAttackDeployedThisTurn";
      duration: EffectDuration;
      target: TargetFilter;
      /** When present, same-turn attack permission is limited to these targets. */
      attackTarget?: TargetFilter;
    }
  /** "This Unit can't choose the enemy player as its attack target." */
  | { action: "cantTargetPlayer"; whose: "opponent" | "friendly" }
  /**
   * Static unit restrictions that do not fit target modifiers.
   *
   * Used by token/setup text such as "This Unit can't be paired with a
   * Pilot" and "This Unit can't be set as active or paired with a Pilot."
   * The engine may enforce individual restrictions separately; the parser
   * keeps the printed text structured instead of dropping it.
   */
  | {
      action: "restrictUnit";
      target: TargetFilter;
      restrictions: UnitRestriction[];
      duration?: EffectDuration;
    }
  /**
   * Prevents destruction matching a source/effect class.
   *
   * Represents text such as "friendly Units can't be destroyed by enemy
   * effects during this turn." This is intentionally separate from
   * `preventDamage`, because the card is allowed to receive damage; only
   * the destruction event is blocked.
   */
  | {
      action: "preventDestruction";
      target: TargetFilter;
      source?: "enemy";
      cause?: "effect" | "battle";
      duration?: EffectDuration;
    }
  /** Reduce each matching hit in an area for the specified duration. */
  | {
      action: "reduceDamageToZone";
      protectedArea: DamageProtectionArea;
      damageType: "battle" | "effect";
      source: "enemy";
      amount: number;
      duration: EffectDuration;
    }
  /**
   * Prevents damage to either one exact engine zone or every card in the
   * rules-level shield area from a filtered set of Units.
   */
  | {
      action: "preventDamageToZone";
      damageType?: "battle" | "effect";
      protectedArea: DamageProtectionArea;
      unitFilter: TargetFilter;
      duration: EffectDuration;
    }
  /**
   * Constant-effect cost reduction for play-from-hand.
   *
   * A card in play (or in hand, targeting itself) declares that cards
   * matching `target` cost `amount` less to play.  `amount` is a
   * positive integer (the engine subtracts it).
   *
   * Consumed by `computeEffectiveCostInHand` — never pushed into
   * `G.continuousEffects` or handled by the executor.
   *
   * Examples:
   *   - "Friendly (Earth Federation) Units cost 1 less to play"
   *   - "While …, this card in your hand gets cost -1"
   */
  | { action: "costReduction"; amount: number; target: TargetFilter }
  /** A constant reduction while the source card is in its owner's trash. */
  | {
      action: "levelReduction";
      amount: number;
      target: TargetFilter & { owner: "self"; zone: "trash" };
    }
  /**
   * Exact play cost when this Pilot is paired with a Unit matching `unit`.
   * Evaluated by the assign-pilot move after the human chooses the host.
   */
  | { action: "pairingCostOverride"; cost: number; unit: TargetFilter }
  /** Reduce the cost in hand for a chosen host without changing the level. */
  | { action: "pairingCostReduction"; amount: number; unit: TargetFilter }
  | {
      /** Optional play substitution paid by destroying a public board target. */
      action: "deployCostSubstitution";
      level: number;
      cost: number;
      destroyTarget: TargetFilter;
    }
  | {
      /** Conditional alternative level and cost for deploying this Unit from hand. */
      action: "deployCostOverride";
      level: number;
      cost: number;
      condition: EffectCondition;
    }
  | {
      /** Optional Command play substitution paid by discarding a hand card. */
      action: "playCostSubstitution";
      level: number;
      cost: number;
      discardTarget: TargetFilter;
    }
  | {
      action: "costReductionByCount";
      amountPerMatch: number;
      countFilter: TargetFilter;
      target: TargetFilter;
    }
  | {
      action: "levelReductionByCount";
      amountPerMatch: number;
      countFilter: TargetFilter;
      target: TargetFilter;
    }
  /**
   * Lossless parser fallback for card text that is not yet executable.
   *
   * This keeps generated structured JSON faithful to the source card text
   * while making the remaining parser/engine work explicit. Runtime
   * execution currently skips this action; follow-up parser passes should
   * replace it with narrower action variants.
   */
  | { action: "unparsedText"; text: string };

// ── Directives ────────────────────────────────────────────────────────────────
// A directive is a single thing that happens as part of an effect.
// It wraps an action with an optional flag ("you may") and carries the
// instruction for WHAT happens.

export interface EffectDirective {
  /** The action to perform */
  action: EffectAction;
  /**
   * True when the directive is optional ("you may" in card text).
   * The player can choose to skip this directive without failing the effect.
   */
  optional?: boolean;
  /**
   * True when this directive's execution depends on the **immediately
   * preceding** directive actually having **resolved** ("If you do, ..." in
   * card text). Encodes the card-text connective phrase as an inter-directive
   * dependency so the executor can skip this directive when the predecessor
   * did not actually produce an effect.
   *
   * "Resolved" — per action kind — means:
   *   - Optional (`optional: true`): controller opted in AND the action's
   *     own "resolved" check below passes. Declined ⇒ not resolved.
   *   - Mandatory: action's "resolved" check passes.
   *   - Targeted and counted actions (`dealDamage`, `destroy`, `rest`, `setActive`,
   *     `returnToHand`, `returnToDeck`, `exile`, `deploy`, `recoverHP`, `addFromTrash`,
   *     `pairPilot`, `grantKeyword`, `statModifier`, `preventDamage`,
   *     `cantAttack`, `preventStatReduction`, `chooseAttackTarget`,
   *     `dealDamageAll`, `discard`): resolved iff the action's required
   *     target or card count can be fulfilled. A mandatory discard still
   *     discards as many cards as possible when the hand is short (rule
   *     10-1-3), but it does not unlock a following "If you do" clause
   *     (rule 5-20-1).
   *   - Zone-level / non-targeted actions that always report resolved
   *     (`draw`, `addSelfToHand`, `addShieldToHand`,
   *     `deploySelf`, `deployToken`, `deployFromTrash`, `placeResource`,
   *     `lookAtTopDeck`, `activateTiming`, `preventDamageToZone`):
   *     resolved = true. Note: several of these can be _effective_
   *     no-ops when the relevant zone is empty (empty deck/hand/shields,
   *     trash with no valid Unit, no room for a resource). The
   *     "resolved" flag is kept `true` in those cases for predictability
   *     — the printed card text for every known `dependsOnPrevious`
   *     pairing chains off an _optional_ predecessor (see Skip rules
   *     below), so declining the optional already covers the observable
   *     "nothing happened" branch. Clauses that need finer-grained
   *     gating on zone emptiness should model it via an explicit
   *     `EffectCondition` rather than relying on `dependsOnPrevious`.
   *
   * Skip rules:
   *   - Preceding resolved: this directive runs.
   *   - Preceding not resolved (optional declined OR targeted with no
   *     legal targets): this directive is skipped.
   *   - No prior directive in the same list OR prior was a conditional
   *     branch: this directive still runs, but the executor emits a
   *     console warning (card-data bug tolerant).
   *
   * Scope: single list level — the effect's top-level `directives` array,
   * or within a single `thenDirectives` / `elseDirectives` list inside a
   * `ConditionalDirective`. Nesting "If you do" across branches is not
   * modelled; card text that would require it should be restructured into
   * a `ConditionalDirective`.
   *
   * Rule anchor: "If you do" is not a rulebook primitive, but it appears
   * across many cards (Zedas GD02-057, Gundam Mk-II Titans GD02-003,
   * Rick Dias Red GD02-075, Ryusei-Go GD02-058, Quattro Bajeena GD02-098,
   * Gwadan GD02-125, etc.) and always refers back to whether the
   * preceding directive actually resolved.
   */
  dependsOnPrevious?: boolean;
  /**
   * Keep this directive's counted target filter in the same visible prompt
   * as the immediately preceding directive even though execution still
   * depends on that predecessor. Use for jointly printed selections such as
   * "choose 1 A and 1 B; exile them. If you do...". Omit when the printed
   * text says "If you do, choose...", which requires a later prompt.
   */
  sharesTargetChoiceWithPrevious?: boolean;
}

// ── Conditional Directive ─────────────────────────────────────────────────────
// if/then/else tree within an effect's directives.

export interface ConditionalDirective {
  condition: EffectCondition;
  thenDirectives: Directive[];
  elseDirectives?: Directive[];
}

// ── Choose-One Directive ──────────────────────────────────────────────────────
// Modal "do A or B" effects (e.g. ST04-012 Striker Pack: "deploy 1 [Sword
// Strike] or 1 [Launcher Strike]"). The controller picks exactly one option
// at resolution time; the executor runs only that option's directives.
//
// Distinct from `optional` (single skippable directive — allows neither/both
// when combined with another optional) and from `ConditionalDirective` (game-
// state branch, not player choice). Modelled as a player-input primitive so
// the choice is surfaced through the same pending-effect halt machinery as
// target selection and "you may" prompts.
//
// === Authoring constraints (read before nesting prompts inside options) ===
//
//   1. **Stage nested input with `resolveThenQueue`.** The pending-effect queue
//      halts on a chooseOne, the controller answers via
//      `resolveEffect({ chooseOneAnswers })`, and the executor then runs the
//      chosen branch in one pass. A direct nested `optional`, counted target
//      selection, or another `chooseOne` inside an option cannot halt again.
//      Wrap the follow-up CardEffect in a `resolveThenQueue` action without
//      `first` so it is enqueued as the next visible interaction window.
//
//   2. **`chooseOneAnswers` is keyed by top-level directive index.** Same
//      semantics as `optionalAnswers`: nested directives inherit the index
//      of the enclosing top-level entry. Two `chooseOne`s nested inside
//      the same top-level conditional/branch would collide on the key.
//      Place each `chooseOne` at its own top-level slot in the effect's
//      `directives` array if more than one is needed.

export interface ChooseOneOption {
  /** Short label for UI / logs (e.g. "Sword Strike Gundam"). */
  label?: string;
  /**
   * Directives to execute if this option is picked. Further player input must
   * be staged through `resolveThenQueue`; direct nested prompts cannot halt a
   * second time after the modal answer.
   */
  directives: Directive[];
}

export interface ChooseOneDirective {
  kind: "chooseOne";
  /** At least two options must be present — a single-option chooseOne is a card-data bug. */
  options: ChooseOneOption[];
}

/** A directive is either a direct action, a conditional branch, or a choose-one prompt. */
export type Directive = EffectDirective | ConditionalDirective | ChooseOneDirective;

// ── Pilot Keyword ─────────────────────────────────────────────────────────────
// Found on Command cards: 【Pilot】[Name]

export interface PilotKeyword {
  pilotName: string;
}

// ── Card Effect ───────────────────────────────────────────────────────────────
// One 【Keyword】...text block on a card = one CardEffect entry.
// Cards with multiple blocks have multiple entries in their effects[] array.
//
// Three pillars:
//   WHEN  → activation (timing when applicable, qualification, conditions, restrictions) + cost
//   WHAT  → directives (what happens, in order)
//   TO WHOM → target filters on each directive's action

export interface CardEffect {
  /** Game-rule category — tells the engine how to register this effect */
  type: EffectType;
  /** WHEN: activation rules */
  activation: EffectActivation;
  /**
   * WHAT the player pays to activate this effect. Mutates game state.
   * Separate from activation.conditions because costs are paid, not just checked.
   */
  cost?: EffectCost;
  /** WHAT happens: ordered list of actions / conditional branches to execute */
  directives: Directive[];
  /**
   * Instructions introduced by "After activating this card's ..." that are
   * evaluated only after the primary effect has resolved and its lifecycle
   * cleanup has run. This is distinct from `directives`: a played Command is
   * in trash by this point, while an indirectly activated paired Command
   * remains in the battle area.
   */
  afterResolution?: Directive[];
  /** Present only on Command cards that have a 【Pilot】 restriction */
  pilotKeyword?: PilotKeyword;
  /** The original raw text segment that produced this effect — for UI / debug */
  sourceText: string;
}

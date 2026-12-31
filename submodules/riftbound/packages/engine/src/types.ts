import type { StandardSet } from "./standard-sets.ts";
import type { RiftboundCorrection } from "./correction.ts";
import type {
  Ability,
  ActivatedAbility,
  CardBehavior,
  CardCost,
  CardKind,
  Cost,
  FlowCost,
  Effect,
  Domain,
  Keyword,
  Power,
  PlayAllowance,
  MovementRestriction,
  RiftboundBanList,
  Trigger,
  UnitFilter,
} from "@tcg/riftbound-types";
export type PlayerId = "p1" | "p2";
export type Zone =
  | "deck"
  | "runeDeck"
  | "hand"
  | "trash"
  | "banished"
  | "champion"
  | "legend"
  | "board"
  | "chain"
  | "hidden"
  | "removed";
export type Location = "p1:base" | "p2:base" | `battlefield:${number}`;
export type AbilityId = number | string;
export interface TriggeredAbilityOption {
  rulesTextId?: string;
  /** Equipment incarnation granting this trigger, retained after detachment/death. */
  grantedBy?: TargetRef;
  id: AbilityId;
  trigger: Trigger;
}
export interface ActivatedAbilityOption {
  /** Cost variants share the same once-per-turn usage identity. */
  usageId?: AbilityId;
  id: AbilityId;
  ability: ActivatedAbility;
}
export interface ShowOffSnapshot {
  id: string;
  cardId: string;
  name: string;
  might: number;
  energy: number;
  power: number;
  tags: string[];
}
export interface CardInstance {
  /** Created legend exists only while this exact unit incarnation remains on the board. */
  createdBy?: TargetRef;
  creationDuration?: "turn" | "combat";
  /** Explicit "this spell ... this turn" history survives that card's instructed replays. */
  spellDamageHistory?: { turn: number; count: number };
  /** Permanent for this board incarnation. Independent of buffs and buff spending. */
  mightCounters?: number;
  cannotMoveThisTurn?: boolean;
  /** This-turn instances of "I have Assault equal to my Shield." */
  assaultFromShield?: number;
  /** Gear animations expire at turn end or when their source chooses different gear. */
  unitGearEffects?: {
    source: TargetRef;
    might: number;
    timestamp: number;
    untilTurnEnd?: boolean;
  }[];
  baseMightSetAt?: number;
  playPaidCardEnergy?: Record<string, number>;
  shownOff?: ShowOffSnapshot[][];
  /** Actual damage dealt this turn; healing does not clear this history. */
  damagedThisTurn?: boolean;
  /** Empowered status belongs to this board incarnation, not the turn. */
  empowered?: boolean;
  empowermentCount?: number;
  namedSpells?: Record<string, string>;
  /** Flow costs granted to this incarnation until end of turn. */
  skipMoves?: Source[];
  grantedFlow?: FlowCost[];
  chosenTag?: string;
  addedTags?: string[];
  /** Snapshot of copy-layer traits; intrinsic identity and token nature remain unchanged. */
  copiedCard?: { cardId: string; instance: number };
  copyLayers?: { cardId: string; instance: number; attachment?: TargetRef }[];
  preCopyAbilityTimestamp?: number;
  /** Printed text snapshot copied into this Equipment's Effect Text for one attachment. */
  copiedText?: { cardId: string; instance: number };
  /** The board incarnation to which this non-unit is attached. */
  attachedTo?: TargetRef & { turn: number };
  /** Timestamp of this incarnation's active ability-granting effect. */
  abilityTimestamp?: number;
  /** Controller of a delayed replacement established when this spell finalized. */
  recycleOnChainExit?: PlayerId;
  banishOnChainExit?: PlayerId;
  id: string;
  cardId: string;
  owner: PlayerId;
  controller: PlayerId;
  /** Controller before this incarnation's first control-changing effect. */
  controlBase?: PlayerId;
  /** Active control effects in timestamp order, independent of ownership. */
  controlEffects?: { id: string; controller: PlayerId; untilSourceLeaves?: TargetRef }[];
  zone: Zone;
  location?: Location;
  ready: boolean;
  damage: number;
  /** Damage still marked on this incarnation, attributed to the player who dealt it. */
  damageBy?: Partial<Record<PlayerId, number>>;
  buff: number;
  stunned: boolean;
  version: number;
  movesThisTurn?: number;
  /** This board incarnation was present at one of its controller's conquers this turn. */
  conqueredThisTurn?: boolean;
  /** Players forbidden from moving this board incarnation until end of turn. */
  cannotMoveBy?: PlayerId[];
  usedAbilities?: AbilityId[];
  nextDamagePreventions?: {
    id: string;
    controller: PlayerId;
    source: Source;
    remaining?: number;
  }[];
  deathReplacements?: {
    id: string;
    controller: PlayerId;
    source: Source;
    cost?: Cost;
    kind?: "recall" | "banish";
  }[];
  /** Separate delayed doubling replacements, each applying once to every damage event this turn. */
  damageDoublings?: { id: string; controller: PlayerId; source: Source }[];
  /** Permission belongs to the exact banished incarnation and expires as this player's next Ending begins. */
  banishedPlayPermission?: { player: PlayerId };
  hiddenTurn?: number;
  fromHidden?: Location;
  playedFrom?: Zone;
  /** Trait-layer replacement, applied before arithmetic and expiring this turn. */
  baseMightThisTurn?: number;
  modifiers: { amount: number; duration?: "combat" }[];
  granted: Partial<Record<Keyword, number>>;
  /** Abilities granted to this board incarnation until the end of the turn. */
  grantedTriggers?: Trigger[];
  /** Activated abilities granted to this incarnation until end of turn. */
  grantedActivated?: ActivatedAbility[];
  /** Enemy spells and abilities cannot choose this incarnation until end of turn. */
  enemyUntargetableThisTurn?: boolean;
  persistentGranted?: Partial<Record<Keyword, number>>;
  combatGranted?: Partial<Record<Keyword, number>>;
}
export interface TimedPlayAllowance extends PlayAllowance {
  id: string;
  source: TargetRef;
  turn: number;
}
export interface PlayerState {
  skipConquerPoints?: Source[];
  pendingTurnSkips?: number;
  pendingScoringSkips?: number;
  pendingMainPhaseSkips?: number;
  pendingEndingPhaseSkips?: number;
  pendingEndingStepSkips?: number;
  pendingExpirationStepSkips?: number;
  burnedThisTurn?: number;
  /** Private registered choices; no legend objects exist until an effect creates them. */
  additionalLegends?: string[];
  sideboard?: string[];
  collection?: string[];
  /** Persistent public XP; absent in older serialized states means zero. */
  xp?: number;
  xpGainedThisTurn?: number;
  /** Players whose facedown cards this player may inspect until turn end. */
  visibleHiddenOf?: PlayerId[];
  playAllowances?: TimedPlayAllowance[];
  chosenChampion?: string;
  /** The physical setup marker is removed when this copy enters a concealed zone. */
  championSleeveRemoved?: true;
  deck: string[];
  runeDeck: string[];
  hand: string[];
  trash: string[];
  points: number;
  /** Unclaimed first Beginning Phase draw under Tournament 602.4. */
  limitedOpeningDraw?: boolean;
  turns: number;
  skippedBeginningPhases?: number;
  skippedChannelPhases?: number;
  played: number;
  /** Tags of successfully played objects this turn, snapshotted at play. */
  playedTags?: string[];
  finalizedKinds?: CardKind[];
  nonTokenGearPlayedThisTurn?: number;
  finalized: number;
  finalizedCards?: string[];
  /** Snapshots of spell finalizations, retained even after countering or zone changes. */
  finalizedSpells?: { id: string; version: number }[];
  friendlySpellTargetLocations?: Location[];
  nonTokenUnitPlayLocations?: Location[];
  unitOrGearPlayLocations?: Location[];
  unitOrGearFinalizationLocations?: Location[];
  nonTokenUnitDeathLocations?: Location[];
  battlefieldAbilitiesUsed?: string[];
  unitOrGearPlayedToBattlefield?: boolean;
  /** Enemy units/gear targeted by actual spells or unit abilities this turn. */
  enemyTargetsThisTurn?: number;
  /** Enemy board units chosen by this player during this turn. */
  enemyUnitTargetsThisTurn?: number;
  discardedThisTurn?: number;
  /** Actual cards drawn this turn, regardless of the instruction or originating zone. */
  cardsDrawnThisTurn?: number;
  /** Power actually paid this turn, including additional and resolving costs. */
  powerSpentThisTurn?: number;
  /** Largest actual Energy payment for one finalized spell this turn. */
  maximumSpellEnergySpentThisTurn?: number;
  unitsDiedThisTurn?: number;
  /** Actual friendly unit or gear deaths this turn, counted once per permanent. */
  unitsOrGearDiedThisTurn?: number;
  gearDiedThisTurn?: number;
  tokensDiedThisTurn?: number;
  unitsDiedInBeginningThisTurn?: number;
  scored: Location[];
  conqueredThisTurn?: Location[];
  /** Actual points gained directly from holding this turn, excluding triggered bonuses. */
  holdPointsThisTurn?: number;
  energy: number;
  spellEnergy: number;
  showdownEnergy?: number;
  unitEnergy?: number;
  spellPower?: Partial<Record<Power, number>>;
  /** Power restricted to playing gear and paying for gear abilities. */
  gearPower?: Partial<Record<Power, number>>;
  /** Power usable only for unit or gear plays, including alternate and additional costs. */
  permanentPlayPower?: Partial<Record<Power, number>>;
  power: Partial<Record<Power, number>>;
  enterReady: boolean;
  enterReadyThisTurn?: boolean;
  buffBonus?: number;
  nextSpellRepeat?: number;
  gearAbilitiesFinalizedThisTurn?: number;
  nextSpellDiscount?: number;
  nextCardDiscounts?: { energy: number; power: number; afterOrder: number }[];
  nextUnitPlays?: {
    energyDiscount: number;
    powerDiscount: number;
    anyBattlefield?: boolean;
    accelerate?: boolean;
    trigger?: Trigger;
  }[];
  nonTokenUnitCostIncrease?: number;
  nextSpellDamage?: number;
  cannotPlay?: boolean;
  cannotPlaySpells?: boolean;
  freeHide?: boolean;
}
export interface Battlefield {
  /** Original non-token battlefield in Banishment, eligible for this token to swap back. */
  objectId?: string;
  replacedCards?: { id: string; cardId: string; owner: PlayerId }[];
  id: Location;
  cardId: string;
  owner: PlayerId;
  controller?: PlayerId;
  contested?: PlayerId;
}
export interface Source {
  rulesTextId?: string;
  /** Read-only traits of a source whose own departure triggered this ability (383.2.c.3.b). */
  lastKnown?: { might?: number; energy: number; keywords: Partial<Record<Keyword, number>> };
  /** Fixed location of the event observed by this ability. */
  eventLocation?: Location;
  /** Changed types captured before a source leaves the board. */
  kinds?: readonly CardKind[];
  paidCardEnergy?: Record<string, number>;
  shownOff?: ShowOffSnapshot[][];
  movement?: MovementContext;
  chosenTag?: string;
  /** Origin of linked abilities when this source was granted an attachment trigger. */
  linkSource?: TargetRef;
  /** Specific control effect removed by a linked delayed ability. */
  controlEffect?: { id: string; unit: TargetRef };
  linkedCards?: TargetRef[];
  linkedSubject?: TargetRef;
  /** The incarnation produced by this source's own departure event. */
  afterEvent?: { zone: Zone; version: number };
  /** Exact incarnation after the triggering subject’s departure or completed spell play. */
  eventSubjectAfterEvent?: TargetRef & { zone: Zone };
  live?: boolean;
  requiresSourceOnBoard?: boolean;
  id: string;
  cardId: string;
  location?: Location;
  version: number;
}
export interface TargetRef {
  id: string;
  version: number;
}
export interface MovementPayment {
  recordChoice?: number;
  destination: Location;
  paidDestinations: Location[];
  actor: PlayerId;
  basePlayer?: PlayerId;
  moves: {
    card: TargetRef;
    destination: Location;
    restriction?: MovementRestriction;
  }[];
}
export interface MovementContext {
  actor: PlayerId;
  origin: Location;
  destination: Location;
}
export interface FinalizationChoices {
  /** Indices of the Repeat instances being paid, in execution order. */
  repeat?: number[];
  /** One bulleted mode for the original and each additional execution. */
  modes?: number[];
}
export interface PlayContinuation {
  controller: PlayerId;
  source: Source;
  ability: Ability & Pick<Trigger, "optional">;
}
export interface ChainItem {
  triggerPlay?: number;
  isAbility?: boolean;
  spellReplay?: boolean;
  activatedBattlefield?: boolean;
  paidCardEnergy?: Record<string, number>;
  /** Printed Energy of the object referenced by the triggering event. */
  eventSubjectEnergy?: number;
  remembered?: Resolution["remembered"];
  /** Original payer and actual Energy paid at finalization, retained through control changes. */
  spellPayment?: { player: PlayerId; energy: number };
  paidMight?: Record<string, number>;
  /** Incarnations used for each non-resource payment, captured immediately before payment. */
  paidCards?: TargetRef[][];
  afterPlay?: PlayContinuation;
  /** Activation source before costs can remove it; use-ability triggers occur at resolution. */
  activatedSource?: CardInstance;
  activatedBaseEnergy?: number;
  /** Location of the triggering event; independent of the source's live location. */
  eventLocation?: Location;
  choiceTemplate?: Ability;
  repeat?: number[];
  modes?: number[];
  eventPlayer?: PlayerId;
  movement?: MovementContext;
  id: string;
  controller: PlayerId;
  source: Source;
  ability: Ability & Pick<CardBehavior, "timing">;
  targets: TargetRef[][];
  subject?: TargetRef;
  destinations?: Location[];
  spell?: string;
  bonusDamage?: number;
  additionalCostPaid?: boolean;
}
export interface DelayedTrigger {
  remembered?: Resolution["remembered"];
  eventLocation?: Location;
  id: string;
  controller: PlayerId;
  source: Source;
  event: "damage" | "death" | "end" | "play" | "winCombat" | "main" | "hold";
  eventPlayer?: PlayerId;
  filter?: UnitFilter;
  ability: Ability & Pick<Trigger, "optional">;
  subject?: TargetRef;
  once: boolean;
  remaining?: number;
}
export interface PendingPlay {
  createdOnChain?: boolean;
  /** Finalization interrupts this same spell's execution; failure resumes it. */
  replayingResolution?: boolean;
  spellReplay?: boolean;
  /** Entry instructions from the effect creating this token. */
  tokenEntry?: { ready?: boolean; exhausted?: boolean };
  afterPlay?: PlayContinuation;
  recycleAfter?: boolean;
  banishAfter?: boolean;
  cost?: Cost;
  id: string;
  order: number;
  controller: PlayerId;
  card: string;
  ignoreCost?: "energy" | "base" | "all";
  energyDiscount?: number;
  location?: Location;
  replayToOriginalLocation?: true;
  locationRequirements?: (
    | Location
    | "controlledBattlefield"
    | "battlefield"
    | { oneOf: Location[] }
  )[];
  additionalLocation?: Location;
  original: CardInstance;
  originalIndex?: number;
}
export interface PendingTrigger {
  triggerPlay?: number;
  /** Triggers from different events finalize in event order. */
  batch?: number;
  eventSubjectEnergy?: number;
  remembered?: Resolution["remembered"];
  /** Identity of the original ability, shared by its pending trigger instances. */
  abilityId?: AbilityId;
  eventLocation?: Location;
  bonusDamage?: number;
  eventPlayer?: PlayerId;
  subjectChoices?: TargetRef[];
  movement?: MovementContext;
  order: number;
  id: string;
  controller: PlayerId;
  source: Source;
  ability: Omit<Trigger, "event">;
  subject?: TargetRef;
}
export interface Showdown {
  united?: PlayerId[];
  /** The opportunity window has closed; combat damage and result tasks may still remain. */
  closed?: boolean;
  /** Control immediately before conquest, preserved while its triggers resolve. */
  conqueredFromUncontrolled?: boolean;
  skipDamageStep?: boolean;
  recalledAttackers?: boolean;
  restartCombat?: boolean;
  /** Damage above lethal, snapshotted before simultaneous combat damage is dealt. */
  excessDamage?: Partial<Record<PlayerId, number>>;
  playersDesignated?: boolean;
  /** Incarnations that have already triggered each designation in this combat. */
  designated?: { attack: string[]; defend: string[] };
  /** Roles at the most recent designation step, retained until the next cleanup. */
  combatRoles?: Record<string, "attack" | "defend">;
  location: Location;
  attacker: PlayerId;
  defender: PlayerId;
  focus: PlayerId;
  passes: number;
  combat: boolean;
  assignments: Partial<Record<PlayerId, Record<string, number>>>;
}
export type Task =
  | "begin"
  | "score"
  | "channel"
  | "draw"
  | "main"
  | "expire"
  | "checkExpiration"
  | "drawCard"
  | "nextTurn"
  | "combatResult"
  | "combatControl"
  | "combatEnd";
export interface KillAttribution {
  controller?: PlayerId;
  ability?: string;
  player: PlayerId;
  sources: Source[];
  spell: boolean;
}
export type DamageAttributions = Record<string, KillAttribution>;
export interface DeckInspection {
  remainder: string;
  type: "inspectDeck";
  player: PlayerId;
  cards: string[];
  options: string[];
  optional: boolean;
  max: number;
  key?: string;
  destination?: "hand" | "draw" | "banished" | "recycle";
  revealSelection?: boolean;
  orderRemainder?: boolean;
  reveal: boolean;
}
export interface InspectionState {
  continuation: DeckInspection | { type: "predict"; player: PlayerId; cards: string[] };
  replacements: TargetRef[];
}
export interface Resolution {
  movements?: Record<number, { subject: TargetRef; origin: Location; destination: Location }[]>;
  reflexiveBatches?: Record<string, number>;
  playedSpellSnapshot?: CardInstance;
  /** Banished group retained across its replay-order choice, with pre-banish locations. */
  playBanishment?: { cards: { ref: TargetRef; location?: Location }[]; energyDiscount?: number };
  /** Player-chosen append order for a single multi-card play instruction. */
  playOrder?: string[];
  /** Add abilities used inside suspended cost instructions defer intervening cleanup. */
  deferCleanup?: boolean;
  recycling?: {
    player: PlayerId;
    cards: TargetRef[];
    owners: PlayerId[];
    runeOrders: Partial<Record<PlayerId, string[]>>;
  };
  parent?: Resolution;
  parentPrompt?: Prompt;
  payments?: Record<string, number>;
  inspected?: Record<string, string[]>;
  inspection?: InspectionState;
  selections?: Record<string, TargetRef[]>;
  targetGroupsChecked?: boolean;
  damageSources?: DamageAttributions;
  onKill?: { subjects: TargetRef[]; ability: Ability; source: TargetRef; each?: boolean }[];
  item: ChainItem;
  remaining: Effect[];
  remembered?: Record<
    string,
    {
      owner: PlayerId;
      controller: PlayerId;
      might: number;
      energy: number;
      domains: Domain[];
      kind: CardKind;
      kinds?: readonly CardKind[];
      tags: string[];
      location?: Location;
    }[]
  >;
}
export interface DeathReplacementOption {
  id: string;
  unit: string;
  source: string;
  controller: PlayerId;
  kind:
    | "banish"
    | "recall"
    | "sacrificeSelf"
    | "sacrificeUnitRecall"
    | "buffRecall"
    | "sacrificeEquipment"
    | "smallerHereRecall"
    | "battlefieldRecall";
  /** Named Equipment to kill; the appended ability source remains the unit. */
  sacrifice?: string;
  usageId?: string;
  cost?: Cost;
}
export interface DamagePreventionOption {
  id: string;
  kind: "nextDamage" | "effectDamage" | "double";
  source?: Source;
}
export type Prompt =
  | { type: "playOrder"; player: PlayerId; cards: string[] }
  | {
      type: "damageReplacement";
      player: PlayerId;
      unit: string;
      amount: number;
      options: DamagePreventionOption[];
    }
  | {
      type: "effectPayment";
      movement?: MovementPayment;
      player: PlayerId;
      cost: Cost;
      xpCost?: number;
      effects: readonly Effect[];
      otherwise: readonly Effect[];
    }
  | {
      type: "equipPayment";
      player: PlayerId;
      gear: TargetRef;
      unit: TargetRef;
      options: {
        ability: AbilityId;
        cost: Cost;
        cardCosts?: readonly CardCost[];
        exhaust?: boolean;
        xpCost?: number;
      }[];
    }
  | {
      type: "replacementPayment";
      player: PlayerId;
      unit: string;
      source: string;
      cost: Cost;
      exhaust?: string;
      spendBuff?: string;
    }
  | {
      type: "harmReplacement";
      player: PlayerId;
      unit: string;
      change: HarmChange;
      options: HarmReplacementOption[];
    }
  | { type: "deathReplacement"; player: PlayerId; options: DeathReplacementOption[] }
  | { type: "spellChoices"; player: PlayerId; chainItem: string }
  | { type: "triggerSubject"; player: PlayerId; trigger: string; cards: string[] }
  | { type: "recycleOrder"; player: PlayerId; cards: string[] }
  | { type: "payPower"; player: PlayerId; key: string }
  | { type: "payEnergy"; player: PlayerId; key: string }
  | {
      type: "selectCards";
      player: PlayerId;
      key: string;
      options: string[];
      min: number;
      max: number;
      public: boolean;
    }
  | { type: "inspectReplacement"; player: PlayerId; cards: string[] }
  | DeckInspection
  | { type: "targetSubset"; player: PlayerId; targets: string[][] }
  | { type: "finalizePlay"; player: PlayerId; pending: PendingPlay }
  | {
      type: "choice";
      publicChoice?: boolean;
      player: PlayerId;
      options: { label: string; effects: readonly Effect[] }[];
    }
  | { type: "showdown"; player: PlayerId; locations: Location[] }
  | {
      type: "token";
      createSource?: string;
      creationDuration?: "turn" | "combat";
      amount?: number;
      remember?: string;
      player: PlayerId;
      cardId: string;
      locations: Location[];
      ready?: boolean;
      exhausted?: boolean;
    }
  | { type: "targets"; player: PlayerId; trigger: PendingTrigger; candidates: string[][] }
  | { type: "orderTriggers"; player: PlayerId; ids: string[] }
  | {
      type: "cards";
      player: PlayerId;
      reason:
        | "attachmentCopy"
        | "tokenReplacement"
        | "readyEntry"
        | "deathSacrifice"
        | "hiddenOverflow"
        | "discard"
        | "predict"
        | "spendBuff"
        | "recycle"
        | "readyBySpendingBuff";
      options: string[];
      min: number;
      max: number;
      remember?: string;
      tokenCardId?: string;
      location?: Location;
      afterSpend?: readonly Effect[];
      perBuff?: boolean;
    }
  | { type: "splitDamage"; player: PlayerId; targets: string[]; amount: number; source?: TargetRef }
  | { type: "damage"; player: PlayerId; targets: string[]; amount: number };
export type HarmChange =
  | { type: "might"; amount: number; minimum?: number; duration?: "combat" }
  | { type: "stun" | "return" };
export interface HarmReplacementOption {
  id: string;
  source: string;
  kind: "extraReduction" | "replaceWithMight";
  amount: number;
}
export type ResourcePool = "general" | "spell" | "unit" | "showdown" | "gear" | "permanentPlay";
export interface ResourceSpend {
  pool: ResourcePool;
  resource: "energy" | Power;
  amount: number;
}

export interface GameEvent {
  payment?: ResourceSpend[];
  /** Public draw paired with the anonymous recycle from a deck inspection. */
  inspectionDrawSequence?: number;
  /** A return departed a public zone, even if its destination conceals the card. */
  publicDeparture?: boolean;
  /** Public board-entry values at this event, before later resolution outcomes. */
  arrival?: {
    damage: number;
    buff: number;
    ready: boolean;
    stunned: boolean;
    might?: number;
    empowered: number;
  };
  /** Events in one simultaneous damage application share this public sequence key. */
  damageBatch?: number;
  /** Public pile affected by a shuffle or recycle; never includes its order or card identities. */
  deck?: "deck" | "runeDeck";
  /** Public pending item affected by a confirmed outcome, when applicable. */
  chainItemId?: string;
  ability?: string;
  showOffInstance?: number;
  xpCost?: number;
  paid?: boolean;
  cost?: Cost;
  origin?: Location;
  cardId?: string;
  actor?: PlayerId;
  spell?: boolean;
  source?: string;
  sequence: number;
  type: string;
  player?: PlayerId;
  card?: string;
  amount?: number;
  location?: Location;
}
/** Pre-rendered detail of one logged move for a single audience. */
export interface MoveLogDetail {
  text: string;
  /** Printed definition explicitly revealed and drawn. Never links to a hidden hand slot. */
  revealedCardId?: string;
  /** Card instances named by the text, for UI linking. */
  cardIds?: string[];
  amount?: number;
  location?: Location;
}
/** One entry per accepted player action, written during the move itself — never
 * derived from the internal event stream afterwards. `private` is projected only
 * to the acting player; `public` carries no hidden-zone information and is shown
 * to the opponent and every spectator. */
export interface MoveLogEntry {
  sequence: number;
  turn: number;
  /** The player who made the move. */
  player: PlayerId;
  action: Action["type"];
  /** Full detail for the acting player. */
  private: MoveLogDetail;
  /** Spectator-safe detail. */
  public: MoveLogDetail;
}
export type TournamentRemedy =
  | { type: "beginPreparedGame" }
  | { type: "restoreMissedDraws"; count: number }
  | { type: "restoreMissedRunes"; ready: number; exhausted: number };

export interface GameState {
  standardPolicy?: { banList: RiftboundBanList; sets?: readonly StandardSet[] };
  /** Private player preferences. Missing entries use the interactive runtime defaults. */
  priorityPreferences?: Partial<Record<PlayerId, PriorityPreferences>>;
  expiration?: { feprPerformed: boolean };
  /** Active turn plus the allotted additional turns under the tournament procedure. */
  roundEnd?: {
    totalTurns: number;
    remainingTurns: number;
    reached?: boolean;
    suddenDeathOnTie?: boolean;
  };
  winOnNextPoint?: boolean;
  /** Successful limited trigger finalizations, retained after the source leaves. */
  performedTriggers?: { source: TargetRef; ability: AbilityId; turn: number }[];
  /** Modal choices are retained even if the source leaves before other pending triggers finalize. */
  chosenTriggerModes?: { source: TargetRef; ability: AbilityId; turn: number; modes: number[] }[];
  /** Public banishments shared by abilities of one source incarnation. */
  linkedBanishments?: { source: TargetRef; key: string; cards: TargetRef[] }[];
  /** Private checkpoint and decision journal for an interrupted synchronous action. */
  suspendedAction?: {
    checkpoint: GameState;
    player: PlayerId;
    action: Action | TournamentRemedy;
    decisions: { player: PlayerId; action: Action }[];
  };
  schemaVersion: 1;
  rulesVersion: "2026-10-09";
  rng: number;
  nextId: number;
  cards: Record<string, CardInstance>;
  players: Record<PlayerId, PlayerState>;
  battlefields: Battlefield[];
  firstPlayer: PlayerId;
  turnPlayer: PlayerId;
  /** Scheduled slots replaced by skips; these never increment the actual turn number. */
  skippedTurnCount?: number;
  additionalTurns?: PlayerId[];
  resumeTurn?: PlayerId;
  turn: number;
  phase: "mulligan" | "start" | "main" | "end" | "finished";
  startPhase?: "awaken" | "beginning" | "channel" | "draw";
  awaitingRoundStart?: boolean;
  mulligans: PlayerId[];
  priority: PlayerId;
  chain: ChainItem[];
  passes: number;
  chainOrigin?: "action" | "trigger";
  triggers: PendingTrigger[];
  pendingPlays?: PendingPlay[];
  orderedTriggers: string[];
  tasks: Task[];
  showdown?: Showdown;
  prompt?: Prompt;
  resolution?: Resolution;
  winner?: PlayerId;
  preventEffectDamage?: boolean;
  delayedTriggers?: DelayedTrigger[];
  events: GameEvent[];
  /** Per-move log with actor-private and spectator-safe variants (see {@link MoveLogEntry}). */
  moveLog: MoveLogEntry[];
}
export interface DeckList {
  /** Private outside-game card pool for preview matches only. */
  collection?: readonly string[];
  /** Registered cards outside this game's main deck, including Neeko eligibility. */
  sideboard?: readonly string[];
  additionalLegends?: readonly string[];
  legend: string;
  champion: string;
  main: readonly string[];
  runes: readonly string[];
  battlefields: readonly string[];
}
export interface GameConfig {
  battlefields?: readonly [string, string];
  format?: "standard";
  banList?: RiftboundBanList;
  standardSets?: readonly StandardSet[];
  players: readonly [DeckList, DeckList];
  seed: number;
  firstPlayer?: PlayerId;
}
/** Card-cost indices plus the source exhaustion cost, each included exactly once. */
export type CostPaymentStep = number | "exhaust" | "xp";
/** Explicit restricted-pool allocation; ordinary Energy pays the remainder. */
export interface EnergyPayment {
  spell?: number;
  showdown?: number;
  unit?: number;
}
export interface PriorityPreferences {
  mode: "auto" | "full-control";
  holdNext: boolean;
  skipResourceOnly: boolean;
}
/** Core 761.2. Printed traits supplied by the player or a judge clarifying a description. */
export interface CardIdentification {
  name?: string;
  kind?: CardKind;
  domain?: Domain;
  tag?: string;
  energy?: number;
  power?: number;
  might?: number;
}

export type Action =
  | { type: "manualCorrection"; command: RiftboundCorrection }
  | {
      type: "setPriority";
      mode?: PriorityPreferences["mode"];
      holdNext?: boolean;
      skipResourceOnly?: boolean;
    }
  | { type: "payEffect"; pay: boolean; power?: Power[]; energyPayment?: EnergyPayment }
  | { type: "payEquip"; pay: false }
  | {
      type: "payEquip";
      pay: true;
      energyPayment?: EnergyPayment;
      ability: AbilityId;
      costs?: string[][];
      costOrder?: CostPaymentStep[];
      power?: Power[];
    }
  | { type: "payDeathReplacement"; pay: boolean; power?: Power[]; energyPayment?: EnergyPayment }
  | { type: "chooseHarmReplacement"; replacement: string }
  | { type: "chooseDamageReplacement"; replacement: string }
  | { type: "chooseDeathReplacement"; unit: string; replacement: string }
  | { type: "keepChoices" }
  | { type: "remakeChoices"; targets: string[][]; destinations?: Location[]; modes?: number[] }
  | { type: "payPower"; amount: number; power?: Power[] }
  | { type: "payEnergy"; amount: number; energyPayment?: EnergyPayment }
  | { type: "inspectReplacement"; card: string; decision: "keep" | "banish" | "play" }
  | { type: "chooseTargetSubset"; targets: string[][] }
  | { type: "mulligan"; cards: string[] }
  | {
      type: "hide";
      energyPayment?: EnergyPayment;
      card: string;
      location: Location;
      power?: Power[];
      payment?: "power" | "energy";
    }
  | { type: "rune"; card: string; mode: "energy" | "power" }
  | {
      type: "play";
      holdPriority?: boolean;
      trashOption?: number;
      /** Select optional non-resource costs whose payment is waived by an all-costs play. */
      waivedCosts?: number[];
      /** IDs of optional once-per-turn discounts chosen for this play. */
      playDiscounts?: string[];
      /** Friendly units exhausted for each selected discount source. */
      playDiscountPayments?: Record<string, string[]>;
      /** Pay the selected battlefield's optional Dragon play cost. */
      dragonRoost?: Location | readonly Location[];
      /** Reveal this hand card or pick this friendly board object for Show Off. */
      showOff?: string[][];
      chosenTag?: string;
      energyPayment?: EnergyPayment;
      /** Consume this single-use permission to play a matching card from hand. */
      allowance?: string;
      /** Use the card's currently available printed alternate base cost. */
      alternateCost?: boolean;
      /** Assign this many applicable Energy-or-Power discounts to Power; the rest reduce Energy. */
      discountPower?: number;
      /** Per-component Power allocation for optional-cost discounts; omitting the array defaults to Energy.
       * Supply one entry per chosen component: Accelerate, printed Energy/Power additional cost, then Repeat in execution order. */
      optionalCostPower?: number[];
      repeat?: number[];
      modes?: number[];
      card: string;
      targets?: string[][];
      location?: Location;
      accelerate?: boolean;
      payAdditional?: boolean;
      /** Chosen amount for a printed variable additional universal Power cost. */
      additionalPower?: number;
      costs?: string[][];
      costOrder?: CostPaymentStep[];
      destinations?: Location[];
      power?: Power[];
    }
  | {
      type: "activate";
      holdPriority?: boolean;
      /** Allocate eligible Energy-or-Power activation discounts to Power. */
      discountPower?: number;
      energyPayment?: EnergyPayment;
      repeat?: number[];
      modes?: number[];
      card: string;
      ability: AbilityId;
      targets?: string[][];
      power?: Power[];
      costs?: string[][];
      costOrder?: CostPaymentStep[];
      destinations?: Location[];
    }
  | {
      type: "move";
      cards: string[];
      destination: Location;
      power?: Power[];
      energyPayment?: EnergyPayment;
    }
  | { type: "pass" }
  | { type: "endTurn" }
  | { type: "chooseLocation"; location: Location }
  | { type: "chooseOption"; option: number }
  | {
      type: "chooseTargets";
      energyPayment?: EnergyPayment;
      repeat?: number[];
      modes?: number[];
      targets: string[][];
      payCost?: boolean;
      destinations?: Location[];
      costs?: string[][];
      costOrder?: CostPaymentStep[];
      power?: Power[];
    }
  | { type: "chooseCards"; cards: string[]; order?: string[] }
  | { type: "orderTriggers"; ids: string[] }
  | { type: "assignDamage"; order: string[] }
  | { type: "assignSplitDamage"; allocations: Record<string, number> }
  | { type: "cancelPlay" }
  | { type: "concede" };
export type ActionResult =
  | { ok: true; state: GameState }
  | { ok: false; state: GameState; error: string };
export type Behavior = CardBehavior;

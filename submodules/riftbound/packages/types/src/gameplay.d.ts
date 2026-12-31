/** Executable definitions are authored separately from untrusted catalog/display text. */
export declare const domains: readonly ["fury", "calm", "mind", "body", "chaos", "order"];
export type Domain = (typeof domains)[number];
export type Power = Domain | "universal";
export type CardKind = "unit" | "gear" | "spell" | "rune" | "legend" | "battlefield";
export type MovementRestriction =
  | "battlefield"
  | "baseLink"
  | "friendlyOccupied"
  | "open"
  | "controlledBattlefield"
  | "occupiedEnemyBattlefield";
export type Timing = "normal" | "action" | "reaction";
export declare const keywords: readonly [
  "showOff",
  "empower",
  "assault",
  "shield",
  "tank",
  "backline",
  "ganking",
  "deflect",
  "accelerate",
  "temporary",
  "hidden",
  "vision",
  "weaponmaster",
  "quickDraw",
  "repeat",
  "unique",
  "hunt",
  "level",
  "ambush",
  "flow",
  "deploy",
  "disarm",
];
export type Keyword = (typeof keywords)[number];
export interface FlowCost extends Cost {
  cardCosts?: readonly CardCost[];
}
export interface Cost {
  energy: number;
  power: number;
  domains: readonly Domain[];
}
/** One optional play from hand during this turn, retaining ordinary timing rules. */
export interface PlayAllowance {
  kind: "unit" | "gear" | "spell";
  maxEnergy?: number;
  ignoreCost: "energy" | "base";
}
export interface UnitFilter {
  chosenChampion?: boolean;
  /** Require a legal move to the fixed battlefield of the triggering event. */
  canMoveToEventLocation?: boolean;
  /** Require this printed domain, including on multidomain cards. */
  domain?: Domain;
  /** Match either fixed endpoint of the movement that triggered this ability. */
  movementEndpoint?: boolean;
  empowered?: boolean;
  kind?:
    | "unit"
    | "gear"
    | "rune"
    | "spell"
    | "legend"
    | "battlefield"
    | "permanent"
    | "card"
    | "chain"
    | "player";
  /** Match at least one alternative, in addition to this filter's shared restrictions. */
  oneOf?: readonly UnitFilter[];
  relation?: "friendly" | "enemy" | "self";
  /** For chain items, require at least one chosen object matching this filter. */
  chooses?: UnitFilter;
  /** Exact number of distinct chosen objects matching chooses, including board mistargets. */
  choosesCount?: number;
  zone?:
    | "hand"
    | "board"
    | "trash"
    | "banished"
    | "champion"
    | "hidden"
    | readonly ("hand" | "board" | "trash" | "banished" | "champion" | "hidden")[];
  owner?: "self" | "opponent";
  tag?: string;
  /** Match the current full name, including copy-layer changes. */
  name?: string;
  notTag?: string;
  namedTag?: boolean;
  token?: boolean;
  keyword?: Keyword;
  withoutKeyword?: Keyword;
  battlefield?: boolean;
  /** Battlefield choices require at least one unit of this relation at that location. */
  occupiedBy?: "friendly" | "enemy" | "any";
  /** A particular location, independent of where the source or target subsequently moves. */
  location?:
    | "friendlyBase"
    | "enemyBase"
    | {
        battlefield: number;
      };
  here?: boolean;
  /** Hidden restrictions use the original play location, independently of a live "here". */
  playedHere?: boolean;
  /** Hidden: a different-location target may be elsewhere if its linked battlefield is here. */
  playedHereUnlessTarget?: number;
  elsewhere?: boolean;
  other?: boolean;
  otherThanLinkedSubject?: boolean;
  /** Restrict choices to the exact objects linked by the parent instruction. */
  linkedCards?: boolean;
  /** Only exact banished objects linked to this source incarnation under this key. */
  banishedWith?: string;
  exhausted?: boolean;
  attached?: boolean;
  /** Attached to this exact source incarnation. */
  attachedToSource?: boolean;
  equipped?: boolean;
  damaged?: boolean;
  /** At least one move by this current incarnation during the present turn. */
  movedThisTurn?: boolean;
  /** At the active showdown, including one without combat. */
  inShowdown?: boolean;
  inCombat?: boolean;
  /** Another unit participating in the same active combat must match this filter. */
  inCombatWith?: UnitFilter;
  /** A finalized spell on the chain must currently choose this incarnation. */
  chosenBySpell?: {
    relation: "friendly" | "enemy";
    domain?: Domain;
  };
  attacking?: boolean;
  maxMight?: number;
  minMight?: number;
  /** Compare with this ability source's current Might while its board incarnation remains. */
  lessMightThanSource?: boolean;
  maxEnergy?:
    | number
    | {
        pointsOffset: number;
      }
    | {
        sourceMight: true;
      };
  minEnergy?: number;
  maxPower?: number;
  /** Minimum printed Power cost, independent of payment. */
  minPower?: number;
  base?: boolean;
}
export interface TargetSpec extends UnitFilter {
  ifTargetEquipped?: number;
  /** Require less current Might than the still-legal unit in this target slot. */
  lessMightThanTarget?: number;
  /** Bound at finalization to the printed Energy and Power of one chosen cost-payment card. */
  maxCostOfPayment?: number;
  /** Inactive conditional instructions have an empty target slot. */
  activeIf?: Condition;
  /** This target must remain attached to the unit in the referenced target slot. */
  attachedToTarget?: number;
  /** The chosen chain item must choose the legal object in this target slot. */
  choosesTarget?: number;
  /** This target must remain at the location of the referenced legal target. */
  atTargetLocation?: number;
  /** Require a different location from the referenced unit or battlefield. */
  differentLocationFrom?: number;
  /** Remain at the explicitly chosen battlefield in this target slot. */
  atBattlefieldTarget?: number;
  differentFrom?: number;
  min?: number;
  /** Split damage includes spell bonuses, or the Might of a chosen unit (unitDamage target index). */
  max?:
    | number
    | "any"
    | {
        splitDamage: number;
      }
    | {
        unitDamage: number;
      };
}
export type Recipient =
  | "spell"
  | "self"
  /** The Equipment incarnation that granted this attachment ability. */
  | "grantingEquipment"
  | "subject"
  | "linked"
  | {
      selfIn: "trash";
      owned?: boolean;
    }
  | {
      subjectIn: "trash";
    }
  /** Exact spell incarnation and zone at completion of the triggering play. */
  | {
      playedSpell: true;
    }
  | {
      banishedWith: string;
    }
  | {
      selected: string;
    }
  | {
      target: number;
    }
  /** The still-current cards used for this indexed non-resource payment. */
  | {
      paidCard: number;
    }
  /** Combine legal targets for one instruction, evaluating them before it begins. */
  | {
      targets: readonly number[];
    }
  | {
      all: UnitFilter;
      exceptTarget?: number;
      exceptSelected?: readonly string[];
    }
  | {
      atBattlefield: number;
      relation: "friendly" | "enemy" | "any";
      /** Compare live Might against this chosen unit; a mistarget matches nothing. */
      lessMightThanTarget?: number;
      exceptTarget?: number;
    };
export type EffectPlayer =
  | "turnPlayer"
  | "nextTurnPlayer"
  | "eventPlayer"
  | "self"
  | "opponent"
  | {
      target: number;
    }
  | {
      controllerOf: number;
    }
  | {
      remembered: string;
      who: "owner" | "controller";
    };
export type Amount =
  | {
      shownOff: {
        instance: number;
        stat: "might" | "energy" | "power";
        object?: number;
      };
    }
  | {
      burnedThisTurn: true;
    }
  /** Prior damage events by this physical spell this turn, only for an instructed replay. */
  | {
      priorReplayDamage: true;
    }
  | {
      rememberedCount: string;
    }
  | {
      shownOffPower: true;
    }
  | {
      shownOffMight: true;
    }
  | {
      eventSubjectEnergy: true;
    }
  | {
      sameNameInTrash: true;
    }
  | {
      additionalCost: {
        paid: number;
        unpaid: number;
      };
    }
  | {
      distinctTags: {
        tags: readonly string[];
        among: UnitFilter;
      };
    }
  | {
      excessCombatDamage: true;
    }
  | {
      controlledBattlefields: {
        otherThanHere?: boolean;
      };
    }
  | {
      paid: string;
    }
  | {
      paidMight: string;
    }
  | {
      paidCardEnergy: string;
    }
  /** Count saved action results, even if those objects later leave their zones. */
  | {
      selectedCount: {
        key: string;
        maximum?: number;
      };
    }
  | number
  | {
      might: Recipient;
    }
  | {
      energy: Recipient;
    }
  | {
      markedDamage: Recipient;
    }
  | {
      keyword: Keyword;
      of: Recipient;
    }
  | {
      count: UnitFilter;
      at?: Recipient;
      multiplier?: number;
    }
  | {
      remembered: string;
      stat: "might" | "energy";
    }
  | {
      sum: readonly Amount[];
    }
  | {
      inspectedCount: {
        key: string;
        keyword?: Keyword;
      };
    };
export type Effect =
  | {
      type: "ifShowedOff";
      instance: number;
      effects: readonly Effect[];
      otherwise?: readonly Effect[];
    }
  | {
      type: "burn";
      amount: number;
      player?: EffectPlayer;
      remember?: string;
    }
  | {
      type: "grantAssaultFromShield";
      to: Recipient;
    }
  | {
      type: "animateGear";
      target: number;
    }
  | {
      type: "setBaseMight";
      to: Recipient;
      amount: Amount;
    }
  | {
      type: "empower" | "disempower";
      to: Recipient;
    }
  | {
      type: "skipCombatDamageStep";
    }
  | {
      type: "skipMove";
      to: Recipient;
    }
  | {
      type:
        | "skipNextTurn"
        | "skipNextScoringStep"
        | "skipNextMainPhase"
        | "skipNextEndingPhase"
        | "skipNextEndingStep"
        | "skipNextExpirationStep";
      player?: EffectPlayer;
    }
  | {
      type: "skipConquerPoint";
      player?: EffectPlayer;
    }
  | {
      type: "grantFlow";
      to: Recipient;
      cost: "printed" | FlowCost;
    }
  | {
      type: "copyUnit";
      to: Recipient;
      from: Recipient;
    }
  | {
      type: "payCost";
      player?: EffectPlayer;
      cost: Cost;
      xpCost?: number;
      effects: readonly Effect[];
      otherwise?: readonly Effect[];
    }
  | {
      type: "ifRemembered";
      key: string;
      maxMight?: number;
      minMight?: number;
      /** Ties qualify; absent snapshots do not participate in the comparison. */
      lowestEnergyAmong?: readonly string[];
      controller?: "self" | "opponent";
      kind?: CardKind;
      anyTag?: readonly string[];
      /** Count current units at this remembered card's original location. */
      unitsAtLocation?: {
        relation: "friendly" | "enemy" | "any";
        count: number;
      };
      effects: readonly Effect[];
      otherwise?: readonly Effect[];
    }
  | {
      type: "grantEnemyUntargetable";
      to: Recipient;
    }
  | {
      type: "grantActivated";
      to: Recipient;
      ability: ActivatedAbility;
    }
  | {
      type: "grantTrigger";
      to: Recipient;
      trigger: Trigger;
    }
  | {
      type: "weaponmaster";
      to: Recipient;
    }
  | {
      type: "attach";
      to: Recipient;
      unit: Recipient;
    }
  | {
      type: "detach";
      to: Recipient;
      unit?: Recipient;
    }
  | {
      type: "takeSpellControl";
      to: Recipient;
      remakeChoices?: boolean;
    }
  | {
      type: "revealTopRune";
      key: string;
    }
  | {
      type: "ifDomain";
      key: string;
      domain: Domain;
      effects: readonly Effect[];
    }
  | {
      type: "damageTogether";
      groups: readonly {
        to: Recipient;
        amount: Amount;
      }[];
    }
  | {
      type: "recycleUnselected";
      keys: readonly string[];
      from: readonly ("board" | "hand")[];
    }
  | {
      type: "activateConquerEffects";
      to: Recipient;
    }
  | {
      type: "payPower" | "payEnergy";
      key: string;
    }
  | {
      type: "additionalTurn";
      player?: EffectPlayer;
    }
  | {
      type: "banish";
      to: Recipient;
      link?: string;
    }
  | {
      type: "ifCard";
      to: Recipient;
      condition:
        | "empowered"
        | "alone"
        | "stunned"
        | "equipped"
        | "attacking"
        | "equipment"
        | {
            keyword: Keyword;
          }
        | {
            maxMight: number;
          };
      effects: readonly Effect[];
      otherwise?: readonly Effect[];
    }
  | {
      type: "selectCards";
      key: string;
      /** Only offer units that can move to this finalized destination. */
      moveChoice?: number;
      /** Only offer units able to move to this current recipient’s location. */
      moveToLocationOf?: Recipient;
      player?: EffectPlayer;
      /** The source zone has already been revealed; expose the choice without revealing twice. */
      public?: boolean;
      from:
        | {
            board: UnitFilter;
          }
        | {
            hand: "self" | "opponent";
            /** Include the same player’s normal Chosen Champion play source. */
            includeChampion?: boolean;
            maxMight?: Amount;
            domain?: Domain;
            tag?: string;
            maxEnergy?: number;
            kind?: CardKind;
            exceptKind?: CardKind;
            keyword?: Keyword;
            reveal?: boolean;
          };
      min?: number;
      max: number;
    }
  | {
      type: "discardCards";
      to: Recipient;
    }
  | {
      type: "putOnDeck";
      to: Recipient;
      position: "top" | "bottom";
    }
  | {
      type: "ifCount";
      of: Recipient;
      count: number;
      atLeast?: boolean;
      effects: readonly Effect[];
    }
  | {
      type: "if";
      condition: Condition;
      effects: readonly Effect[];
      otherwise?: readonly Effect[];
    }
  | {
      type: "gainXp";
      amount: Amount;
      player?: EffectPlayer;
    }
  | {
      type: "draw";
      amount: Amount;
      player?: EffectPlayer;
    }
  | {
      type: "trashCards";
      to: Recipient;
    }
  | {
      type: "trashTop";
      amount: number;
      player?: EffectPlayer;
      remember?: string;
    }
  | {
      type: "banishTop";
      amount: number;
      player?: EffectPlayer;
      remember: string;
      playableUntilNextEnding?: boolean;
    }
  | {
      type: "drawCards";
      to: Recipient;
      player?: EffectPlayer;
    }
  | {
      type: "onKill";
      to: Recipient;
      ability: Ability;
      source?: Recipient;
      each?: boolean;
    }
  | {
      type: "reflexive";
      /** Reflexives observing the same event share ordering within this resolution. */
      batch?: string;
      /** Copy a parent snapshot into a separately resolving child ability. */
      inheritMemory?: {
        from: string;
        to: string;
      };
      ability: Ability & Pick<Trigger, "optional" | "cost" | "cardCosts">;
      /** Link a saved selection; its first object is also the child subject. */
      selection?: string;
      /** Preserve a parent target's identity without targeting it again. */
      subject?: number;
      /** Bind the child to the battlefield of the triggering event. */
      atEventLocation?: boolean;
      /** Bind "here" in the child to this parent's chosen movement destination. */
      destination?: number;
    }
  | {
      type: "remember";
      key: string;
      from: Recipient;
    }
  | {
      type: "choose";
      player?: EffectPlayer;
      options: readonly {
        label: string;
        effects: readonly Effect[];
      }[];
    }
  | {
      type: "discardHand";
      player?: EffectPlayer;
    }
  | {
      type: "revealHand";
      player?: EffectPlayer;
    }
  | {
      type: "lookAtHidden";
      player?: EffectPlayer;
    }
  | {
      type: "predict";
      amount?: Amount;
    }
  | {
      type: "inspectDeck";
      remainder: string;
      amount: number | "untilUnit";
      player?: EffectPlayer;
      inspector?: "self";
      /** The ability controller performs the reveal; otherwise the deck owner reveals. */
      revealBy?: "self";
      reveal?: boolean;
      remember?: string;
      orderRemainder?: boolean;
      select?: {
        key?: string;
        kind?: CardKind;
        kinds?: readonly CardKind[];
        optional?: boolean;
        max?: number;
        maxMight?: Amount;
        minEnergy?: number;
        maxEnergy?: number;
        maxPower?: number;
        destination: "hand" | "draw" | "banished" | "recycle";
        /** Reveal only the selected cards, preserving the rest of a private look. */
        reveal?: boolean;
      };
    }
  | {
      type: "takeControl";
      to: Recipient;
      player?: EffectPlayer;
      recall?: boolean;
      remember?: string;
      /** Create a delayed ability that removes only this control effect. */
      releaseAtEnd?: {
        recall?: boolean;
      };
      /** The control effect exists only while this source incarnation remains on the board. */
      untilSourceLeaves?: boolean;
    }
  | {
      type: "releaseControl";
      recall?: boolean;
    }
  | {
      type: "return";
      to: Recipient;
      remember?: string;
    }
  | {
      type: "readyBySpendingBuff";
      to: Recipient;
    }
  | {
      type: "swapMight";
      first: Recipient;
      second: Recipient;
    }
  | {
      type: "preventNextDamage";
      to: Recipient;
      amount?: number;
    }
  | {
      type: "exchangeLocations";
      first: Recipient;
      second: Recipient;
    }
  | {
      type: "moveToBase";
      to: Recipient;
      player?: EffectPlayer;
    }
  | {
      type: "moveToLocation";
      to: Recipient;
      of: Recipient;
      battlefieldOnly?: boolean;
      player?: EffectPlayer;
    }
  | {
      type: "moveToEventDestination";
      to: Recipient;
    }
  | {
      type: "moveToSourceBattlefield";
      to: Recipient;
    }
  | {
      type: "moveToEventLocation";
      to: Recipient;
    }
  | {
      type: "moveToBattlefield";
      to: Recipient;
      battlefieldTarget: number;
      mightBonus?: number;
    }
  | {
      type: "move";
      /** Compare each mover against the current total Might of enemies at its destination. */
      ifMightGreaterThanEnemies?: boolean;
      to: Recipient;
      choice: number;
      restriction?: MovementRestriction;
      player?: EffectPlayer;
    }
  | {
      type: "channel";
      amount: number;
      exhausted?: boolean;
      drawIfShort?: number;
      player?: EffectPlayer;
    }
  | {
      type: "points";
      amount: number;
      player?: EffectPlayer;
    }
  | {
      type: "damageAt";
      amount: number;
      battlefieldTarget: number;
      relation: "enemy" | "any";
    }
  | {
      type: "fight";
      first: number | "self" | "subject";
      second: number;
    }
  | {
      type: "recallOnDeath";
      to: Recipient;
      cost?: Cost;
    }
  | {
      type: "banishOnDeath" | "doubleDamageTaken";
      to: Recipient;
    }
  | {
      type: "damage";
      amount: Amount;
      bonusDamage?: Amount;
      to: Recipient;
      source?: Recipient;
    }
  | {
      type: "splitDamage";
      amount: Amount;
      to: Recipient;
      source?: Recipient;
    }
  | {
      type: "modify";
      amount: Amount;
      to: Recipient;
      minimum?: number;
      duration?: "combat";
    }
  | {
      type: "increaseMightTo";
      amount: Amount;
      to: Recipient;
    }
  /** Snapshot both current values together, granting them until end of turn. */
  | {
      type: "grantMightAndKeywords";
      from: Recipient;
      to: Recipient;
    }
  | {
      type: "keyword";
      keyword: Keyword;
      amount: Amount;
      to: Recipient;
      duration?: "turn" | "combat" | "permanent";
    }
  | {
      type: "kill";
      to: Recipient;
      player?: EffectPlayer;
      rememberSurvivors?: boolean;
      remember?: string;
      ifKilled?: readonly Effect[];
    }
  | {
      type: "counter";
      to: Recipient;
      destination?: "hand";
      requiresOtherOpponentSpell?: boolean;
    }
  | {
      type: "ready" | "exhaust" | "stun" | "heal" | "recall";
      to: Recipient;
    }
  | {
      type: "add";
      player?: EffectPlayer;
      energy?: Amount;
      /** Energy that may be spent only while a showdown is open. */
      showdownEnergy?: Amount;
      /** Only unit plays and activated abilities of units. */
      unitEnergy?: Amount;
      power?: Power;
      amount?: Amount;
      spellsOnly?: boolean;
      gearOnly?: boolean;
      /** Power usable only to play unit or gear cards, never to pay for abilities. */
      unitOrGearPlaysOnly?: boolean;
    }
  | {
      type: "buff";
      to: Recipient;
      /** Instead grant this much Might for the turn if already buffed at resolution. */
      alreadyBuffedMight?: number;
    }
  | {
      type: "discard";
      amount: number;
      player?: EffectPlayer;
      remember?: string;
    }
  | {
      type: "spendBuff";
      /** Restrict spending to these current objects rather than all friendly units. */
      to?: Recipient;
      amount: number | "any";
      optional?: boolean;
      effects: readonly Effect[];
      perBuff?: boolean;
    }
  | {
      type: "token";
      player?: EffectPlayer;
      cardId: string;
      amount: Amount;
      /** Save the incarnations played by this instruction for subsequent effects. */
      remember?: string;
      location: "base" | "here" | "choose" | "event" | "moveOrigin";
      /** Place a group of gear tokens at one chosen location. */
      singleLocation?: boolean;
      /** Resolve "here" from this chosen battlefield instead of the source. */
      battlefieldTarget?: number;
      ready?: boolean;
      exhausted?: boolean;
    }
  | {
      type: "replaySpell";
      to: Recipient;
      cost: Cost;
      optional?: boolean;
    }
  | {
      type: "addChosenLegend";
      cardId?: string;
    }
  | {
      type: "freeHide";
    }
  | {
      type: "enterReady";
      duration?: "turn";
    }
  | {
      type: "buffBonus";
      amount: number;
    }
  | {
      type: "increaseNonTokenUnitCost";
      amount: number;
    }
  | {
      type: "banishHandAndTrash";
    }
  | {
      type: "nameSpell";
    }
  | {
      type: "rememberSpellName";
      name: string;
    }
  | {
      type: "nextUnit";
      energyDiscount: number;
      powerDiscount: number;
      /** Optional battlefield permission, including units played from facedown. */
      anyBattlefield?: boolean;
      accelerate?: boolean;
      trigger?: Trigger;
    }
  | {
      type: "nextCardDiscount";
      energy: number;
      power: number;
    }
  | {
      type: "nextSpell";
      energyDiscount?: number;
      bonusDamage?: number;
      repeat?: boolean;
    }
  | {
      type: "preventEffectDamage";
    }
  | {
      type: "forbidPlay";
      player: EffectPlayer;
      spellsOnly?: boolean;
    }
  | {
      type: "forbidMove";
      to: Recipient;
      player: EffectPlayer;
    }
  | {
      type: "allowPlayFromHand";
      allowance: PlayAllowance;
    }
  | {
      type: "playCard";
      /** Replace the printed base cost; additional costs and modifiers still apply. */
      cost?: Cost;
      /** A reflexive ability created only after this play succeeds; its subject is the played object. */
      afterPlay?: Ability & Pick<Trigger, "optional">;
      recycleAfter?: boolean;
      /** Replace finalized chain departure with banishment (Core 391.3.a). */
      banishAfter?: boolean;
      to: Recipient;
      ignoreCost?: "energy" | "base" | "all";
      energyDiscount?: Amount;
      location?:
        | "base"
        | "original"
        | "originalOrBase"
        | "hereIfUnit"
        | "hereOptionalIfUnit"
        | "controlledBattlefield"
        | "battlefield";
      /** Mandatory play location chosen in this battlefield target slot. */
      battlefieldTarget?: number;
      banishFirst?: boolean;
      controller?: "owner";
    }
  | {
      type: "delay";
      event: "damage" | "death" | "end" | "play" | "winCombat" | "main" | "hold";
      /** Require this player to perform the event; the ability retains its original controller. */
      eventPlayer?: "self" | "opponent";
      ability: Ability & Pick<Trigger, "optional">;
      /** Bind this delayed effect to the battlefield where the event occurred. */
      atEventLocation?: boolean;
      to?: Recipient;
      once?: boolean;
      /** Stop after this many matching events. */
      occurrences?: number;
      filter?: UnitFilter;
    }
  | {
      type: "replaceBattlefield";
      cardId: string;
    }
  | {
      type: "swapBattlefieldBack";
    }
  | {
      type: "restoreBattlefield";
      location: string;
      objectId: string;
    }
  | {
      type: "win";
    }
  | {
      type: "returnChampion";
      to: Recipient;
    }
  | {
      type: "recycleCards";
      to: Recipient;
      player?: EffectPlayer;
    }
  | {
      type: "recycle";
      from: "trash" | "runes";
      amount: number;
    };
export type TriggerEvent =
  | "drawPhase"
  | "burn"
  | "exhaust"
  | "combatStart"
  | "mightIncrease"
  /** A controlled ability newly applies a nonzero negative Might effect. */
  | "mightReduce"
  | "banish"
  | "combatEnd"
  | "empower"
  /** A new showdown opens here; either player can control the observing source. */
  | "showdown"
  | "hide"
  | "draw"
  /** One completed Draw X action, distinct from each individual card drawn. */
  | "drawBatch"
  | "main"
  | "becomeMighty"
  | "target"
  | "playerDefend"
  | "useAbility"
  | "spendBuff"
  | "winCombat"
  | "attachEquipment"
  | "spellTarget"
  | "damage"
  | "play"
  | "return"
  | "ready"
  | "stun"
  | "buff"
  | "recycle"
  | "discard"
  | "move"
  | "death"
  | "leaveBoard"
  | "kill"
  | "attack"
  | "defend"
  | "conquer"
  | "hold"
  | "begin"
  | "end";
export type Condition =
  | {
      showedOff: number;
    }
  | "canSwapBattlefieldBack"
  | "runeDeckEmpty"
  | {
      paidCardEnergy: string;
    }
  | "fewerRunesThanOpponent"
  | "sameNameInTrash"
  | "sourceEmpowered"
  | "sourceUndamagedThisTurn"
  | {
      all: readonly Condition[];
    }
  | {
      not: Condition;
    }
  | {
      handSize: number;
    }
  | "notConqueredThisTurn"
  | "enemyStunnedUnit"
  | "enemyStunnedUnitHere"
  | "attackingWithAnother"
  | {
      controlledTotalMight: {
        minimum: number;
        other?: boolean;
      };
    }
  | {
      cardsDrawnThisTurn: number;
    }
  | "sourceInShowdown"
  | "inShowdown"
  | {
      minimumExcessCombatDamage: number;
    }
  | "friendlyUnitOrGearDiedThisTurn"
  | "unitDiedThisTurn"
  | "friendlyUnitDiedInBeginning"
  | "yourBeginning"
  | {
      minimumSpellEnergySpent: number;
    }
  | {
      minimumXp: number;
    }
  | {
      controlledCount: {
        keyword?: Keyword;
        empowered?: boolean;
        kind?: CardKind;
        kinds?: readonly CardKind[];
        minimum: number;
        maximum?: number;
        atBattlefield?: boolean;
        tag?: string;
        other?: boolean;
        atBase?: boolean;
        here?: boolean;
        minMight?: number;
      };
    }
  | {
      playedTag: string;
    }
  | {
      finalizedKind: CardKind;
    }
  | {
      handSizeAtMost: number;
    }
  | "otherFriendlyMech"
  | "moveOtherBattlefield"
  | "attackExcessFive"
  | "oneOnOne"
  | "enemyAloneHere"
  | "conquerUncontrolled"
  | "chosenEnemyUnit"
  | "chosenEnemyTwice"
  | "inCombat"
  | "alone"
  | "enemyControlsBattlefield"
  | "enemyNearVictory"
  | "yourNearVictory"
  | "controlledBattlefield"
  | {
      controlledBattlefieldUnitCount: number;
    }
  | "lowHand"
  | "legion"
  | "spell5"
  | "fourUnitsHere"
  | "moveBattlefield"
  | "thirdMove"
  | "playedFromHidden"
  | "noOpenBattlefields"
  | "unitOrGearPlayedToBattlefield"
  | "showedOff"
  | "sourceAtBattlefield"
  | "sourceAtControlledBattlefield"
  | "secondCard"
  | "opponentsTurn"
  | "yourTurn"
  | "firstBeginning"
  | "sevenUnitsHere"
  | "secondMove"
  | "firstMove"
  | "readyEnemyHere"
  | "friendlyPoro"
  | "hiddenAtBattlefield"
  | "hiddenHere";
export interface TargetGroup {
  targets: readonly number[];
  sameLocation?: boolean;
  sameController?: boolean;
  maxTotalMight?: number;
}
export interface RepeatCost {
  cost: Cost;
  cardCosts?: readonly CardCost[];
}
export interface Ability {
  /** Choose this many distinct modes per execution, in printed order. */
  modeCount?: number;
  /** Each execution must choose a different mode within this play. */
  distinctModes?: boolean;
  /** Each instance may be paid once; each adds one execution during the same resolution. */
  repeat?: readonly RepeatCost[];
  /** Choose one bulleted mode per execution during finalization. Common effects follow it. */
  modes?: readonly (Ability & {
    label: string;
  })[];
  targetGroups?: readonly TargetGroup[];
  targets?: readonly TargetSpec[];
  effects: readonly Effect[];
}
/** Non-resource payments are choices made while finalizing, not targets. */
export interface CardCost {
  type:
    | "burn"
    | "discard"
    | "recycle"
    | "kill"
    | "return"
    | "banish"
    | "exhaust"
    | "spendBuff"
    | "disempower";
  amount: number | "any";
  optional?: boolean;
  kinds?: readonly CardKind[];
  /** Check current Might when this payment is made. */
  minMight?: number;
  /** Payment must have at least one of these current tags. */
  tags?: readonly string[];
  /** Retain the paid object's battlefield as a play permission after payment. */
  grantsPlayLocation?: boolean;
  self?: boolean;
  other?: boolean;
  /** This payment must use different objects from all chosen targets. */
  excludeTargets?: boolean;
  /** Recycle defaults to trash; banish defaults to board. */
  from?: "board" | "trash";
  /** Ownership restriction for trash payments; defaults to self. */
  trashOwner?: "self" | "opponent" | "any";
  /** Sum current Might immediately before paying this cost, for this ability's effects. */
  rememberMight?: string;
  /** Sum printed Energy immediately before payment, even if payment changes zones. */
  rememberEnergy?: string;
  /** Restrict payment to the source's current location, or its saved location if not live. */
  here?: boolean;
  /** Per-card reductions; "printed" reads that payment card's printed cost before payment. */
  discount?: {
    energy?: number | "printed";
    power?: number | "printed";
    ignoreBase?: boolean;
  };
  /** Extra instructions on resolution if this optional payment was made. */
  effects?: readonly Effect[];
}
export interface Trigger extends Ability {
  /** Count hand cards other than all cards drawn in the completed action. */
  minimumOtherHandCardsAtDraw?: number;
  /** First completed unit or gear play by each player at this battlefield each turn, including tokens. */
  firstUnitOrGearPlayHere?: boolean;
  /** First actual non-token unit death for its controller at this battlefield each turn. */
  firstNonTokenUnitDeathHere?: boolean;
  /** Require this many friendly units to become exhausted in the same batch. */
  minimumExhaustedUnits?: number;
  /** First non-token gear play by this controller this turn, even if earlier triggers were declined. */
  firstNonTokenGearPlay?: boolean;
  /** First completed non-token card play this turn, including plays before this observer entered. */
  firstCardPlay?: boolean;
  /** The battlefield trigger belongs to the event player (for example, the dying unit’s controller). */
  battlefieldController?: "eventPlayer";
  /** First non-token unit played by this player at this battlefield each turn, even if declined. */
  firstNonTokenUnitPlayHere?: boolean;
  /** Energy actually paid by this ability controller for the triggering spell. */
  minimumSpellEnergySpent?: number;
  /** Printed card or activated ability base Energy, without cost modifiers. */
  minimumBaseEnergy?: number;
  /** Each printed mode can be chosen once per turn for this instance of the ability. */
  modesOncePerTurn?: boolean;
  /** Trigger at most once per turn for this ability on this incarnation. */
  oncePerTurn?: boolean;
  /** Require the event actor to be this ability's controller, including self-scoped triggers. */
  byController?: boolean;
  /** Require the triggering event to occur at this source’s location. */
  eventHere?: boolean;
  /** First spell choosing a friendly unit at this battlefield, independently for each player. */
  firstFriendlySpellTargetHere?: boolean;
  /** Compare scope with the player performing the move, rather than the moved unit controller. */
  eventPlayer?: "movementActor";
  /** First actual friendly unit death in the turn; simultaneous deaths supply one chosen instance. */
  firstFriendlyUnitDeath?: boolean;
  /** First actual friendly unit death during its controller's Beginning Phase this turn. */
  firstFriendlyBeginningDeath?: boolean;
  /** Compare the movement origin with this source's location when the event occurs. */
  moveFromHere?: boolean;
  /** Require the actual move's origin, rather than the source's current location, to be a battlefield. */
  moveFromBattlefield?: boolean;
  deathknell?: boolean;
  /** When present, require this exact payment status on the source's own play. */
  requiresAdditionalCost?: boolean;
  activeZone?: "trash";
  cause?: "spell";
  event: TriggerEvent;
  /** Trigger only when Might crosses from below this value to at least it. */
  mightThreshold?: number;
  /** Additional alternatives of the same ability, preserving its identity and limits. */
  additionalEvents?: readonly TriggerEvent[];
  scope?: "self" | "friendly" | "enemy" | "any";
  condition?: Condition;
  optional?: boolean;
  cost?: Cost;
  xpCost?: number;
  cardCosts?: readonly CardCost[];
  exhaust?: boolean;
  oncePerEvent?: boolean;
  subject?: {
    /** The event subject must be at the observing source's location. */
    here?: boolean;
    battlefield?: boolean;
    kinds?: readonly CardKind[];
    kind?: CardKind;
    token?: boolean;
    tag?: string;
    zone?: "board";
    owner?: "self" | "opponent";
    other?: boolean;
    relation?: "friendly" | "enemy";
    buffed?: boolean;
    stunned?: boolean;
    notTag?: string;
    minMight?: number;
    /** Printed Power cost, independent of payment discounts or additional costs. */
    minPower?: number;
    /** Printed Energy cost, independent of the resources paid. */
    minEnergy?: number;
    fromHidden?: boolean;
    keyword?: Keyword;
    outsideHand?: boolean;
    /** Compare this event subject against every other unit immediately after the event. */
    mightGreaterThanOtherUnits?: boolean;
    card?: boolean;
  };
}
export interface ActivatedAbility extends Ability {
  /** Battlefield abilities normally require control; this permission allows either player. */
  battlefieldAccess?: "anyPlayer";
  /** Alternative payments for the same activated ability, replacing its base resource/card costs. */
  alternativeCosts?: readonly {
    cost: Cost;
    cardCosts?: readonly CardCost[];
  }[];
  keyword?: "equip" | "empower";
  oncePerTurn?: boolean;
  cardCosts?: readonly CardCost[];
  timing?: Timing;
  exhaust?: boolean;
  cost?: Cost;
  /** Determine this variable reduction before paying costs; Weaponmaster uses its receiving unit. */
  energyDiscount?:
    | {
        targetMight: number;
      }
    | {
        count: UnitFilter;
      }
    | {
        condition: Condition;
        amount: number;
      };
  xpCost?: number;
  condition?: Condition;
}
export interface ShowOffRequirement {
  /** Card means a non-token main-deck card, rather than any game object. */
  card?: boolean;
  kind?: CardKind;
  tag?: string;
  keyword?: Keyword;
  minEnergy?: number;
  amount?: number;
  differentNames?: boolean;
}
export interface CardBehavior extends Ability {
  /** Independent optional enemy-unit target at every current board location. */
  playDamageEachLocation?: number;
  cannotBeKilled?: boolean;
  /** Private deckbuilding legend choices enabled by a registered copy of this card. */
  additionalLegendChoices?: number;
  /** Add this token battlefield if absent; only the creating unit's entry is redirected. */
  unitEntryBattlefield?: string;
  /** Battlefield: standard moves here do not require Ganking from another battlefield. */
  unitsMoveHereFromAnywhere?: boolean;
  /** Optional entry replacement; choosing it may prevent all movement for this turn. */
  optionalReadyEntry?: {
    cannotMoveThisTurn: boolean;
  };
  /** Additional activated abilities supplied only while this source is Empowered. */
  empoweredActivated?: readonly ActivatedAbility[];
  damageImmunity?: Condition;
  /** Prevent damage from enemy spells and abilities while this condition holds. */
  enemyEffectDamagePrevention?: Condition;
  /** Signed total-cost changes to spells; a floor applies only to the Energy reduction. */
  spellCostModifiers?: readonly {
    relation: "friendly" | "enemy";
    condition?: Condition;
    energy?: number;
    power?: number;
    minimumEnergy?: number;
  }[];
  /** Additional triggered abilities active while the source is Empowered. */
  empoweredTriggers?: readonly Trigger[];
  /** Continuous bonuses while this board incarnation is Empowered. */
  /** Allows repeated Empower activations even at the status cap. */
  maximumEmpowerments?: number;
  mightPerEmpowerment?: number;
  empowermentKeywords?: {
    minimum: number;
    keywords: Partial<Record<Keyword, number>>;
  };
  empoweredBonus?: {
    might?: number;
    keywords?: Partial<Record<Keyword, number>>;
  };
  /** Choice made as the card is played, before entry and play triggers. */
  chooseTag?: {
    options: "any" | readonly string[];
    gain?: boolean;
  };
  /** Prevent ready actions, including Awaken; does not alter entering ready. */
  cannotReady?: boolean;
  /** Counter instructions cannot remove this spell from the chain. */
  cannotBeCountered?: boolean;
  empoweredCounterProtection?: boolean;
  empoweredChosenMightReduction?: number;
  /** Replace chosen stun, negative Might, or return instructions with this Might gain. */
  empoweredChosenHarmMightBonus?: number;
  /** Ignore Deflect only when paying to play this card. */
  ignoreDeflectCost?: boolean;
  /** Each active Rules Text instance grants this Repeat to its controller’s spells. */
  grantSpellRepeat?: {
    condition?: Condition;
    repeat: RepeatCost;
  };
  /** Each active Rules Text instance grants Reaction to its controller’s spells. */
  grantSpellReaction?: {
    condition?: Condition;
  };
  /** Friendly gear possessing this keyword gain Action timing. */
  grantGearAction?: {
    keyword: Keyword;
    condition?: Condition;
  };
  /** Opponents pay this once per movement instruction entering this source’s battlefield. */
  enemyMoveHereCost?: Cost;
  /** Universal Power for each unit after the first in an enemy move to this battlefield. */
  enemyGroupMoveHerePower?: number;
  /** Add exhausted runes to each channel instruction without changing its referenced result. */
  additionalExhaustedChannel?: number;
  /** Extra cards its controller may hide at this source’s controlled battlefield. */
  additionalHiddenHere?: number;
  /** Optional replacement of each friendly unit token play at the same location. */
  unitTokenReplacement?: {
    cardId: string;
    condition?: Condition;
  };
  /** Optional extra copy of a token-unit play, independently limited for this Rules Text instance. */
  unitTokenCopy?: {
    condition?: Condition;
    oncePerTurn: true;
  };
  /** Units played to battlefields their controller already controls enter ready. */
  friendlyUnitsEnterReadyAtControlledBattlefields?: boolean;
  /** Entry replacement for every other unit, regardless of controller. */
  otherUnitsEnterReady?: boolean;
  /** Units cannot become ready during the Awaken Phase while this text is active. */
  preventUnitAwaken?: boolean;
  /** Optional total-cost reduction, usable once per turn per Rules Text instance. */
  optionalPlayDiscount?: {
    kind: CardKind;
    energy: number;
    power: number;
    condition?: Condition;
    oncePerTurn?: boolean;
    exhaust?: boolean;
    exhaustUnits?: number;
  };
  /** Extra instructions when played from hand, preserved through spell control changes. */
  handPlayEffects?: readonly Effect[];
  protectWeakerFriendlyHere?: boolean;
  cannotMoveToBase?: boolean;
  cannotBeMovedByEnemies?: boolean;
  /** Discounts to Energy and printed-domain Power when the condition holds. */
  conditionalCostDiscounts?: readonly {
    condition: Condition;
    energy: number;
    power: number;
  }[];
  conditionalEnergyDiscounts?: readonly {
    condition: Condition;
    amount: number;
  }[];
  /** Continuous bonuses to friendly units; restrictions use the source's current location. */
  /** Friendly Deathknell abilities at this location trigger once more. */
  extraDeathknellHere?: boolean;
  friendlyGearAbilityBonusDamage?: number;
  /** Keywords granted to friendly gear, including Equipment and unit/gear permanents. */
  friendlyGearKeywords?: Partial<Record<Keyword, number>>;
  unitAura?: {
    /** Require the receiving unit to have (or lack) Empowered status. */
    empowered?: boolean;
    conditionalMight?: readonly {
      condition: Condition;
      amount: number;
    }[];
    token?: boolean;
    here?: boolean;
    battlefield?: boolean;
    other?: boolean;
    might?: number;
    keywords?: Partial<Record<Keyword, number>>;
  };
  /** Continuous Might per token unit currently controlled anywhere on the board. */
  mightPerFriendlyTokenUnit?: number;
  /** Continuous bonus per board unit matching the filter, relative to this source. */
  mightPerUnit?: {
    filter: UnitFilter;
    amount: number;
  };
  /** Continuous bonus per other friendly unit here with this unit’s current name. */
  mightPerOtherSameNameHere?: number;
  /** Printed deck-construction exception to the normal three-copy limit. */
  unlimitedDeckCopies?: boolean;
  extraScoringTriggers?: "conquer" | "hold";
  /** Replace either player’s hold/conquer point during their first N own turns with a draw. */
  earlyTurnScoreDraw?: number;
  /** Battlefield: extra universal Power for Reaction cards during showdowns here. */
  showdownReactionPowerIncrease?: number;
  /** While controlled, reduce the first friendly gear activation each turn. */
  firstGearActivationEnergyDiscount?: number;
  empowerHereChoiceDiscount?: number;
  dragonPlayPowerCost?: number;
  skipDrawPhase?: boolean;
  /** Continuous replacement of the controller’s specified start-of-turn phases. */
  skipStartPhases?: readonly ("awaken" | "beginning" | "channel" | "draw")[];
  allowTrashPlay?: boolean;
  banishInsteadOfTrashExceptDeck?: boolean;
  forbidNamedEnemySpellAtBattlefield?: boolean;
  /** Battlefield: universal Power discount once per spell choosing friendly units here. */
  friendlyUnitTargetSpellPowerDiscount?: number;
  suppressTemporaryHere?: boolean;
  conditionalMight?: readonly {
    condition: Condition;
    amount: number;
  }[];
  conditionalKeywords?: readonly {
    condition: Condition;
    keywords: Partial<Record<Keyword, number>>;
  }[];
  /** Optional replacement of base costs before additional costs and discounts. */
  alternateCost?: {
    condition: Condition;
    cost: Cost;
  };
  /** Permission and replacement base cost for directly playing this card from its owner's trash. */
  flow?: readonly FlowCost[];
  trashPlay?: {
    condition?: Condition;
    cost: Cost;
    banishAfter?: boolean;
  };
  /** Apply once to the total cost if any chosen card has one of these current tags. */
  chosenTagEnergyDiscount?: {
    tags: readonly string[];
    amount: number;
  };
  /** Each active Level clause contributes its own bonus; evaluated for the current controller. */
  xpBonuses?: readonly {
    minimum: number;
    might?: number;
    keywords?: Partial<Record<Keyword, number>>;
    friendlyUnitMight?: number;
    friendlyUnitsEnterReady?: boolean;
    enemyUntargetable?: boolean;
  }[];
  /** Replacing Level discount tiers: use only the highest qualifying threshold. */
  xpDiscounts?: readonly {
    minimum: number;
    energy: number;
    power?: number;
  }[];
  /** Attachment replacement: append the host's printed Rules Text after the attach event. */
  copyUnitTextOnAttach?: boolean;
  copyHostFromFriendlyUnitOnAttach?: boolean;
  /** Mandatory replacement: add Energy to the owner as this card is revealed from their Main Deck. */
  revealedFromDeckEnergy?: number;
  /** Authored Effect Text appended to the top-most unit only while attached. */
  attachment?: {
    cannotBeMovedByEnemies?: boolean;
    tags?: readonly string[];
    deathReplacement?: {
      type: "sacrificeEquipment";
    };
    keywords?: Partial<Record<Keyword, number>>;
    attachedThisTurnMight?: number;
    /** Effect Text bonuses use the holder's controller and do not alter base Might Bonus. */
    conditionalMight?: readonly {
      condition: Condition;
      amount: number;
    }[];
    /** Passive bonuses owned by the top-most unit, independent of gear control. */
    bonusDamage?: number;
    friendlyHereKeywords?: Partial<Record<Keyword, number>>;
    /** Hold and conquer conditions both apply to each scoring ability of the holder. */
    shareScoringEffects?: boolean;
    triggers?: readonly Trigger[];
  };
  /** Extra Energy when a friendly card with this full name Adds near the Victory Score. */
  namedAddEnergy?: {
    name: string;
    energy: number;
    withinVictory: number;
  };
  /** Keyword grants to friendly units with this exact full name. */
  namedKeywords?: {
    name: string;
    keywords: Partial<Record<Keyword, number>>;
  };
  taggedMight?: {
    tag: string;
    amount: number;
  };
  taggedKeywords?: {
    tag: string;
    keywords: Partial<Record<Keyword, number>>;
  };
  /** Add these keywords to the Effect Text of Equipment this source controls. */
  equipmentKeywords?: Partial<Record<Keyword, number>>;
  /** Units here may replace death with healing, exhaustion, and recall during combat. */
  battlefieldDeathRecall?: {
    cost: Cost;
  };
  deathReplacement?:
    | {
        type: "sacrificeSelf";
      }
    | {
        type: "buffRecall";
        cost: Cost;
      }
    | {
        type: "smallerHereRecall";
      }
    | {
        type: "sacrificeUnitRecall";
        oncePerTurn: true;
      };
  /** Optional resource cost; Power uses this card's printed domains. */
  additionalCost?: {
    energy?: number;
    power?: number;
    condition?: Condition;
    entersReady?: boolean;
  };
  /** Optional non-resource play cost, chosen with payAdditional. */
  additionalXpCost?: {
    amount: number;
    energyDiscount?: number;
  };
  /** Choose a mandatory additional universal Power amount; this target group has exactly that size. */
  variablePowerCost?: {
    target: number;
  };
  /** Replacement play instructions/targets when the printed optional cost was chosen. */
  additionalCostAbility?: Ability;
  cardCosts?: readonly CardCost[];
  timing?: Timing;
  keywords?: Partial<Record<Keyword, number>>;
  entersReady?: boolean;
  showOff?: readonly ShowOffRequirement[];
  entersReadyIf?: Condition;
  entersExhausted?: boolean;
  playLocation?: "open" | "enemyOccupied" | "attacking" | "enemyAlone";
  /** Extend both Ambush location permission and its Reaction timing to enemy-occupied fields. */
  ambushEnemyOccupied?: boolean;
  /** Enemy units here with less current Might cannot deal combat damage. */
  suppressWeakerEnemyCombatDamage?: boolean;
  /** This unit contributes combat damage only while this condition holds. */
  combatDamageCondition?: Condition;
  playRestriction?: "conqueredThisTurn" | "firstThreeOwnTurns";
  triggers?: readonly Trigger[];
  activated?: readonly ActivatedAbility[];
  /** A controlled battlefield grants these abilities to each friendly legend. */
  legendAbilities?: readonly ActivatedAbility[];
  /** Abilities continuously granted by this permanent to friendly legends. */
  friendlyLegendAbilities?: readonly ActivatedAbility[];
  /** A battlefield grants these abilities to every unit at its location. */
  unitAbilities?: readonly ActivatedAbility[];
  /** Battlefield bonus for all units here possessing the specified keyword. */
  unitKeywordMight?: {
    keyword: Keyword;
    amount: number;
  };
  /** Symmetric battlefield bonus to champion units at this location. */
  championUnitMight?: number;
  /** Symmetric battlefield bonus; multiple matching tags still grant the bonus only once. */
  unitTagMight?: {
    tags: readonly string[];
    amount: number;
  };
  /** First unit/gear play at this battlefield on each player's own turn. */
  firstUnitOrGearPlayEnergyDiscount?: number;
  passive?:
    | "ignoreDeflectHere"
    | "ignoreTankHere"
    | "channelPhaseOne"
    | "temporaryHereShield"
    | "defenderAlonePenalty"
    | "temporaryHereCountMight"
    | "optionalCostDiscount"
    | "chosenSpellDiscount"
    | "lethalEnemyDamage"
    | "combatSpellCosts"
    | "spentTwoPower"
    | "gainedXpMightGanking"
    | "noCombatDamage"
    | "gearAssault"
    | "enemyHereAssault"
    | "firstGearDiscount"
    | "forbidEnemyPointsAtBattlefield"
    | "thirdTurnScoring"
    | "otherFriendlyHereMight"
    | "enemyUntargetableOutsideCombat"
    | "enemyUntargetable"
    | "forbidUnitPlaysHere"
    | "forbidMoveToBase"
    | "repeatDiscount"
    | "equipmentQuickDraw"
    | "doubleEquipmentMightBonus"
    | "friendlyGearMight"
    | "friendlyExhaustAbilities"
    | "recallAllOnAttackTie"
    | "energyHide"
    | "extraHidden"
    | "extraDeathknell"
    | "mightyKeywords"
    | "stunnedEnemiesHereMinusEight"
    | "inspectBanishPlay"
    | "predictBeforeReveal"
    | "pointsMight"
    | "buffMight"
    | "eightRunesMight"
    | "aloneCombatMight"
    | "friendlyHereMight"
    | "friendlyEnterReady"
    | "friendlyTokensEnterReady"
    | "nonHandAccelerate"
    | "friendlyDeflect"
    | "warCamp"
    | "hillock"
    | "lair"
    | "defendAloneMight"
    | "bonusDamage"
    | "friendlyHereAssault"
    | "friendlyHereShield"
    | "buffGanking"
    | "friendlyVision"
    | "buffDeflect"
    | "buffedHereMight"
    | "buffedHereCountMight"
    | "openUnits"
    | "enemyAloneUnits"
    | "forbidHiddenHere"
    | "warden"
    | "movedTwiceImmune"
    | "flowSpellDiscount"
    | "spellDiscount"
    | "dragonDiscount"
    | "voidGate"
    | "victoryPlusOne"
    | "trashMight"
    | "discardAssaultGanking";
  unlimitedBuffs?: boolean;
  discount?:
    | {
        sameNameInTrash: number;
      }
    | {
        conqueredBattlefieldsThisTurn: number;
      }
    | {
        exhaustedUnits: number;
      }
    | "controlledGear"
    | "holdPoints"
    | "playedCardsMinimumOne"
    | "mightyUnitsTwo"
    | "outsideHand2"
    | "friendlyMech"
    | "legion2"
    | "trash"
    | "highestMight"
    | "enemyNearVictory"
    | "enemyDied";
}
export interface GameplayCard {
  /** All printed card types when more than one; kind remains the primary type. */
  kinds?: readonly CardKind[];
  id: string;
  name: string;
  kind: CardKind;
  domains: readonly Domain[];
  tags: readonly string[];
  champion: boolean;
  signature: boolean;
  token: boolean;
  cost: Cost;
  might?: number;
  mightBonus?: number;
  rulesText: string;
  /** Printed equipment text appended to the top-most card while attached. */
  effectText?: string;
  sourceUrl: string;
  /** Undefined means unsupported, never vanilla. */
  behavior?: CardBehavior;
}
/** All effective types of one object, including Unit Gear cards. */
export declare function cardKinds(card: Pick<GameplayCard, "kind" | "kinds">): readonly CardKind[];
export declare function hasCardKind(
  card: Pick<GameplayCard, "kind" | "kinds">,
  kind: CardKind,
): boolean;
export declare function hasAnyCardKind(
  card: Pick<GameplayCard, "kind" | "kinds">,
  kinds: readonly CardKind[],
): boolean;

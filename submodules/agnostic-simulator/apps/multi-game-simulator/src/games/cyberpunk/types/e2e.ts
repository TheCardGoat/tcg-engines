/**
 * Shared types between the React simulator app and the Playwright e2e harness.
 *
 * IMPORTANT: This file must be importable by BOTH the React app's `src/**` code
 * AND the e2e tsconfig (which is scoped to `e2e/**` and only includes `node`
 * library types). To keep that contract, this file:
 *
 *   - Has zero runtime exports — every export is a `type` declaration.
 *   - Imports only type-only declarations from `@tcg/cyberpunk-engine`.
 *   - MUST NOT import from React, dnd-kit, react-router-dom, or any runtime
 *     module that has side effects or pulls DOM/React types into the e2e
 *     typecheck.
 *
 * If you find yourself wanting to add a runtime helper here, put it elsewhere
 * (e.g. `src/engine/`) and keep this file types-only.
 */

import type { PlayerId } from "@tcg/cyberpunk-engine";
import type { CardType } from "@tcg/cyberpunk-types";

/**
 * Identifier for one of the demo scenarios bootstrapped by
 * `src/games/cyberpunk/engine/fixtures/scenarios/`. The runtime registry of
 * scenarios lives there; this file owns only the type so the e2e harness can
 * reference it without dragging scenario fixture modules (and their
 * `@tcg/cyberpunk-cards` runtime deps) into the e2e typecheck.
 *
 * Keep this union in sync with the SCENARIO entries in `fixtures/scenarios/`. The
 * compiler enforces it: `SCENARIO_SEEDS: Record<ScenarioId, string>` over there
 * fails if the union and the entries drift apart.
 */
export type ScenarioGroup =
  | "core"
  | "program-spend"
  | "program-bounce"
  | "program-gig"
  | "program-power"
  | "program-gig-manipulation"
  | "program-choose-effect"
  | "program-free-play"
  | "program-cost-modifier"
  | "program-legend-call"
  | "gear-attack-trigger"
  | "gear-blocker"
  | "gear-stat-boost"
  | "gear-rush"
  | "gear-fight-reward"
  | "gear-gig-steal"
  | "gear-spent-trigger"
  | "legend-go-solo"
  | "legend-passive"
  | "legend-attack-trigger"
  | "legend-call-trigger"
  | "legend-defeated"
  | "legend-qa"
  | "unit-blocker"
  | "unit-gig-stolen"
  | "unit-power-scaling"
  | "unit-street-cred"
  | "unit-play-trigger"
  | "unit-attack-trigger"
  | "unit-turn-trigger"
  | "unit-defeated"
  | "unit-gig-condition"
  | "unit-vanilla"
  | "unit-activated"
  | "unit-rush"
  | "unit-fight-trigger"
  | "unit-gig-prevention"
  | "release-qa";

export type ScenarioId =
  | "topDeckOrderQa"
  | "fightResultBeforeDefeats"
  | "pendingFightEffectOrder"
  | "pendingEffectsRiverRelicAdamSmasher"
  | "deckSearchThreeMouthsPrompt"
  | "deckSearchHanakoPrompt"
  | "deckSearchSketchyRipperPrompt"
  | "deckSearchViktorPrompt"
  | "deckSearchRiverWardPrompt"
  | "deckSearchTetratronicPrompt"
  | "revealDestinationFoolOnTheHillPrompt"
  | "gameStart"
  | "firstPlayerChoice"
  | "boardTappedResourcesQa"
  | "paymentAllResourcesQa"
  | "paymentFullEddiesQa"
  | "paymentQuickAbilityQa"
  | "paymentOnlyEddiesQa"
  | "paymentPhysicalEddiesQa"
  | "paymentLegendSpendAbilityQa"
  | "retailCardCatalog"
  | "retailProgramTargetBench"
  | "retailCombatGigBench"
  | "retailGearLegendBench"
  | "mobileLedgerZeroLegends"
  | "mobileLedgerOneLegend"
  | "mobileLedgerTwoLegends"
  | "mobileLedgerThreeLegends"
  | "overtimeCenterRow"
  | "overtimeCountdown"
  | "gigWinThreatHud"
  | "mobileLedgerFriendlyOneRivalThree"
  | "mobileLedgerFriendlyZeroRivalTwo"
  | "retailPr2295Cards"
  | "retailNewCardAbilities"
  | "legendHanakoSwapGigs"
  | "unitAnimalsWrecker"
  | "progAppetiteForDestruction"
  | "unitHackedCorpo"
  | "unitJapantownJonin"
  | "unitJohnnySilverhandCorpoFight"
  | "progLesElemens"
  | "unitMaxtacHeavy"
  | "unitMaxtacSquadron"
  | "progMemoryRelapse"
  | "gearNetwatchNetdriver"
  | "gearRiotShield"
  | "unitRitaWheelerFirstSpend"
  | "unitRocknRockerboy"
  | "unitTygersWhisper"
  | "progUnlikelyBond"
  | "unitValentinoStreetRacer"
  | "unitWestbrookNetrunner"
  | "pepeReadyLegendsPrompt"
  | "openingMain"
  | "trashProgramPreview"
  | "emptyFieldPlayTargets"
  | "openingMainNoSellable"
  | "combatPriorityHold"
  | "attackStep"
  | "stealGigTest"
  | "reactStep"
  | "chooseCardTarget"
  | "chooseDiscardFromHand"
  | "handFanOverflow"
  | "opponentTurn"
  | "endGame"
  | "progCorporateSurveillance"
  | "progCorporateSurveillanceNoTargets"
  | "progFloorIt"
  | "progFloorItNoTargets"
  | "progIndustrialAssembly"
  | "progIndustrialAssemblyHighCred"
  | "progRebootOptics"
  | "progRebootOpticsEmptyField"
  | "progAfterpartyAtLizzies"
  | "progFoolOnTheHill"
  | "progCyberpsychosis"
  | "progChromeReverie"
  | "gearDyingNightHighCred"
  | "gearDyingNightLowCred"
  | "gearKiroshiOptics"
  | "gearKiroshiOpticsNoFaceDown"
  | "gearMandibularUpgrade"
  | "gearMantisBlades"
  | "gearSandevistan"
  | "gearSatoriSwordOfSaburo"
  | "gearGorillaArms"
  | "gearGorillaArmsRetail"
  | "gearZetatechFaceplate"
  | "gearZetatechFaceplateRetail"
  | "gearAttachToGoSoloLegend"
  | "legendVCorporateExile"
  | "legendGoroTakemuraHandsUnclean"
  | "legendVStreetkid"
  | "legendVStreetkidEquippedPower"
  | "legendRoycePsychoOnTheEdge"
  | "legendCallEquippedSelfPay"
  | "regressionRedirectDefeatChoice"
  | "regressionCardEffectRedirectDefeatChoice"
  | "regressionCardEffectSacrificialGearChoice"
  | "regressionDetonateDetachesGear"
  | "regressionCarnageTargetsFieldedLegend"
  | "legendAltCunninghamSoulkillerArchitect"
  | "legendSaburoArasakaStubbornPatriach"
  | "legendYorinobuArasakaEmbracingDestruction"
  | "legendJackieWellesPourOneOutForMe"
  | "legendViktorVektorSitDownAndRelax"
  | "legendViktorOpponentPrivateSearch"
  | "legendEvelynParkerBeautifulEnigma"
  | "legendRiverWardDetectiveOnTheHunt"
  | "legendDexterDeshawnOffTheGrid"
  | "legendDumDumMaelstromTriggerman"
  | "legendPanamPalmerNomadCavalry"
  | "legendGoroTakemuraVengefulBodyguard"
  | "legendLucynaKushinada"
  | "legendVStreetkidRetail"
  | "legendAltCunninghamSoulkillerArchitectRetail"
  | "legendAltCunninghamUnaffordableTrashPlay"
  | "legendRoycePsychoOnTheEdgeRetail"
  | "legendDumDumMaelstromTriggermanRetail"
  | "legendDumDumDuplicateGearRetail"
  | "legendDumDumLegendGearRetail"
  | "legendEvelynParkerBeautifulEnigmaRetail"
  | "legendGoroTakemuraVengefulBodyguardRetail"
  | "legendPanamPalmerNomadCavalryRetail"
  | "legendRiverWardDetectiveOnTheHuntRetail"
  | "progBootlegBlackSapphireShowRetail"
  | "progCarnageAtTheColosseumRetail"
  | "progChromeReverieRetail"
  | "progCyberpsychosisRetail"
  | "progPeaceOfferingRetail"
  | "progPeaceOfferingInvalidCopyStillDraws"
  | "progLiveWithTheAftermathRetail"
  | "progLiveWithTheAftermathActiveOnlyRetail"
  | "progLiveWithTheAftermathRivalOnlyRetail"
  | "progLiveWithTheAftermathNoUnitsRetail"
  | "unitSecondhandBombus"
  | "unitCorpoSecurity"
  | "unitDelamainCab"
  | "unitEmergencyAtlus"
  | "unitSwordwiseHuscle"
  | "unitTBugAmateurPhilosopher"
  | "unitRuthlessLowlife"
  | "unitWelcomeToNightCityRetailMoxIncitersMustAttack"
  | "unitEvelynParkerSchemingSiren"
  | "unitJackieWellesRideOrDieChoom"
  | "unitGoroTakemuraLosingHisWay"
  | "unitMt0d12Flathead"
  | "unitArmoredMinotaur"
  | "unitHanakoArasakaInAGildedCage"
  | "unitGildedMaton"
  | "unitMamanBrigitte"
  | "unitPlacideVoodooSentinel"
  | "unitAdamSmasherMetalOverMeat"
  | "unitElSombreronLaVenganzaLenta"
  | "unitCaliberTotentanzSTopDog"
  | "unitMeredithStoutStoneColdCorpo"
  | "unitKerryEurodyneTheLastRockerboy"
  | "unitRidingNomad"
  | "unitRoyceDonTCallMeSimonHighCred"
  | "unitRoyceDonTCallMeSimonLowCred"
  | "unitSandayuOdaHanakoSGuardian"
  | "unitAdamSmasherMetalOverMeatRetail"
  | "unitCaliberTotentanzSTopDogRetail"
  | "unitElSombreronLaVenganzaLentaRetail"
  | "unitGildedMatonRetail"
  | "unitHanakoArasakaInAGildedCageRetail"
  | "unitKerryEurodyneTheLastRockerboyRetail"
  | "unitMamanBrigitteRetail"
  | "unitMeredithStoutStoneColdCorpoRetail"
  | "unitModdedKusanagiRetail"
  | "unitPlacideVoodooSentinelRetail"
  | "unitRidingNomadRetail"
  | "unitRoyceDonTCallMeSimonHighCredRetail"
  | "unitRoyceDonTCallMeSimonLowCredRetail"
  | "unitSandayuOdaHanakoSGuardianRetail"
  | "unitWraithMaraudersRetail"
  | "unitOctantRetail"
  | "legendVCorporateExileRetail"
  | "legendGoroTakemuraHandsUncleanRetail"
  | "legendJackieWellesPourOneOutForMeRetail"
  | "legendSaburoArasakaStubbornPatriachRetail"
  | "legendYorinobuArasakaEmbracingDestructionRetail"
  | "legendViktorVektorSitDownAndRelaxRetail"
  | "legendRebeccaHavingAMomentPrm01"
  | "legendDavidBuiltDifferentPrm01"
  | "legendLucynaFreshBeginningsOneMin"
  | "legendLucynaFreshBeginningsTwoMin"
  | "legendTheHeistVCorporateExile"
  | "legendTheHeistJackieWellesPourOneOutForMe"
  | "legendEmbracingGoroTakemuraHandsUnclean"
  | "legendEmbracingSaburoArasakaStubbornPatriarch"
  | "legendEmbracingYorinobuArasakaEmbracingDestruction"
  | "unitTheHeistDexterDeshawnOneLastChance"
  | "unitTheHeistMt0d12Flathead"
  | "unitEmbracingGoroTakemuraLosingHisWay"
  | "unitEmbracingMinotaur"
  | "progPeaceOffering"
  | "progCarnageAtTheColosseum"
  | "progCarnageAtTheColosseumCostReduction"
  | "legendAdamSmasherEnderOfLegendsRetail"
  | "legendKerryEurodyneAxeAttitudeAudienceRetail"
  | "legendSashaYakovlevaWonTLetYouDownRetail"
  | "legendQaPromosAndV"
  | "legendQaArasakaPressure"
  | "legendQaBlueSetup"
  | "legendQaReactionTools"
  | "legendQaGearTempo"
  | "legendQaLateGameThreats"
  | "legendQaVStreetkidAndPrintParity"
  | "legendQaEmbracingPowerPrints"
  | "unit6thStreetRecruitsRetail"
  | "unitAugmentedNegotiatorsRetail"
  | "unitJackedInVoodooBoyRetail"
  | "unitLaLloronaGhostOfThePastRetail"
  | "unitLizzyWizzyDelicateWeaponRetail"
  | "unitMistyOlszewskiMenderOfBrokenSpiritsRetail"
  | "unitRogueReadyEddiesAfterSteal"
  | "unitNadiaFightingThroughGriefRetail"
  | "unitOffdutyMalfiniRetail"
  | "unitSaulBrightStormriderRetail"
  | "unitScrewLovelornFoolRetail"
  | "unitSketchyRipperRetail"
  | "unitYorinobuArasakaSteelDragonRetail"
  | "gearOverwatchPanamsGiftRetail"
  | "progAllIsLostRetail"
  | "progOverTheEdgeRetail"
  | "progTakeControlRetail"
  | "unitFieldOperatorRetail"
  | "unitMoxIncitersRetail"
  | "unitPsychoSquadRetail"
  | "unitViktorVektorYouMightFeelALittlePinchRetail"
  | "progBonnieAndClyde"
  | "progBonnieAndClydeSingleTarget"
  | "progTheHeist"
  | "progTheHeistFreePlay"
  | "progTrustNoOne"
  | "progNocturneOp55N1"
  | "progSynapseBurnout"
  | "progTowerfall"
  | "progWeGottaLiveTogether"
  | "progSafetyOverride"
  | "progWildInTheStreets"
  | "legendJudyAlvarezBraindanceMaestro"
  | "unitAltCunninghamMotherOfDaemons"
  | "unitMaelstromZealots"
  | "cyberpunkAllFourCards"
  | "retailReleaseAug2026AllCards"
  | "retailReleaseAug2026PlayBench"
  | "retailScrapedReleaseAug2026Qa"
  | "retailScrapedReleaseAug2026VStealQa"
  | "retailWtnc22FixerCallQa"
  | "retailWtnc22CombatStealQa"
  | "retailWtnc22CostGearQa"
  | "retailWtnc22TurnTriggerQa"
  | "retailReleaseSep2026ScrapedCardsQa";

/**
 * Discriminated union of UI-driven engine actions. Each maps 1:1 onto a method
 * on `CyberpunkTestEngine`. Adding a new action means: (a) add a variant here,
 * (b) handle it in the dispatch switch in `EngineProvider`. This keeps the UI
 * → engine surface narrow and easy to audit.
 *
 * Mirrored to e2e so specs can write strongly-typed `expectLastDispatch` calls
 * (e.g. `{ type: "mulligan", as: P1 }`) instead of stringly-typed `Record`s.
 */
export type EngineAction =
  | { type: "setCombatPriority"; mode: "automatic" | "hold"; as?: PlayerId }
  | {
      type: "playCard";
      cardId: string;
      attachToId?: string;
      paymentSourceIds?: string[];
      as?: PlayerId;
    }
  | { type: "sellCard"; cardId: string; as?: PlayerId }
  | { type: "callLegend"; cardId: string; paymentSourceIds?: string[]; as?: PlayerId }
  | { type: "goSolo"; cardId: string; paymentSourceIds?: string[]; as?: PlayerId }
  | {
      type: "attackUnit";
      attackerId: string;
      defenderId: string;
      as?: PlayerId;
    }
  | { type: "attackRival"; attackerId: string; as?: PlayerId }
  | { type: "useBlocker"; blockerId: string; as?: PlayerId; success?: boolean }
  | {
      type: "activateAbility";
      cardId: string;
      abilityIndex: number;
      paymentSourceIds?: string[];
      as?: PlayerId;
    }
  | { type: "resolveAttack"; pass?: boolean; as?: PlayerId }
  | { type: "resolveStealGigs"; dieIds: string[]; as?: PlayerId }
  | { type: "resolveTrigger"; triggerId?: string; pass?: boolean; as?: PlayerId }
  | {
      type: "resolveAdjustGig";
      choice: { kind: "adjust"; dieId: string; value: number } | { kind: "noAdjustment" };
      as?: PlayerId;
    }
  | { type: "resolveEffectTarget"; targetIds?: string[]; pass?: boolean; as?: PlayerId }
  | { type: "resolveDiscardFromHand"; cardIds?: string[]; pass?: boolean; as?: PlayerId }
  | {
      type: "resolvePreventGigSteal";
      /** One prevented Gig per discarded card, paired by index. */
      dieIds: string[];
      cardIds: string[];
      pass?: boolean;
      as?: PlayerId;
    }
  | { type: "resolveScry"; destinations: Array<{ zone: string; cardIds: string[] }>; as?: PlayerId }
  | { type: "resolveRevealDestination"; destination: "hand" | "trash"; as?: PlayerId }
  | { type: "resolveCardTypeChoice"; cardType: CardType; as?: PlayerId }
  | { type: "passPhase"; as?: PlayerId }
  | { type: "mulligan"; as?: PlayerId }
  | { type: "keepHand"; as?: PlayerId }
  | { type: "gainGig"; dieId: string; as?: PlayerId }
  | {
      type: "resolveCardToPlay";
      cardId?: string;
      attachToId?: string;
      paymentSourceIds?: string[];
      pass?: boolean;
      as?: PlayerId;
    }
  | { type: "resolveChooseEffect"; optionId: string; as?: PlayerId }
  | { type: "resolveCardToMove"; cardId?: string; pass?: boolean; as?: PlayerId }
  | { type: "resolveRedirectDefeat"; pass?: boolean; paymentSourceIds?: string[]; as?: PlayerId }
  | { type: "resolveSacrificialGear"; cardId: string; as?: PlayerId }
  | { type: "resolveFirstPlayer"; goFirst: boolean; as?: PlayerId }
  | { type: "cancelPendingResolution"; as?: PlayerId }
  | { type: "concede"; as?: PlayerId }
  | { type: "undo" }
  | { type: "undoToTurnStart" }
  | { type: "manualSetGigValue"; dieId: string; value: number; as?: PlayerId }
  | {
      type: "manualMoveGig";
      dieId: string;
      toPlayerId: PlayerId;
      location: "gigArea" | "fixerArea";
      as?: PlayerId;
    }
  | {
      type: "manualMoveCard";
      cardId: string;
      toZone: "hand" | "field" | "eddieArea" | "trash" | "legendArea" | "deck";
      deckPosition?: "top" | "bottom";
      trashPosition?: "top" | "bottom";
      as?: PlayerId;
    }
  | { type: "manualAttachGear"; gearId: string; hostId: string; as?: PlayerId }
  | { type: "manualDetachGear"; gearId: string; as?: PlayerId }
  | { type: "manualExertCard"; cardId: string; as?: PlayerId }
  | { type: "manualReadyCard"; cardId: string; as?: PlayerId }
  | {
      type: "manualDrawCard";
      from: "top" | "bottom";
      playerId?: PlayerId;
      as?: PlayerId;
    }
  | {
      type: "manualClearPendingResolution";
      scope: "current" | "all";
      as?: PlayerId;
    }
  | { type: "manualResetCombat"; as?: PlayerId }
  | { type: "manualForcePassTurn"; as?: PlayerId }
  | { type: "manualSetEddies"; playerId?: PlayerId; amount: number; as?: PlayerId }
  | { type: "manualResetOncePerTurn"; playerId?: PlayerId; as?: PlayerId }
  | { type: "manualSetCardFace"; cardId: string; faceDown: boolean; as?: PlayerId }
  | { type: "manualReadyAll"; playerId?: PlayerId; as?: PlayerId }
  | { type: "manualRecomputeActiveEffects"; as?: PlayerId }
  | { type: "manualDropEffectBagEntry"; entryId: string; as?: PlayerId }
  | { type: "rewindToTurnStart"; as?: PlayerId };

/**
 * Helper for matchers that want to assert a partial shape of an
 * {@link EngineAction}. `Partial<EngineAction>` would erase the `type`
 * discriminant (making it optional and breaking narrowing); this type keeps
 * `type` required while letting every other field be omitted, and — because
 * it distributes over the union — preserves the per-variant payload shape so
 * `{ type: "mulligan", as: P1 }` still typechecks against the `mulligan`
 * variant only.
 */
export type EngineActionMatcher = {
  [K in EngineAction["type"]]: { type: K } & Partial<Extract<EngineAction, { type: K }>>;
}[EngineAction["type"]];

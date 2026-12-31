type Fixture = { href: string; label: string };
const tests = "/riftbound/simulator/tests";

// A link opens the component in context. Labels include the gesture for controls revealed during play.
const groups: { fixture: Fixture; components: string[] }[] = [
  {
    fixture: {
      href: tests + "/previews?fixture=match-pages&page=home",
      label: "Private tabletop home",
    },
    components: ["RiftboundHomePage"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=match-pages&page=preparation",
      label: "Confirm the registered deck",
    },
    components: ["RiftboundPreparationPage"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=match-pages&page=landing",
      label: "Match landing · choose first player",
    },
    components: ["RiftboundLiveMatchLandingPage"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=match-pages&page=live",
      label: "Spectate a manual table",
    },
    components: ["RiftboundLiveMatchPage"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=match-pages&page=automated",
      label: "Spectate an automated showdown",
    },
    components: ["RiftboundHostedAutomatedMatchPage"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=match-pages&page=replay",
      label: "Play a recorded finish",
    },
    components: ["RiftboundReplayPage"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=scenes&scene=timer-response",
      label: "Extend a response timer",
    },
    components: ["RiftboundPassTimerButton"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=scenes&scene=timer-showdown",
      label: "Watch a showdown auto-pass",
    },
    components: ["RiftboundPassTimerFill"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=scenes&scene=setup-battlefields",
      label: "Choose practice battlefields",
    },
    components: ["RiftboundBattlefieldSetup"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=scenes&scene=setup-mulligan",
      label: "Review an opening hand",
    },
    components: ["RiftboundMulliganScene"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=scenes&scene=combat-order",
      label: "Review combat damage order",
    },
    components: ["RiftboundDamageOrderScene"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=scenes&scene=action-hidden",
      label: "Play or hide",
    },
    components: ["HiddenActionChoices"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=scenes&scene=action-move",
      label: "Choose a move destination",
    },
    components: ["RiftboundMovePopover"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=scenes&scene=action-target",
      label: "Target a spell on the chain",
    },
    components: ["RiftboundTargetChoices"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=scenes&scene=action-review",
      label: "Review a unit move",
    },
    components: ["HumanActionControls", "RiftboundActionSummary", "RiftboundDecisionCard"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=scenes&scene=action-priority",
      label: "Respond or pass in a showdown",
    },
    components: ["RiftboundPriorityScene"],
  },
  {
    fixture: { href: tests + "/previews?fixture=playmat", label: "Playmat and card zones" },
    components: [
      "RiftboundArena",
      "RiftboundCardPopover",
      "RiftboundCardPreviewContext",
      "RiftboundCardZone",
      "RiftboundFixturesPage",
      "RiftboundHand",
      "RiftboundResourceWidget",
      "RiftboundRuneArea",
      "RiftboundTabletop",
    ],
  },
  {
    fixture: {
      href: tests + "?fixture=scenes&scene=equipped-board",
      label: "Unit and battlefield layout",
    },
    components: [
      "BattlefieldEnvironment",
      "BattlefieldFrame",
      "BattlefieldSummary",
      "BattlefieldText",
      "RiftboundCardTarget",
      "RiftboundRulesText",
      "RiftboundUnitGlyph",
    ],
  },
  {
    fixture: { href: tests + "/previews?fixture=identity", label: "Legend and champion" },
    components: [
      "IdentityFixturePage",
      "RiftboundCardFace",
      "RiftboundIdentityHalo",
      "RiftboundIdentityPortrait",
      "RiftboundScore",
    ],
  },
  {
    fixture: { href: tests + "/previews?fixture=might", label: "Might counters" },
    components: ["MightFixturePage", "RiftboundZoneTotals"],
  },
  {
    fixture: { href: tests + "/previews?fixture=might", label: "Might counters · click a counter" },
    components: ["ZoneMightPreviewRows"],
  },
  {
    fixture: {
      href: "/riftbound/simulator/practice?mode=manual&opening=1",
      label: "Practice opening · open the setup guide",
    },
    components: ["RiftboundOpeningGuide"],
  },
  {
    fixture: {
      href: tests + "/prompts?fixture=prompts&flow=sideboard",
      label: "Sideboard · open deck statistics",
    },
    components: ["RiftboundDeckStats"],
  },
  {
    fixture: {
      href: tests + "/prompts?fixture=prompts&flow=receive-last_move",
      label: "Receive an undo request",
    },
    components: ["RiftboundConsentControls", "RiftboundRecoveryPrompt"],
  },
  {
    fixture: {
      href: tests + "/prompts?fixture=prompts&flow=correction",
      label: "Board correction · accept to open the editor",
    },
    components: ["RiftboundCorrectionPanel"],
  },
  {
    fixture: {
      href: tests + "/prompts?fixture=prompts&flow=standard-opening",
      label: "Opening hand",
    },
    components: [
      "RiftboundOpeningHandOverlay",
      "RiftboundOpeningHandPicker",
      "RiftboundPrimaryButton",
      "RiftboundStandardOpening",
    ],
  },
  {
    fixture: {
      href: tests + "/prompts?fixture=prompts&flow=standard-wait",
      label: "Opponent choosing an opening hand",
    },
    components: ["RiftboundOpponentStatus"],
  },
  {
    fixture: {
      href: tests + "/manual-actions?case=move_card",
      label: "Manual board · open the match menu",
    },
    components: ["AssistedHelpers"],
  },
  {
    fixture: {
      href: tests + "/manual-actions?case=move_card",
      label: "Manual board · inspect your unit",
    },
    components: [
      "CardMarkerIcon",
      "CardTabletopControls",
      "RiftboundCardInspection",
      "RiftboundManualDecisionPanel",
    ],
  },
  {
    fixture: {
      href: tests + "/manual-actions?case=move_card",
      label: "Manual board · open settings",
    },
    components: ["RiftboundSettings"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=projected-opening",
      label: "Projected opening · open priority settings",
    },
    components: ["RiftboundPrioritySettings"],
  },
  {
    fixture: {
      href: tests + "/manual-actions?case=move_card",
      label: "Right-click an empty part of the board",
    },
    components: ["RiftboundBoardContextMenu"],
  },
  {
    fixture: { href: tests + "/manual-actions?case=move_card", label: "Right-click a battlefield" },
    components: ["RiftboundFieldMenu"],
  },
  {
    fixture: {
      href: tests + "/manual-actions?case=move_card",
      label: "Drag Adaptatron to Battlefield I",
    },
    components: ["RiftboundDragPreview"],
  },
  {
    fixture: {
      href: tests + "/manual-actions?case=adjust_card_counter",
      label: "Hold C to choose a counter",
    },
    components: ["RiftboundGestureWheel"],
  },
  {
    fixture: {
      href: tests + "/manual-actions?case=peek_deck_top",
      label: "Main deck · look at the top card",
    },
    components: ["RiftboundDeckPeek"],
  },
  {
    fixture: {
      href: tests + "/manual-actions?case=choose_neeko_legend",
      label: "Legend actions · record a declared legend",
    },
    components: ["LegendChoiceEditor"],
  },
  {
    fixture: { href: tests + "/previews?fixture=baron", label: "Baron Pit · play Baron Nashor" },
    components: ["BaronRift"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=hosted-presentation",
      label: "Hosted presentation · damage then remove",
    },
    components: ["AutomatedActionFeedback"],
  },
  {
    fixture: {
      href: tests + "/manual-actions?case=move_card",
      label: "Manual board · open a card’s action menu",
    },
    components: ["RiftboundCardMenu"],
  },
  {
    fixture: {
      href: tests + "/prompts?fixture=prompts&flow=correction",
      label: "Board correction · accept and open the token control",
    },
    components: ["RiftboundTokenControl"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=card-states",
      label: "Card states · 3D units, damage and modified Might",
    },
    components: ["ArenaCard", "SceneCardMarkers", "SceneMightBadge"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=card-states",
      label: "Card states · inspect or hover a marked card",
    },
    components: ["CardMarkerBadge", "CardMarkerDescription"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=hosted-presentation",
      label: "Hosted presentation · hit, move, hit, return, hit",
    },
    components: ["BotImpact"],
  },
  {
    fixture: {
      href: "/riftbound/simulator/practice?mode=bot&preview=loading",
      label: "Practice loading preview (development)",
    },
    components: ["RiftboundPracticeLoading"],
  },
  {
    fixture: {
      href: "/riftbound/simulator/practice?mode=bot",
      label: "Practice setup · legends and battlefields",
    },
    components: [
      "RiftboundAutomatedPracticePage",
      "RiftboundPracticePreparation",
      "RiftboundPreparationCards",
      "RiftboundPreparationShell",
    ],
  },
  {
    fixture: {
      href: "/riftbound/simulator/practice?mode=bots",
      label: "Bot table · open the match menu",
    },
    components: [
      "ActivePracticeDecks",
      "BotReviewPanel",
      "PracticeDeckSelectors",
      "RiftboundBotMatchPage",
    ],
  },
  {
    fixture: {
      href: "/riftbound/simulator/practice?mode=bots",
      label: "Bot table · choose a deck to import",
    },
    components: ["PracticeDeckImport"],
  },
  {
    fixture: { href: tests + "/previews?fixture=move-plan", label: "Move plan · stage two movers" },
    components: ["RiftboundUnitCount"],
  },
  {
    fixture: { href: tests + "/prompts", label: "Match prompt catalog" },
    components: ["PromptCatalogFixturePage", "RiftboundSimulatorProviders"],
  },
  {
    fixture: {
      href: tests + "/prompts?fixture=prompts&flow=starter",
      label: "First player and game start",
    },
    components: ["RiftboundSeriesPreparation"],
  },
  {
    fixture: {
      href: tests + "/prompts?fixture=prompts&flow=battlefield",
      label: "Battlefield selection",
    },
    components: ["RiftboundOpeningBattlefields"],
  },
  {
    fixture: {
      href: tests + "/prompts?fixture=prompts&flow=sideboard",
      label: "Sideboard and chosen champion",
    },
    components: ["RiftboundSideboard"],
  },
  {
    fixture: {
      href: tests + "/prompts?fixture=prompts&flow=concede",
      label: "Concede or keep playing",
    },
    components: [
      "ManualTabletopOverlays",
      "RiftboundAnnotations",
      "RiftboundMatchActions",
      "RiftboundMightBadge",
    ],
  },
  {
    fixture: { href: tests + "/manual-actions?case=move_card", label: "Manual board actions" },
    components: ["ManualTabletopTools", "RiftboundManualFixturesPage", "RiftboundPracticePage"],
  },
  {
    fixture: { href: tests + "/previews?fixture=tokens", label: "Token artwork" },
    components: ["CardStatusIcon", "RiftboundMoveLog", "TokenArtworkFixturePage"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=hosted-presentation",
      label: "Hosted board presentation",
    },
    components: ["HostedPresentationFixturePage", "ProjectedSpellFocus", "RiftboundDecisionLayout"],
  },
  {
    fixture: {
      href: tests + "/previews?fixture=projected-opening",
      label: "Server-projected opening hand",
    },
    components: ["HostedDecisionControls", "RiftboundHostedAutomatedFixturePage"],
  },
  {
    fixture: { href: tests + "?fixture=showdown", label: "Showdown" },
    components: [
      "AutomatedSpellFocus",
      "RiftboundDecisionLayer",
      "RiftboundPriorityControls",
      "RiftboundShowdownHud",
      "RiftboundTimingIndicator",
      "ShowdownFixturePage",
    ],
  },
  {
    fixture: { href: tests + "?fixture=scenes&scene=damage", label: "Damage assignment" },
    components: [
      "DecisionScenesFixturePage",
      "RiftboundDamagePreview",
      "RiftboundDecisionTray",
      "RiftboundWaitingPass",
    ],
  },
  {
    fixture: { href: "/riftbound/simulator/practice?mode=bot", label: "Practice setup" },
    components: ["RiftboundPracticeModePage"],
  },
  {
    fixture: { href: tests + "/manual-actions?case=post-game", label: "Game and series results" },
    components: ["RiftboundPostGameSummary", "RiftboundPostGameSummaryFixture"],
  },
  {
    fixture: { href: tests + "/previews?fixture=scenes&scene=payment", label: "Payment" },
    components: ["RiftboundActionOptions", "RiftboundFunding", "RiftboundPromptChoice"],
  },
  {
    fixture: { href: tests + "?fixture=baron", label: "Baron Nashor" },
    components: ["BaronFixturePage"],
  },
  {
    fixture: { href: tests + "?fixture=move-plan", label: "Move plan" },
    components: ["MovePlanFixturePage"],
  },
  {
    fixture: {
      href: tests + "?fixture=scenes&scene=equipped-base-overflow",
      label: "Equipped base overflow",
    },
    components: ["CardMarkers"],
  },
  {
    fixture: { href: tests + "?fixture=scenes&scene=hirana-buff", label: "Hirana buff" },
    components: ["RiftboundBoardDecisionAnchors"],
  },
  {
    fixture: { href: tests + "?fixture=scenes&scene=inspect", label: "Inspect" },
    components: ["RiftboundPromptEditor"],
  },
  {
    fixture: {
      href: "/simulator-ui-fixtures/game-interactions/riftbound",
      label: "Interaction inventory",
    },
    components: ["RiftboundInteractionInventory"],
  },
];

const byComponent = new Map(
  groups.flatMap(({ fixture, components }) => components.map((name) => [name, fixture] as const)),
);

export function riftboundFixtureFor(game: string, name: string) {
  return game === "riftbound" ? byComponent.get(name) : undefined;
}

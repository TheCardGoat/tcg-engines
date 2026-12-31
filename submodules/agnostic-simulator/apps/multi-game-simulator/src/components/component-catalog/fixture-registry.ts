export const nativeFixtureComponents: Readonly<Record<string, readonly string[]>> = {
  cyberpunk: [
    "Card",
    "CardImage",
    "DieDisplay",
    "SeatStatus",
    "CardHit",
    "PlayerNameplate",
    "DeckZone",
    "TrashZone",
    "ClockDisplay",
    "CenterRow",
    "PassTurnControl",
    "EddiesZone",
  ],
  gundam: ["CardFace", "DeckStack", "ShieldPips"],
  "flesh-and-blood": ["FabBoardCardFace", "FabMatchClock"],
  "grand-archive": ["GrandArchiveRoleCard"],
  naruto: [
    "CharacterCard",
    "LeaderZone",
    "SupportSlot",
    "ChakraPips",
    "SummonSlot",
    "SeamPrompt",
    "NarutoCardImage",
  ],
  "alpha-clash": ["AlphaClashArena3D"],
};
// Keep registration separate from the preview modules. Inventory navigation
// should not load every renderer just to show its link.
export const sharedFixtures = {
  "Hands and layouts": [
    "CardFan",
    "HandZone",
    "CompactHandZone",
    "CardGrid",
    "CardRow",
    "CardStack",
    "CardSlot",
    "FixedSlotCardZone",
    "SingleCardZone",
    "DeckStackZone",
    "DiscardPileZone",
    "ResourceCardZone",
    "DeckRevealShelf",
    "MaskedCardFrame",
    "TabletopAttachmentStack",
    "SimulatorEntityVisual",
    "EmptyZone",
    "FaceDownCards",
  ],
  "Inspection and choices": [
    "CardInspector",
    "CardDetailSheet",
    "CardActionPicker",
    "CardInteractionFrame",
    "ChoiceChips",
    "ChoiceModal",
    "ChoiceResolutionOverlay",
    "PromptBanner",
    "TargetFilterModal",
    "CardPresentationPlane",
    "PendingResolutionCards",
  ],
  Targeting: [
    "CombatIntentOverlay",
    "TargetingOverlay",
    "TargetingArrow",
    "TargetingSpotlight",
    "TargetingPreviewBadge",
    "TargetingProvider",
  ],
  "Drag and drop": [
    "PointerDragDropSurface",
    "PointerDraggable",
    "PointerDroppable",
    "DropTargetFrame",
  ],
  "Tabletop controls": [
    "ChessClock",
    "ClockReadout",
    "PriorityRing",
    "SeatSummary",
    "TabletopActionButton",
    "TabletopCounterBadge",
    "TabletopCoin",
    "TabletopDie",
    "TabletopDieButton",
    "TokenRow",
  ],
  "Mobile board": [
    "MobileBattlefieldLane",
    "MobileHandDock",
    "MobileMirrorLedger",
    "MobilePlayerRail",
    "MobilePortraitBoard",
    "MobileZoneInventoryPopover",
  ],
  "Match panels": [
    "AiControlPanel",
    "ChatPanel",
    "ConnectionPanel",
    "DropClaimControl",
    "EventLogPanel",
    "MatchHistoryPanel",
    "PostGameModal",
    "TabletopStatementsPanel",
  ],
  Accessibility: ["AccessibilityAnnouncer", "KeyboardNavigator"],
} as const;
export type SharedFamily = keyof typeof sharedFixtures;
export function isSharedFamily(name: string): name is SharedFamily {
  return Object.hasOwn(sharedFixtures, name);
}
export const libraryFamilies = Object.keys(sharedFixtures).filter(isSharedFamily);

export function registeredFamily(game: string, name: string, id?: string): string | undefined {
  if (game === "one-piece") {
    if (name === "PlayerMat" || name === "OnePieceTabletopBoard") return "Zones";
    if (name === "OnePieceCardFace") return "Cards";
  }
  if (game === "shared") {
    if (
      [
        "CounterBadge",
        "CounterToken",
        "CardCounterRow",
        "TabletopCounterBadge",
        "TabletopCanvas",
      ].includes(name)
    )
      return "Counters";
    // Both packages export PromptBanner. The shared input fixture renders the DOM version.
    if (id?.startsWith("shared:presentation:")) return undefined;
    return libraryFamilies.find((family) =>
      sharedFixtures[family].some((component) => component === name),
    );
  }
  return nativeFixtureComponents[game]?.includes(name) ? "All components" : undefined;
}

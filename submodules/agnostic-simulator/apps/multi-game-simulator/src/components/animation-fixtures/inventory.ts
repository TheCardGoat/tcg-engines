import type { PlayableGameSlug, SimulatorAudioCueId } from "@tcg/protocol";

export type AnimationFixtureGameId = Exclude<PlayableGameSlug, "platform"> | "hubworld-aidalon";
type FixtureStatus = "ready" | "partial" | "missing" | "disabled";

export interface AnimationFixtureGame {
  readonly id: AnimationFixtureGameId;
  readonly label: string;
  readonly summary: string;
  readonly note: string;
}

export interface GameFixtureCase {
  readonly status: FixtureStatus;
  readonly fixture: string;
  readonly cards: string;
  readonly action: string;
  readonly route: string | null;
  readonly pathKind?: "local" | "server" | "both";
  readonly caveat?: string;
}

export interface AnimationSequenceFixture {
  readonly id: string;
  readonly label: string;
  readonly stepTypes: readonly AnimationFixtureInventoryItem["stepType"][];
  readonly games: Partial<Readonly<Record<AnimationFixtureGameId, GameFixtureCase>>>;
}

export interface AudioCueFixture {
  readonly cue: SimulatorAudioCueId;
  readonly role: string;
  readonly games: Partial<Readonly<Record<AnimationFixtureGameId, GameFixtureCase>>>;
}

export interface FabMotionSurfaceFixture extends GameFixtureCase {
  readonly id: string;
  readonly surface: string;
  readonly role: string;
}

/** One primitive, enumerated by the board movement a player should observe. */
export const FAB_TRANSFER_FIXTURES: readonly FabMotionSurfaceFixture[] = [
  {
    id: "draw",
    surface: "Deck → hand",
    role: "Individual draws, including opponent card backs",
    status: "ready",
    fixture: "Snatch hit draw",
    cards: "Snatch",
    action:
      "Play Snatch without defending. Verify each drawn card travels from deck to its hand slot and stays hidden to the opponent.",
    route: "/flesh-and-blood/simulator/tests/dual-target-open",
    pathKind: "local",
  },
  {
    id: "pitch",
    surface: "Hand → pitch",
    role: "Payment uses the same transfer",
    status: "ready",
    fixture: "Attack-action payment",
    cards: "Splatter Skull · blue pitch card",
    action:
      "Play Splatter Skull and select a pitch card. Verify the selected card lands in pitch once.",
    route: "/flesh-and-blood/simulator/tests/attack-action-lethal",
    pathKind: "local",
  },
  {
    id: "play",
    surface: "Hand / arsenal → stack or chain",
    role: "The rendered destination wins",
    status: "ready",
    fixture: "Snatch play",
    cards: "Snatch",
    action:
      "Play Snatch. Verify it moves directly to the displayed combat-chain slot without visiting an invisible intermediate stack.",
    route: "/flesh-and-blood/simulator/tests/dual-target-open",
    pathKind: "local",
  },
  {
    id: "arsenal",
    surface: "Hand → arsenal",
    role: "Owner sees the card and the opponent sees its back",
    status: "ready",
    fixture: "End phase",
    cards: "Disable · Cracked Bauble",
    action:
      "Pass both seats, then choose a card for arsenal. Verify one transfer and the correct face for each viewer.",
    route: "/flesh-and-blood/simulator/tests/endgame",
    pathKind: "local",
  },
  {
    id: "return",
    surface: "Pitch → deck",
    role: "Works even when returning and drawing cancel the deck-count change",
    status: "ready",
    fixture: "Pitch return and draw",
    cards: "Four cards in pitch",
    action:
      "Confirm the four-card pitch order. Watch the cards return before the replacement draws.",
    route: "/flesh-and-blood/simulator/tests/pitch-stack-four-cards",
    pathKind: "local",
  },
  {
    id: "cleanup",
    surface: "Combat chain → graveyard",
    role: "One card, one landing",
    status: "ready",
    fixture: "Snatch chain cleanup",
    cards: "Snatch",
    action:
      "Resolve Snatch and close the combat chain. Verify the card travels to graveyard, no duplicate remains, and controls unlock.",
    route: "/flesh-and-blood/simulator/tests/dual-target-open",
    pathKind: "local",
  },
  {
    id: "discard",
    surface: "Hand → graveyard",
    role: "No separate effect-owned movement",
    status: "ready",
    fixture: "Discard as an activation cost",
    cards: "Cosmic Duality",
    action: "Activate Cosmic Duality from hand and verify its discard uses the standard transfer.",
    route: "/flesh-and-blood/simulator/tests/hand-play-or-activate",
    pathKind: "local",
  },
  {
    id: "banish",
    surface: "Deck → banished",
    role: "Viewer-safe reveal during transfer",
    status: "ready",
    fixture: "Boost",
    cards: "Zero to Sixty · Hadron Collider",
    action:
      "Play Zero to Sixty and accept Boost. Verify the banished card travels from deck using the same card-transfer primitive.",
    route: "/flesh-and-blood/simulator/tests/boost-fusion-lab",
    pathKind: "local",
  },
  {
    id: "soul",
    surface: "Hand → soul",
    role: "Land on the hero's soul anchor",
    status: "ready",
    fixture: "Boltyn Charge",
    cards: "Engulfing Light · Bolt of Courage",
    action:
      "Play Engulfing Light and charge Bolt of Courage. Verify the charged card travels from hand to the soul anchor and the soul count increases once.",
    route: "/flesh-and-blood/simulator/tests/boltyn-sabers-combo",
    pathKind: "local",
  },
];

export interface AnimationFixtureInventoryItem {
  readonly stepType:
    | "entityTransfer"
    | "emphasize"
    | "entityStateChange"
    | "effect"
    | "combat"
    | "valueDelta"
    | "phaseChange"
    | "randomization"
    | "comparison"
    | "gameResult"
    | "hold";
  readonly frameworkRole: string;
  readonly games: Readonly<Record<AnimationFixtureGameId, GameFixtureCase>>;
}

export const ANIMATION_FIXTURE_GAMES: readonly AnimationFixtureGame[] = [
  {
    id: "cyberpunk",
    label: "Cyberpunk 2077",
    summary: "Compiled card and combat steps",
    note: "The practice and server adapters translate the same action script. The board owns the end screen. A zero-length sound cue does not pause play.",
  },
  {
    id: "flesh-and-blood",
    label: "Flesh and Blood",
    summary: "Transfers and announcements",
    note: "The adapter compares visible card locations and adds turn or combat-step announcements. The board handles priority, life totals and combat controls separately.",
  },
  {
    id: "gundam",
    label: "Gundam Card Game",
    summary: "Compiled commands and combat",
    note: "Local matches exercise the packet adapter. The board shows attack intent. The animation plan shows resolved damage, command effects and cleanup.",
  },
  {
    id: "one-piece",
    label: "One Piece Card Game",
    summary: "Practice with demo decks",
    note: "Complete Jo Ken Po and setup to play. Each seat receives a demo deck, so hands vary. The visual board snapshots cannot play a command.",
  },
  {
    id: "riftbound",
    label: "Riftbound",
    summary: "Manual and automated boards",
    note: "The manual tabletop draws its own flights, pile shuffles and counters. The automated fixtures use projected events. Expand the sidebar to see the playmat controls.",
  },
  {
    id: "alpha-clash",
    label: "Alpha Clash",
    summary: "3D arena and staged effects",
    note: "The arena animates player actions directly. The opening runs a seeded match. Card motions and targeted play have separate presentation previews.",
  },
  {
    id: "grand-archive",
    label: "Grand Archive",
    summary: "3D board and payment scenes",
    note: "Native fixtures use confirmed moves and damage events. The opening and card galleries use staged examples with fixed cards.",
  },
  {
    id: "hubworld-aidalon",
    label: "Hubworld Aidalon",
    summary: "Local practice actions",
    note: "Start a practice match to see the action paths. The view masks private cards. Undo and seat changes do not replay old sounds.",
  },
  {
    id: "lorcana",
    label: "Disney Lorcana",
    summary: "Board actions and regression cases",
    note: "The React board rotates cards and plays cues from public events. The separate regression board has its own motion controls and starts with motion off unless a speed was saved.",
  },
  {
    id: "naruto",
    label: "Naruto",
    summary: "Card and combat feedback",
    note: "The board uses CSS motion and public action sounds. Use practice for a complete turn. The development snapshots only show one board state.",
  },
];

const testRoute = (game: AnimationFixtureGameId, id: string) => `/${game}/simulator/tests/${id}`;
const cyber = (id: string) => testRoute("cyberpunk", id) + "?ai=off&auto-advance-attack=off";
const fab = (id: string) => testRoute("flesh-and-blood", id);
const gundam = (id: string) => `/gundam/simulator/vs-ai?fixture=${id}`;
const alpha = (id: string) => testRoute("alpha-clash", id);
const archive = (id: string) => testRoute("grand-archive", id);
const rift = (fixture: string) => `/riftbound/simulator/tests?fixture=${fixture}`;
const manual = (id: string) => `/riftbound/simulator/tests/manual-actions?case=${id}`;
const lorcana = (id: string) => `/lorcana/simulator/fixtures/${id}`;
const hub = "/hubworld-aidalon/simulator/practice";
const onePiece = "/one-piece/simulator/play/practice";
const naruto = "/naruto/simulator/play/practice";

export const GAME_PLAYGROUND_LINKS: readonly {
  game: AnimationFixtureGameId;
  title: string;
  path: string;
  detail: string;
}[] = [
  {
    game: "alpha-clash",
    title: "Opening match",
    path: alpha("opening-preview"),
    detail: "Inspect both hands, replace selected cards and play the first resource.",
  },
  {
    game: "alpha-clash",
    title: "Card type gallery",
    path: alpha("card-motions"),
    detail: "Replay reveal, standby, attachment and exit paths for each card type.",
  },
  {
    game: "alpha-clash",
    title: "Targeted play",
    path: alpha("play-preview"),
    detail:
      "Try a Clash card, Deliverance or Piercing Strike. Change the target and replay with sound.",
  },
  {
    game: "alpha-clash",
    title: "Hand and pile inspection",
    path: alpha("inspection-arrangement"),
    detail: "Reorder a crowded hand and inspect a public pile without committing a move.",
  },
  {
    game: "alpha-clash",
    title: "Clash windows",
    path: alpha("combat-buffs"),
    detail: "Switch between the attacking and defending buff windows and finish damage.",
  },
  {
    game: "grand-archive",
    title: "Opening preview",
    path: archive("opening-preview"),
    detail:
      "Follow the turn order, reveal both Spirits and watch the two opening draws. This scene stops at turn one.",
  },
  {
    game: "grand-archive",
    title: "Card type gallery",
    path: archive("card-motions"),
    detail: "Inspect paths through the stack, material deck, field and graveyard.",
  },
  {
    game: "grand-archive",
    title: "Play and resolve",
    path: archive("play-preview"),
    detail: "Drag a card or select Play card. Compare a permanent landing with a targeted action.",
  },
  {
    game: "grand-archive",
    title: "Native opening",
    path: archive("native-opening"),
    detail: "Complete both players’ setup actions, pass opening effects and materialize.",
  },
  {
    game: "grand-archive",
    title: "Damage distribution",
    path: archive("native-distribution"),
    detail: "Resolve Song of Nurturing and split damage with Erupting Rhapsody.",
  },
  ...(import.meta.env.DEV
    ? [
        {
          game: "cyberpunk" as const,
          title: "Preparation preview",
          path: testRoute("cyberpunk", "preparation-preview"),
          detail: "Inspect the pre-match screen before loading a board.",
        },
        {
          game: "cyberpunk" as const,
          title: "Command response timing",
          path: cyber("unitFieldOperatorRetail") + "&command-feedback=1",
          detail:
            "Open Local command fixture. Compare response delays or reject the next move and inspect the frame timings.",
        },
      ]
    : []),
  {
    game: "cyberpunk",
    title: "Program targets",
    path: cyber("retailProgramTargetBench"),
    detail: "Try a Program against ready, spent and equipped targets.",
  },
  {
    game: "cyberpunk",
    title: "Combat and Gigs",
    path: cyber("retailCombatGigBench"),
    detail: "Test direct attacks, blocking and a stolen Gig.",
  },
  {
    game: "cyberpunk",
    title: "Gear and Legends",
    path: cyber("retailGearLegendBench"),
    detail: "Inspect attachment and Legend choices on a populated field.",
  },
  ...(import.meta.env.DEV
    ? [
        {
          game: "cyberpunk" as const,
          title: "Endgame preview",
          path: testRoute("cyberpunk", "endgame-preview"),
          detail: "Open the separate end screen without playing a complete match.",
        },
      ]
    : []),
  {
    game: "flesh-and-blood",
    title: "Turn announcement",
    path: fab("phase-turn-announcement-lab"),
    detail: "End the turn and watch the banner after the last card transfer.",
  },
  {
    game: "flesh-and-blood",
    title: "Defender exit",
    path: fab("defender-zone-exit"),
    detail: "Play Into the Muck. Compare the normal exit with the reduced-motion crossfade.",
  },
  {
    game: "flesh-and-blood",
    title: "Pitch order",
    path: fab("pitch-stack-four-cards"),
    detail: "Order four cards in pitch and confirm their return.",
  },
  {
    game: "flesh-and-blood",
    title: "Hero banners",
    path: fab("hero-banners"),
    detail: "Compare still and video artwork on the hero banners.",
  },
  {
    game: "flesh-and-blood",
    title: "Life changes",
    path: fab("poison-sigil-damage"),
    detail: "Compare the life totals after replacement and arcane damage.",
  },
  {
    game: "flesh-and-blood",
    title: "Reveal and shuffle",
    path: fab("reveal-and-shuffle"),
    detail:
      "Reveal a card as a cost or shuffle the Hood into the deck. Check the resulting board state.",
  },
  {
    game: "flesh-and-blood",
    title: "Clash outcomes",
    path: fab("clash-sequence-lab"),
    detail: "Run the three prepared clashes. Compare the win, loss and draw in the log.",
  },
  {
    game: "flesh-and-blood",
    title: "Crowd reactions",
    path: fab("crowd-reaction-lab"),
    detail: "Play Heroic Pose and Villainous Pose to change the crowd reaction.",
  },
  {
    game: "flesh-and-blood",
    title: "Keyword counters",
    path: fab("keyword-counter-lab"),
    detail: "Check changes to equipment and permanent counters.",
  },
  {
    game: "flesh-and-blood",
    title: "Wager outcomes",
    path: fab("wager-outcome-lab"),
    detail: "Compare an unblocked Wage Might with a blocked second attack.",
  },
  {
    game: "flesh-and-blood",
    title: "Boost and Fusion",
    path: fab("boost-fusion-lab"),
    detail: "Inspect both Boost outcomes and the Blizzard reveal.",
  },
  {
    game: "flesh-and-blood",
    title: "Phantasm and Ward",
    path: fab("phantasm-ward-lab"),
    detail: "Test Ward prevention and compare Phantasm destruction with survival.",
  },
  {
    game: "flesh-and-blood",
    title: "Contract completion",
    path: fab("contract-completion-lab"),
    detail: "Compare the two prepared Contract outcomes.",
  },
  {
    game: "flesh-and-blood",
    title: "Additional costs",
    path: fab("additional-cost-keyword-lab"),
    detail: "Discard for Beat Chest and choose Crank on Hadron Collider.",
  },
  {
    game: "flesh-and-blood",
    title: "Damage prevention",
    path: fab("damage-prevention"),
    detail: "Compare the two choices for Arcane Barrier against Voltic Bolt.",
  },
  {
    game: "flesh-and-blood",
    title: "Post-game summary",
    path: fab("post-game-summary"),
    detail: "Switch between game and match tabs on the summary screen.",
  },
  {
    game: "gundam",
    title: "Mobile activity drawer",
    path: "/gundam/simulator/vs-ai?deck=topdecks-02&opponent=coverage-st03-002-to-st07-015&strategy=pass-only&start=1",
    detail:
      "Use a narrow screen. Open Match activity, choose More and check the AI controls. The game uses your saved speed.",
  },
  {
    game: "gundam",
    title: "Mulligan and shuffle",
    path: gundam("mulligan-animation-demo"),
    detail: "Return five cards, deal their replacements, then shuffle the deck.",
  },
  {
    game: "gundam",
    title: "Resource Area",
    path: gundam("resource-area-animation-demo"),
    detail: "Add resources one at a time and inspect the top card of the deck.",
  },
  {
    game: "gundam",
    title: "Command cleanup",
    path: gundam("command-auto-resolve-demo"),
    detail: "Watch A Show of Resolve move through focus and cleanup without a target prompt.",
  },
  {
    game: "gundam",
    title: "Rest one or two units",
    path: gundam("command-rest-demo"),
    detail: "Select targets for Intercept Orders and inspect their final orientations.",
  },
  {
    game: "one-piece",
    title: "Interactive practice",
    path: onePiece,
    detail: "Play Jo Ken Po, keep or redraw, then play cards and attach DON!!.",
  },
  {
    game: "riftbound",
    title: "Manual actions and sound",
    path: "/riftbound/simulator/tests/manual-actions",
    detail:
      "Select a case to compare a gesture, the resulting command, motion events and audio diagnostics.",
  },
  {
    game: "riftbound",
    title: "Playmat controls",
    path: rift("playmat"),
    detail: "Expand the sidebar to change orientation, counters, piles and match state.",
  },
  {
    game: "riftbound",
    title: "Baron entrance and sound check",
    path: rift("baron"),
    detail:
      "Open Sound check to audition individual recordings. Play Baron Nashor to see the rift open.",
  },
  {
    game: "riftbound",
    title: "Opening decisions",
    path: rift("decision-scenes") + "&scene=setup-mulligan",
    detail: "Review an opening hand with the automated board.",
  },
  {
    game: "riftbound",
    title: "Projected opening",
    path: rift("projected-opening"),
    detail: "Inspect a fixed hosted view. Its controls do not submit real actions.",
  },
  {
    game: "riftbound",
    title: "Projected event playback",
    path: rift("hosted-presentation"),
    detail: "Inject return and damage events to inspect the presentation order.",
  },
  {
    game: "riftbound",
    title: "Showdown",
    path: rift("showdown"),
    detail: "Inspect the showdown controls on a prepared board.",
  },
  {
    game: "riftbound",
    title: "End-game summary",
    path: manual("post-game"),
    detail: "Inspect the summary separately from the playmat’s end-game control.",
  },
  {
    game: "hubworld-aidalon",
    title: "Practice table",
    path: hub,
    detail: "Start a match, draw a card and stage it. Compare a click with an accepted drop.",
  },
  {
    game: "lorcana",
    title: "React board fixtures",
    path: "/lorcana/simulator/fixtures",
    detail: "Select a seeded board and switch the viewer between players or spectator.",
  },
  {
    game: "lorcana",
    title: "Pre-game choices",
    path: lorcana("pre-game"),
    detail: "Use both player views to complete setup with prepared hands.",
  },
  {
    game: "lorcana",
    title: "Regression cases",
    path: "/lorcana/simulator/tests/regressions",
    detail:
      "Open the regression directory to choose a case. Enable motion on the separate regression board.",
  },
  {
    game: "naruto",
    title: "Practice match",
    path: naruto,
    detail: "Play through the deal, summon, attack and counter steps to hear committed actions.",
  },
  ...(import.meta.env.DEV
    ? [
        {
          game: "naruto" as const,
          title: "Board snapshots",
          path: "/naruto/simulator/tests",
          detail:
            "In development, inspect the mulligan, target choice and counter window layouts. These snapshots start at a fixed state.",
        },
      ]
    : []),
];
type StepType = AnimationFixtureInventoryItem["stepType"];
type Cases = Partial<Record<AnimationFixtureGameId, GameFixtureCase>>;

function example(
  route: string,
  fixture: string,
  cards: string,
  action: string,
  caveat?: string,
): GameFixtureCase {
  return { status: "ready", fixture, cards, action, route, pathKind: "local", caveat };
}

// The native board or gallery demonstrates the visible behavior without
// exercising that primitive through the compiled animation renderer.
function native(
  route: string,
  fixture: string,
  cards: string,
  action: string,
  caveat: string,
): GameFixtureCase {
  return { ...example(route, fixture, cards, action, caveat), status: "partial" };
}

function primitive(
  stepType: StepType,
  frameworkRole: string,
  cases: Cases,
): AnimationFixtureInventoryItem {
  const entry = (game: AnimationFixtureGameId): GameFixtureCase => {
    const current = cases[game];
    if (current) return current;
    const disabled = game === "flesh-and-blood";
    return {
      status: disabled ? "disabled" : "missing",
      fixture: disabled ? "Outside the FAB transfer plan" : "No verified playback case",
      cards: "—",
      action: disabled
        ? `The board updates without a separate ${stepType} step.`
        : `No local fixture demonstrates ${stepType} for this game.`,
      route: null,
    };
  };
  return {
    stepType,
    frameworkRole,
    games: {
      "alpha-clash": entry("alpha-clash"),
      cyberpunk: entry("cyberpunk"),
      "flesh-and-blood": entry("flesh-and-blood"),
      "grand-archive": entry("grand-archive"),
      gundam: entry("gundam"),
      "hubworld-aidalon": entry("hubworld-aidalon"),
      lorcana: entry("lorcana"),
      naruto: entry("naruto"),
      "one-piece": entry("one-piece"),
      riftbound: entry("riftbound"),
    },
  };
}

const opDecks = "Demo decks selected at launch";
const hubBoard = "Cards available in the current practice match";
const nativeRift = "The manual tabletop renders this action directly.";
const nativeAlpha = "The 3D arena owns this motion.";
const nativeArchive = "The board uses confirmed game events and its own renderer.";
const nativeNaruto = "This is a CSS transition on the practice board.";
const cpDraw = cyber("unitFieldOperatorRetail");
const cpFight = cyber("retailCombatGigBench");
const cpProgram = cyber("progCorporateSurveillance");
const gmDeploy = gundam("deploy-unit-demo");
const gmCommand = gundam("command-rest-demo");
const gmAuto = gundam("command-auto-resolve-demo");
const gmRedraw = gundam("mulligan-animation-demo");
const gmResource = gundam("resource-area-animation-demo");
const fabTurn = fab("phase-turn-announcement-lab");
const playmat = rift("playmat");

export const ANIMATION_STEP_INVENTORY: readonly AnimationFixtureInventoryItem[] = [
  primitive("entityTransfer", "Move a card between locations", {
    cyberpunk: example(
      cpDraw,
      "Play and draw",
      "Field Operator",
      "Play Field Operator and pay its cost. Watch the unit land and the triggered draw enter your hand.",
    ),
    "flesh-and-blood": example(
      fab("dual-target-open"),
      "Attack and draw",
      "Snatch",
      "Play Snatch. Pass through the undefended attack, draw on hit and close the chain.",
    ),
    gundam: example(
      gmDeploy,
      "Unit deployment",
      "GM · Guncannon · Guntank",
      "Select GM and choose Deploy Unit. Check for one card in the battle area when the controls unlock.",
    ),
    "one-piece": example(
      onePiece,
      "Play from hand",
      opDecks,
      "Complete the opening choices. Play an affordable Character and watch it move to the board.",
    ),
    riftbound: native(
      playmat,
      "Official-catalog manual tabletop",
      "Main deck · opening hand",
      "Select Draw. Follow a single card from the pile into the hand.",
      nativeRift,
    ),
    "alpha-clash": native(
      alpha("board-actions"),
      "Set an accessory",
      "Archaic Shield",
      "Set Archaic Shield from hand and inspect its landing.",
      nativeAlpha,
    ),
    "grand-archive": native(
      archive("native-recollection"),
      "Return memory to hand",
      "Rai, Spellcrafter · memory cards",
      "Skip materialization and pass both seats. Watch the remaining memory return.",
      nativeArchive,
    ),
    "hubworld-aidalon": native(
      hub,
      "Draw and stage",
      hubBoard,
      "Finish setup. Draw a card, then stage a legal card in the grid.",
      "The practice table animates paths between visible zones.",
    ),
    lorcana: native(
      "/lorcana/simulator/tests/regressions",
      "Regression board moves",
      "A regression case with a legal play",
      "Choose a regression case, enable motion and play a card from hand.",
      "The separate Svelte board uses its own movement renderer.",
    ),
    naruto: native(
      naruto,
      "Opening deal",
      "Opening hand",
      "Start a practice match. Check the order in which the hand cards appear.",
      nativeNaruto,
    ),
  }),
  primitive("emphasize", "Draw attention to a card or board location", {
    "hubworld-aidalon": native(
      hub,
      "Delve target",
      "District or grid slot",
      "Start a delve. Follow the highlight as the engaged slot changes.",
      "The practice table highlights the current target locally.",
    ),
    cyberpunk: example(
      cyber("progFoolOnTheHill"),
      "Reveal before a choice",
      "Fool on the Hill",
      "Play the Program. Inspect the two revealed cards before the rival chooses their destination.",
    ),
    "alpha-clash": native(
      alpha("inspection-arrangement"),
      "Hand inspection",
      "Crowded hand and public piles",
      "Inspect a card and return to the hand without changing its order.",
      "Inspection enlarges a card locally. It does not emit a pulse step.",
    ),
    ...(import.meta.env.DEV
      ? {
          naruto: native(
            testRoute("naruto", "board-target-choice"),
            "Target highlights",
            "N-001 leader effect",
            "Inspect the eligible characters on the prepared board.",
            "Development snapshot. The target pulse is a local style.",
          ),
        }
      : {}),
  }),
  primitive("entityStateChange", "Turn, exhaust, ready or flip a card in place", {
    "hubworld-aidalon": native(
      hub,
      "Forge a staged card",
      "Eligible grid card",
      "Choose Forge on a legal card. Follow its face change without a change of slot.",
      "The action path flips a card when its visible face changes.",
    ),
    cyberpunk: example(
      cyber("paymentPhysicalEddiesQa"),
      "Spend Eddies",
      "Physical Eddie cards",
      "Pay for a playable card. Check the orientation of the Eddies used for payment.",
    ),
    gundam: example(
      gmCommand,
      "Rest selected units",
      "Intercept Orders · GM · Guntank · Gouf",
      "Play Intercept Orders. Choose one or two eligible opposing units and check that only those units rest.",
    ),
    riftbound: native(
      playmat,
      "Ready and exhausted",
      "Adaptatron",
      "Expand the sidebar and use the rotate control. Check the card’s orientation and accessible name.",
      nativeRift,
    ),
    "alpha-clash": native(
      alpha("resource-payment"),
      "Engage resources",
      "Ready resources",
      "Assign resources, cancel once and then confirm payment. Only paid resources should engage.",
      nativeAlpha,
    ),
    "grand-archive": native(
      archive("native-paid-attack"),
      "Attacker orientation",
      "Woodland Squirrels · Hailfinch",
      "Declare an attack against Hailfinch and complete the payment. Check the attacker’s orientation.",
      nativeArchive,
    ),
    lorcana: native(
      lorcana("quest-keywords"),
      "Exert for a quest",
      "Quest keyword characters",
      "Quest with a ready character and inspect the turn of the card.",
      "The React play area uses the shared tap duration on its own transform.",
    ),
  }),
  primitive("effect", "Show an ability or a source acting on a target", {
    cyberpunk: example(
      cpProgram,
      "Program targeting",
      "Corporate Surveillance · Corpo Security",
      "Play Corporate Surveillance and select Corpo Security. Follow the effect to its target.",
    ),
    gundam: example(
      gmCommand,
      "Targeted command",
      "Intercept Orders",
      "Choose two legal targets. Check the effect from the focused Command before it leaves play.",
    ),
    "one-piece": example(
      onePiece,
      "Attach DON!!",
      "Active DON!! · Leader or Character",
      "During your main phase, attach active DON!! to a legal target and inspect the attachment effect.",
    ),
    riftbound: native(
      rift("baron"),
      "Baron Pit entrance",
      "Baron Nashor",
      "Play Baron Nashor and watch the rift open at the battlefield.",
      "A dedicated arrival animation and recording run together.",
    ),
    "alpha-clash": native(
      alpha("play-preview"),
      "Targeted Quick Action",
      "Piercing Strike",
      "Choose Quick Action, select a target and play the card. Watch the reaction and discard.",
      "This staged sequence uses the resolution preview.",
    ),
    "grand-archive": native(
      archive("play-preview"),
      "Targeted Action",
      "Action and selected enemy",
      "Choose an Action, select the enemy and play the card. Inspect the impact and exit.",
      "The preview demonstrates an effect separately from server plans.",
    ),
  }),
  primitive("combat", "Show attack direction, blocking or resolved damage", {
    cyberpunk: example(
      cpFight,
      "Attack and block",
      "Ready attackers and rival blockers",
      "Declare a direct attack. Choose a legal blocker on the other seat and finish the exchange.",
    ),
    gundam: example(
      gundam("base-combat-demo"),
      "Damage to a Base",
      "Gundam Base · Colony Base",
      "Declare a direct attack. Follow the damage to the Base and check that the shields remain in place.",
      "This combat case uses mock units and a mock Base.",
    ),
    "one-piece": example(
      onePiece,
      "Declare an attack",
      "Leader or Character",
      "When an attack is legal, choose a target and follow the attack indicator through declaration.",
    ),
    "alpha-clash": native(
      alpha("combat-buffs"),
      "Attack and buff",
      "Sonoro · Shattering Blow",
      "Attack with Sonoro. Pass counters, choose whether to obstruct and advance through the two buff windows.",
      nativeAlpha,
    ),
    "grand-archive": native(
      archive("native-paid-attack"),
      "Paid attack",
      "Woodland Squirrels · Hailfinch",
      "Attack Hailfinch without a weapon. Reserve two cards and finish the attack.",
      "The board reads combat steps to place local damage impacts.",
    ),
    naruto: native(
      naruto,
      "Attack and counter",
      "Attacking character · opposing leader",
      "Attack the leader and follow the lunge and arrow into the counter window.",
      nativeNaruto,
    ),
  }),
  primitive("valueDelta", "Display a change in resources, counters or damage", {
    "hubworld-aidalon": native(
      hub,
      "Shard gain",
      "Player resource display",
      "Gain a shard and check the amount shown at the player’s resource display.",
      "The practice table compares the visible shard totals before and after the action.",
    ),
    cyberpunk: example(
      cpDraw,
      "Payment feedback",
      "Field Operator · Eddies",
      "Watch the Eddie amount change on payment before the card draw.",
    ),
    gundam: example(
      gmResource,
      "Resource gain",
      "Resource Deck · Resource Area",
      "Click Add Resource twice. Each click should show one increase and leave a single new resource.",
    ),
    riftbound: native(
      playmat,
      "Might adjustment",
      "Adaptatron",
      "Use the counter control and inspect the +1 might adjustment on Adaptatron.",
      "This changes the board marker. There is no separate compiled delta overlay.",
    ),
    "grand-archive": native(
      archive("native-distribution"),
      "Split damage",
      "Song of Nurturing · Erupting Rhapsody",
      "Resolve Song of Nurturing and split the damage from Erupting Rhapsody. Inspect the affected cards.",
      nativeArchive,
    ),
    naruto: native(
      naruto,
      "Damage and life changes",
      "Character or leader",
      "Let a hit resolve and watch the damage badge or life total change.",
      nativeNaruto,
    ),
  }),
  primitive("phaseChange", "Announce a new phase, turn or player", {
    cyberpunk: example(
      cyber("openingMain"),
      "Turn handoff",
      "Active player’s board",
      "End the turn. Watch the announcement while the incoming player readies and draws.",
    ),
    "flesh-and-blood": example(
      fabTurn,
      "Next-player announcement",
      "Bravo · Rhinar",
      "End the turn. Complete any arsenal and pitch choices, then check when the next-player announcement starts.",
    ),
    gundam: example(
      gundam("multi-turn-demo"),
      "Automatic turn cycle",
      "Multi-turn test board",
      "Pass the turn. Follow the opponent’s automatic pass and the next start phase.",
    ),
  }),
  primitive("randomization", "Show a shuffle, die roll or coin toss", {
    cyberpunk: example(
      cyber("gameStart"),
      "Opening shuffle",
      "Six-card opening hand",
      "Choose a mulligan and watch the deck shuffle before the replacement hand arrives.",
    ),
    gundam: example(
      gmRedraw,
      "Shuffle after redraw",
      "Five outgoing cards and five replacements",
      "Choose Redraw hand. Confirm that the replacements are visible before the deck shuffle finishes.",
    ),
    riftbound: native(
      playmat,
      "Main deck shuffle",
      "Concealed card backs",
      "Use the shuffle control. Follow the three backs until they settle into the pile.",
      nativeRift,
    ),
    "grand-archive": native(
      archive("opening-preview"),
      "Turn-order toss",
      "Opening coin and Spirits",
      "Replay the opening preview. Inspect the coin before either player draws.",
      "This toss has a fixed outcome.",
    ),
  }),
  primitive("comparison", "Compare two revealed values or groups of cards", {}),
  primitive("gameResult", "Present a win or loss", {
    ...(import.meta.env.DEV
      ? {
          cyberpunk: native(
            testRoute("cyberpunk", "endgame-preview"),
            "Endgame screen",
            "Result preview",
            "Inspect the endgame layout and available actions.",
            "The endgame modal owns the result. The adapter omits a result step.",
          ),
        }
      : {}),
    riftbound: native(
      playmat,
      "End a manual match",
      "Match activity",
      "Use the result control and inspect Match activity. The draw control should disappear.",
      "The manual board records the result without a compiled victory overlay.",
    ),
    "alpha-clash": native(
      alpha("finish-lethal"),
      "Lethal clash",
      "Sonoro · opposing Contender",
      "Attack the Contender, skip obstruction and pass through the damage windows.",
      "The native match ends when the last health point is lost.",
    ),
  }),
  primitive("hold", "Keep a resolved action visible briefly before releasing controls", {
    gundam: example(
      gmAuto,
      "Command reading pause",
      "A Show of Resolve",
      "Play the Command. Check that controls unlock after the cleanup and short reading pause.",
    ),
  }),
];
/**
 * FAB-owned Motion surfaces that sit outside animationPlan. Keeping them in
 * this catalog prevents a protocol-only audit from overstating UI coverage.
 */
export const FAB_MOTION_SURFACE_FIXTURES: readonly FabMotionSurfaceFixture[] = [
  {
    id: "priority-owner",
    surface: "Priority ownership signal",
    role: "Moves the board-edge marker when rules priority changes seats",
    status: "ready",
    fixture: "Scabskin priority handoff",
    cards: "Scabskin Leathers · Rhinar · Bravo",
    action:
      "Activate Scabskin, pass priority, take control of the opposing seat, then pass again. Verify the edge marker exits one board and enters the other before the die result resolves.",
    route: "/flesh-and-blood/simulator/tests/opening",
    pathKind: "local",
  },
  {
    id: "priority-countdown",
    surface: "Priority countdown",
    role: "Animates the visible auto-pass countdown without hiding the pass control",
    status: "missing",
    fixture: "No deterministic countdown preset",
    cards: "Board-level priority state",
    action: "No preset currently holds open an interruptible countdown.",
    route: null,
  },
  {
    id: "active-effects",
    surface: "Active effects rail",
    role: "Introduces and removes effect cards without stealing focus from play",
    status: "ready",
    fixture: "Active effects lab",
    cards: "Authored cards with current continuous effects",
    action:
      "Open the fixture and verify effect entries settle into the center rail at their natural card aspect ratio.",
    route: "/flesh-and-blood/simulator/tests/active-effects-lab",
    pathKind: "local",
  },
  {
    id: "hero-signals",
    surface: "Hero signal pips",
    role: "Pulses newly active this-turn hero state at the affected hero edge",
    status: "ready",
    fixture: "Boltyn bottom-edge signals",
    cards: "Boltyn",
    action:
      "Open the fixture and verify each signal pip scales in independently while its popover remains keyboard accessible.",
    route: "/flesh-and-blood/simulator/tests/hero-signal-boltyn-bottom",
    pathKind: "local",
  },
  {
    id: "combat-workspace",
    surface: "Combat workspace",
    role: "Recomposes the stack and combat bridge as an attack advances",
    status: "ready",
    fixture: "Active effects combat lab",
    cards: "Crippling Crush · real defending cards",
    action:
      "Open the in-combat fixture and verify the combat workspace, chain link, and active-effects rail remain readable together.",
    route: "/flesh-and-blood/simulator/tests/active-effects-combat-lab",
    pathKind: "local",
  },
  {
    id: "postgame-summary",
    surface: "Post-game summary",
    role: "Keeps every post-game layout state directly inspectable",
    status: "ready",
    fixture: "Post-game summary lab",
    cards: "Authored Rhinar and Tuffnut tournament decks",
    action:
      "Open the fixture directly, switch game and match tabs, and use outcome, scope, tab, and premium query parameters to inspect responsive extremes.",
    route: "/flesh-and-blood/simulator/tests/post-game-summary",
    pathKind: "local",
  },
  {
    id: "practice-view-transition",
    surface: "Practice setup transition",
    role: "Transitions setup → sideboard → match without remounting the whole shell",
    status: "partial",
    fixture: "Interactive practice flow only",
    cards: "Registered deck and authored equipment",
    action: "Complete setup and sideboarding. Watch each view settle before entering the match.",
    caveat: "View transitions require browser support and motion enabled.",
    route: "/flesh-and-blood/simulator/play/practice",
    pathKind: "local",
  },
  {
    id: "bot-thinking",
    surface: "Bot thinking indicator",
    role: "Keeps the simulator responsive while the local bot chooses a move",
    status: "missing",
    fixture: "No deterministic thinking-state fixture",
    cards: "Board-level bot state",
    action: "No preset currently holds the indicator open for inspection.",
    route: null,
  },
] as const;

// Step names describe what to inspect. Partial sequences use native presentation.
function sequence(
  id: string,
  label: string,
  stepTypes: readonly StepType[],
  games: Cases,
): AnimationSequenceFixture {
  return { id, label, stepTypes, games };
}

export const ANIMATION_SEQUENCE_FIXTURES: readonly AnimationSequenceFixture[] = [
  sequence(
    "cyberpunk-paid-draw",
    "Payment, entrance and draw",
    ["valueDelta", "entityTransfer", "entityTransfer"],
    {
      cyberpunk: example(
        cpDraw,
        "Even Street Cred",
        "Field Operator",
        "Pay for the unit. Follow the entrance and its draw until input returns. Only one Field Operator should remain.",
      ),
    },
  ),
  sequence(
    "cyberpunk-program",
    "Play a targeted Program",
    ["entityTransfer", "effect", "entityStateChange"],
    {
      cyberpunk: example(
        cpProgram,
        "Spend an opposing unit",
        "Corporate Surveillance · Corpo Security",
        "Choose the eligible rival unit. Watch the Program resolve and confirm that the target is spent.",
      ),
    },
  ),
  sequence(
    "fab-snatch-combat",
    "Play through hit and draw",
    ["entityTransfer", "phaseChange", "entityTransfer"],
    {
      "flesh-and-blood": example(
        fab("dual-target-open"),
        "Snatch combat lifecycle",
        "Snatch",
        "Attack the opposing hero and pass through defense. Follow the on-hit draw and the final move to the graveyard.",
      ),
    },
  ),
  sequence("fab-multiple-card-defense", "Confirm multiple defenders", ["entityTransfer"], {
    "flesh-and-blood": example(
      fab("defend-open"),
      "Defender selection",
      "Cards available to block",
      "Select two defenders. Check that they remain in their original zones until you confirm the block.",
    ),
  }),
  sequence("fab-pitch-stack-return", "Return the pitch stack", ["entityTransfer", "phaseChange"], {
    "flesh-and-blood": example(
      fab("pitch-stack-four-cards"),
      "Private pitch order",
      "Four cards in pitch",
      "Confirm the return order and watch each card leave pitch. Check when the next turn begins.",
    ),
  }),
  sequence("fab-life-feedback", "Track a replacement and damage", ["entityTransfer"], {
    "flesh-and-blood": native(
      fab("poison-sigil-damage"),
      "Life totals after resolution",
      "Poison the Well · Sigil of Solace · Flash Bolt",
      "Pass to resolve Poison, play Sigil, then target a hero with Flash Bolt. Compare the resulting life totals.",
      "The cards move through the transfer plan. Changes in life do not emit separate effect or value steps.",
    ),
  }),
  sequence(
    "fab-defender-exit",
    "Remove a defender and clean up",
    ["entityTransfer", "entityTransfer"],
    {
      "flesh-and-blood": example(
        fab("defender-zone-exit"),
        "Simultaneous exits",
        "Into the Muck · Nimblism",
        "Play Into the Muck. The defense total drops from two to zero as both cards leave. Close the chain after the defender reaches banishment.",
      ),
    },
  ),
  sequence(
    "gundam-mulligan-redraw",
    "Return, redraw and shuffle",
    ["entityTransfer", "entityTransfer", "randomization"],
    {
      gundam: example(
        gmRedraw,
        "Opening hand replacement",
        "Five-card hand",
        "Select Redraw hand. Follow the outgoing cards and the new hand, then confirm that the shuffle does not displace the replacements.",
      ),
    },
  ),
  sequence(
    "gundam-command",
    "Focus, resolve and clear a Command",
    ["entityTransfer", "effect", "entityTransfer", "hold"],
    {
      gundam: example(
        gmAuto,
        "No target required",
        "A Show of Resolve",
        "Check that the effect appears before cleanup. Pass Turn becomes available after the reading pause.",
      ),
    },
  ),
  sequence(
    "one-piece-play-attach",
    "Play a Character and attach DON!!",
    ["entityTransfer", "effect"],
    {
      "one-piece": example(
        onePiece,
        "Main phase actions",
        opDecks,
        "Keep enough active DON!! after the play to attach one to a legal target. Inspect the resource count and attachment feedback.",
      ),
    },
  ),
  sequence(
    "riftbound-reveal",
    "Inspect, reveal and return",
    ["entityTransfer", "entityStateChange"],
    {
      riftbound: native(
        manual("set_deck_peek_card_reveal"),
        "Reveal one inspected card",
        "Main deck",
        "Select one inspected card. Use Inspection actions to reveal the selection and check the other seat’s view.",
        nativeRift,
      ),
    },
  ),
  sequence("riftbound-arrival", "Enter Baron Pit and return", ["effect", "entityTransfer"], {
    riftbound: native(
      rift("baron"),
      "Battlefield entrance",
      "Baron Nashor",
      "Play Baron Nashor, resolve the showdown and return Baron to hand. Replay the entrance.",
      "The fixture uses public actions and a dedicated rift animation.",
    ),
  }),
  sequence(
    "alpha-clash-opening",
    "Opening hand and replacements",
    ["entityTransfer", "randomization", "entityTransfer"],
    {
      "alpha-clash": native(
        alpha("opening-preview"),
        "Seeded setup",
        "Two 50-card decks",
        "Select cards to replace. Inspect the new hand before starting turn one and placing a resource.",
        nativeAlpha,
      ),
    },
  ),
  sequence(
    "grand-archive-opening",
    "Reveal Spirits and draw in order",
    ["randomization", "entityStateChange", "entityTransfer"],
    {
      "grand-archive": native(
        archive("opening-preview"),
        "Two opening draws",
        "Spirit of Fire · Spirit of Wind",
        "Advance the turn-order step. Reveal both Spirits together, then check that each hand receives seven cards in order.",
        "Presentation preview with fixed cards and no mulligan.",
      ),
    },
  ),
  sequence(
    "hubworld-aidalon-stage",
    "Draw, stage and shift",
    ["entityTransfer", "entityTransfer"],
    {
      "hubworld-aidalon": native(
        hub,
        "Grid placement",
        hubBoard,
        "Draw, stage a card and shift a legal card in the grid. Check that click and drop each produce one landing.",
        "The board computes paths from the two visible states.",
      ),
    },
  ),
  sequence("lorcana-quest", "Quest and ready", ["entityStateChange", "entityStateChange"], {
    lorcana: native(
      lorcana("quest-keywords"),
      "Quest keyword board",
      "Ready character",
      "Quest and advance both seats until the character readies. Check that the card stays in place.",
      "The React board rotates cards as the public state changes.",
    ),
  }),
  sequence("naruto-attack", "Attack, counter and damage", ["combat", "valueDelta"], {
    naruto: native(
      naruto,
      "Resolve an attack",
      "Attacker and opposing leader",
      "Attack when legal. Follow the target arrow, pass the counter window and check life after a hit.",
      nativeNaruto,
    ),
  }),
];

// A blank game map leaves the cue available for audition without claiming
// that a named game fixture actually emits it.
function audio(cue: SimulatorAudioCueId, role: string, games: Cases = {}): AudioCueFixture {
  return { cue, role, games };
}

export const AUDIO_CUE_FIXTURES: readonly AudioCueFixture[] = [
  audio("card.draw", "Draw into hand", {
    "grand-archive": example(
      archive("opening-preview"),
      "Draw seven",
      "Both starting hands",
      "Advance past the Spirit reveal and listen during the staggered draws.",
    ),
    cyberpunk: example(
      cpDraw,
      "Triggered draw",
      "Field Operator",
      "Play with even Street Cred and listen for the draw after placement.",
    ),
    "flesh-and-blood": example(
      fab("dual-target-open"),
      "On-hit draw",
      "Snatch",
      "Resolve an undefended Snatch attack.",
    ),
    gundam: example(
      gmRedraw,
      "Replacement draws",
      "Opening hand",
      "Choose Redraw hand and listen for the incoming cards.",
    ),
    "hubworld-aidalon": example(hub, "Draw action", "Main deck", "Finish setup and choose Draw."),
    naruto: example(naruto, "Turn draw", "Deck", "Advance to a turn with a draw."),
    "one-piece": example(
      onePiece,
      "Draw phase",
      opDecks,
      "Advance to a turn when the active player draws.",
    ),
    riftbound: example(
      manual("draw_cards"),
      "Draw cards",
      "Main deck",
      "Click the deck or press D.",
    ),
  }),
  audio("card.move", "Move between zones", {
    "flesh-and-blood": example(
      fab("defend-open"),
      "Commit a block",
      "Defender from hand",
      "Select a defender and confirm.",
    ),
    "hubworld-aidalon": example(hub, "Shift", "Card in the grid", "Shift a legal card."),
    riftbound: example(
      manual("move_card"),
      "Move to a battlefield",
      "Adaptatron",
      "Drag from base to Battlefield I.",
    ),
  }),
  audio("card.play", "Place a played card", {
    cyberpunk: example(
      cpDraw,
      "Unit entrance",
      "Field Operator",
      "Listen at the point where the unit lands.",
    ),
    gundam: example(gmDeploy, "Unit landing", "GM", "Use Deploy Unit in the card menu."),
    "hubworld-aidalon": example(
      hub,
      "Stage a card",
      "Card in hand",
      "Stage a legal card in the grid.",
    ),
    lorcana: example(
      lorcana("optional-effect-not-used"),
      "Play a character",
      "Max Goof",
      "Use the three ready ink to play Max Goof.",
    ),
    naruto: example(naruto, "Summon", "Character in hand", "Complete a legal summon."),
    "one-piece": example(onePiece, "Character play", opDecks, "Play a Character from hand."),
    "alpha-clash": example(
      alpha("card-motions"),
      "Clash preview",
      "Clash card",
      "Select Clash and replay the Standby beat.",
    ),
  }),
  audio("card.discard", "Discard or send to a discard pile", {
    gundam: example(
      gmAuto,
      "Command exit",
      "A Show of Resolve",
      "Follow the card from focus into cleanup.",
    ),
    "hubworld-aidalon": example(hub, "Archive", "Selected card", "Confirm an Archive action."),
    "alpha-clash": example(
      alpha("card-motions"),
      "Basic Action preview",
      "Action card",
      "Advance to the Oblivion beat.",
    ),
  }),
  audio("card.destroy", "Destroy or remove a card", {
    naruto: example(
      naruto,
      "Defeat a character",
      "Opposing character",
      "Resolve enough damage to trash a character.",
    ),
  }),
  audio("card.reveal", "Expose a hidden face", {
    cyberpunk: example(
      cyber("progFoolOnTheHill"),
      "Reveal from the deck",
      "Fool on the Hill",
      "Reveal two cards before the opponent chooses.",
    ),
    "grand-archive": example(
      archive("opening-preview"),
      "Reveal Spirits",
      "Spirit of Fire · Spirit of Wind",
      "Advance to Spirits awaken.",
    ),
    "alpha-clash": example(
      alpha("card-motions"),
      "Reveal the Contender",
      "Magnate, Awakened",
      "Replay the Contender flip.",
    ),
    riftbound: example(
      manual("set_deck_peek_card_reveal"),
      "Reveal selection",
      "Inspected card",
      "Reveal one card through Inspection actions.",
    ),
  }),
  audio("deck.shuffle", "Shuffle a pile", {
    cyberpunk: example(
      cyber("gameStart"),
      "Mulligan",
      "Opening hand",
      "Choose the opening redraw.",
    ),
    "grand-archive": example(
      archive("opening-preview"),
      "Prepare the decks",
      "Main decks",
      "Start the opening preview.",
    ),
    gundam: example(
      gmRedraw,
      "Post-redraw shuffle",
      "Deck Area",
      "Listen after the five replacement cards arrive.",
    ),
    riftbound: example(
      manual("shuffle_deck"),
      "Shuffle a deck",
      "Main deck",
      "Choose Shuffle and Whole deck.",
    ),
  }),
  audio("resource.gain", "Gain a resource", {
    gundam: example(
      gmResource,
      "Resource gain",
      "Resource Deck",
      "Select Add Resource once and listen for a single cue.",
    ),
    "hubworld-aidalon": example(
      hub,
      "Gain a shard",
      "Shard supply",
      "Choose Gain shard on your turn.",
    ),
    "one-piece": example(
      onePiece,
      "Attach DON!!",
      "Active DON!!",
      "Attach to an eligible Leader or Character.",
    ),
    lorcana: example(
      lorcana("opening-hand"),
      "Add ink",
      "Inkable card",
      "Place an eligible hand card in the inkwell.",
    ),
  }),
  audio("resource.spend", "Pay a resource cost", {
    cyberpunk: example(cpDraw, "Pay Eddies", "Field Operator", "Listen when the cost is paid."),
    "grand-archive": example(
      archive("native-paid-attack"),
      "Reserve payment",
      "Two cards in hand",
      "Attack Hailfinch and reserve two cards to pay the tax.",
    ),
  }),
  audio("resource.steal", "Take an opposing resource", {
    cyberpunk: example(
      cpFight,
      "Steal a Gig",
      "Opposing Gig",
      "Finish an unblocked direct attack and choose a Gig to steal.",
    ),
  }),
  audio("counter.move", "Move a counter"),
  audio("counter.land", "Place or adjust a counter", {
    riftbound: example(
      manual("adjust_card_counter"),
      "Adjust a counter",
      "Adaptatron",
      "Hold C and choose White. Click the card.",
    ),
  }),
  audio("life.gain", "Gain life"),
  audio("life.loss", "Lose life"),
  audio("combat.start", "Declare an attack or enter combat", {
    cyberpunk: example(cpFight, "Declare an attack", "Ready attacker", "Attack a legal target."),
    "hubworld-aidalon": example(hub, "Delve", "Opponent’s grid", "Begin a legal delve."),
    lorcana: example(
      lorcana("challenge-keywords"),
      "Challenge",
      "Eligible character",
      "Start a legal challenge.",
    ),
    naruto: example(naruto, "Declare an attack", "Ready character", "Select an opposing target."),
    "one-piece": example(onePiece, "Attack", opDecks, "Declare a legal attack."),
  }),
  audio("combat.hit", "Resolve an impact", {
    gundam: example(
      gundam("base-combat-demo"),
      "Damage the Base",
      "Colony Base",
      "Resolve the direct attack.",
    ),
    "grand-archive": example(
      archive("play-preview"),
      "Target impact preview",
      "Targeted Action",
      "Play the Action against one selected target.",
    ),
    naruto: example(
      naruto,
      "Hit the leader",
      "Opposing leader",
      "Resolve an attack that reaches the leader.",
    ),
  }),
  audio("combat.block", "Block or redirect an attack", {
    cyberpunk: example(
      cpFight,
      "Redirect",
      "Blocker",
      "Respond to a direct attack with a blocker.",
    ),
  }),
  audio("damage.prevent", "Prevent damage"),
  audio("effect.trigger", "Trigger a card effect", {
    cyberpunk: example(
      cpProgram,
      "Target a unit",
      "Corporate Surveillance",
      "Select Corpo Security as the target.",
    ),
    gundam: example(
      gmAuto,
      "Command effect",
      "A Show of Resolve",
      "Play the Command and listen during focus.",
    ),
    "alpha-clash": example(
      alpha("play-preview"),
      "Resolve preview",
      "Piercing Strike",
      "Choose Quick Action and play against either enemy.",
    ),
    "grand-archive": example(
      archive("play-preview"),
      "Action resolution",
      "Targeted Action",
      "Select the Action and watch for the effect.",
    ),
  }),
  audio("stat.increase", "Raise a stat"),
  audio("stat.decrease", "Lower a stat"),
  audio("status.apply", "Apply a status"),
  audio("status.remove", "Remove a status"),
  audio("card.ready", "Ready a card", {
    lorcana: example(
      lorcana("quest-keywords"),
      "Ready on a new turn",
      "Exerted character",
      "Quest, then advance until the next ready step.",
    ),
  }),
  audio("card.exhaust", "Exhaust or rest a card", {
    gundam: example(gmCommand, "Rest target", "Intercept Orders", "Choose a legal unit to rest."),
    lorcana: example(
      lorcana("quest-keywords"),
      "Quest",
      "Ready character",
      "Send one character on a quest.",
    ),
  }),
  audio("choice.confirm", "Confirm a selection", {
    lorcana: example(
      lorcana("pre-game"),
      "Opening choice",
      "Starting player",
      "Choose the first player or confirm the mulligan.",
    ),
  }),
  audio("effect.counter", "Counter an effect"),
  audio("relation.change", "Attach one card to another", {
    cyberpunk: example(
      cyber("retailGearLegendBench"),
      "Attach Gear",
      "Gear and a legal host",
      "Play Gear and select a host.",
    ),
  }),
  audio("phase.change", "Announce a new phase", {
    "flesh-and-blood": example(
      fab("dual-target-open"),
      "Combat step",
      "Snatch",
      "Advance the attack to the next combat step.",
    ),
    riftbound: example(
      manual("battlefield_conquer_confirm"),
      "Conquer",
      "Battlefield",
      "Press Q for Conquer and confirm the choice.",
    ),
  }),
  audio("turn.change", "Announce the next turn", {
    cyberpunk: example(
      cyber("openingMain"),
      "Hand off the turn",
      "Active seat",
      "End the current turn.",
    ),
    "flesh-and-blood": example(
      fabTurn,
      "Turn banner",
      "Bravo · Rhinar",
      "End the turn and finish the private choices.",
    ),
    gundam: example(
      gundam("multi-turn-demo"),
      "Turn cycle",
      "Active seat",
      "Pass to the opposing seat.",
    ),
    riftbound: example(manual("end_turn"), "End a turn", "Active seat", "Pass the turn."),
  }),
  audio("random.die", "Roll a die", {
    riftbound: example(manual("roll_die"), "Die roll", "d6", "Hold Shift+R and choose the d6."),
  }),
  audio("random.coin", "Toss a coin", {
    "grand-archive": example(
      archive("opening-preview"),
      "Turn-order toss",
      "Opening coin",
      "Listen for contact when the coin lands.",
    ),
  }),
  audio("game.win", "Win a match"),
  audio("game.loss", "Lose a match"),
];

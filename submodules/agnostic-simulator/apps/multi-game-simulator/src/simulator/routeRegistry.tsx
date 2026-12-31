import { Fragment, Suspense, lazy, type ComponentType, type ReactNode } from "react";
import { useLocation, useParams } from "react-router";
import type { GameSlug } from "@tcg/simulator-contract";

import type { SimulatorRouteKind } from "./routeData";
import { CyberpunkMatchLoading } from "../routes/CyberpunkMatchLoading";

type PageComponent = ComponentType;
type ProviderComponent = ComponentType<{ children: ReactNode }>;

function lazyPage(loader: () => Promise<{ default: PageComponent }>): PageComponent {
  return lazy(loader);
}

function lazyProvider(
  loader: () => Promise<{ default: ProviderComponent }>,
  fallback?: (pathname: string) => ReactNode,
): ProviderComponent {
  const Provider = lazy(loader);
  return function SuspendedProvider({ children }: { children: ReactNode }) {
    const { pathname } = useLocation();
    return (
      <Suspense fallback={fallback?.(pathname) ?? null}>
        <Provider>{children}</Provider>
      </Suspense>
    );
  };
}

const CyberpunkSimulatorProviders = lazyProvider(
  async () => {
    const module = await import("../games/cyberpunk/App");
    return { default: module.CyberpunkSimulatorProviders };
  },
  (pathname) =>
    /^\/cyberpunk\/simulator\/matches\/[^/]+\/games\/[^/]+\/?$/.test(pathname) ? (
      <CyberpunkMatchLoading />
    ) : null,
);
const CyberpunkDeckDetailPage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/Decks.page");
  return { default: module.DeckDetailPage };
});
const CyberpunkDecksPage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/Decks.page");
  return { default: module.DecksPage };
});
const CyberpunkLiveMatchPage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/LiveMatch.page");
  return { default: module.LiveMatchPage };
});
const CyberpunkLiveMatchLandingPage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/LiveMatchLanding.page");
  return { default: module.LiveMatchLandingPage };
});
const CyberpunkMatchmakingPage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/Matchmaking.page");
  return { default: module.MatchmakingPage };
});
const CyberpunkPracticeMatchPage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/PracticeMatch.page");
  return { default: module.PracticeMatchPage };
});
const CyberpunkPracticePage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/Practice.page");
  return { default: module.PracticePage };
});
const CyberpunkReplayPage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/Replay.page");
  return { default: module.ReplayPage };
});
const CyberpunkReplayForkPage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/ReplayFork.page");
  return { default: module.ReplayForkPage };
});
const CyberpunkTestFixturePage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/TestFixture.page");
  return { default: module.TestFixturePage };
});
const CyberpunkDemoFixturePage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/DemoFixture.page");
  return { default: module.DemoFixturePage };
});
const CyberpunkTestStatePage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/TestState.page");
  return { default: module.CyberpunkTestStatePage };
});
const CyberpunkTestsPage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/Tests.page");
  return { default: module.TestsPage };
});
const CyberpunkWebviewPracticePage = lazyPage(async () => {
  const module = await import("../games/cyberpunk/pages/WebviewPractice.page");
  return { default: module.WebviewPracticePage };
});

const GundamSimulatorProviders = lazyProvider(async () => {
  const module = await import("../games/gundam/App");
  return { default: module.GundamSimulatorProviders };
});
const GundamBotBenchUiPage = lazyPage(async () => {
  const module = await import("../games/gundam/pages/BotBenchUi.page");
  return { default: module.BotBenchUiPage };
});
const GundamBotVsBotPage = lazyPage(async () => {
  const module = await import("../games/gundam/pages/BotVsBot.page");
  return { default: module.BotVsBotPage };
});
const GundamFixtureIndexPage = lazyPage(async () => {
  const module = await import("../games/gundam/pages/FixtureRoutes.page");
  return { default: module.GundamFixtureIndexPage };
});
const GundamLiveMatchLandingPage = lazyPage(async () => {
  const module = await import("../games/gundam/pages/LiveMatchLanding.page");
  return { default: module.LiveMatchLandingPage };
});
const GundamLiveMatchPage = lazyPage(async () => {
  const module = await import("../games/gundam/pages/LiveMatch.page");
  return { default: module.LiveMatchPage };
});
const GundamPracticePage = lazyPage(async () => {
  const module = await import("../games/gundam/pages/Practice.page");
  return { default: module.PracticePage };
});
const GundamReplayPage = lazyPage(async () => {
  const module = await import("../games/gundam/pages/Replay.page");
  return { default: module.ReplayPage };
});
const GundamReplayForkPage = lazyPage(async () => {
  const module = await import("../games/gundam/pages/ReplayFork.page");
  return { default: module.ReplayForkPage };
});
const GundamTestStatePage = lazyPage(async () => {
  const module = await import("../games/gundam/pages/TestState.page");
  return { default: module.GundamTestStatePage };
});
const GundamVsAiPage = lazyPage(async () => {
  const module = await import("../games/gundam/pages/VsAi.page");
  return { default: module.VsAiPage };
});

const OnePieceSimulatorProviders = lazyProvider(async () => {
  const module = await import("../games/one-piece/App");
  return { default: module.OnePieceSimulatorProviders };
});
const AlphaClashSimulatorProviders = lazyProvider(async () => {
  const module = await import("../games/alpha-clash/App");
  return { default: module.AlphaClashSimulatorProviders };
});
const NarutoSimulatorProviders = lazyProvider(async () => {
  const module = await import("../games/naruto/App");
  return { default: module.NarutoSimulatorProviders };
});
const FleshAndBloodSimulatorProviders = lazyProvider(async () => {
  const module = await import("../games/flesh-and-blood/App");
  return { default: module.FleshAndBloodSimulatorProviders };
});
const GrandArchiveSimulatorProviders = lazyProvider(async () => {
  const module = await import("../games/grand-archive/App");
  return { default: module.GrandArchiveSimulatorProviders };
});
const GrandArchivePracticePage = lazyPage(async () => {
  const module = await import("../games/grand-archive/Practice.page");
  return { default: module.GrandArchivePracticePage };
});
const GrandArchiveHomePage = lazyPage(async () => {
  const module = await import("../games/grand-archive/Home.page");
  return { default: module.GrandArchiveHomePage };
});
const GrandArchiveFixturesPage = lazyPage(async () => {
  const module = await import("../games/grand-archive/Fixtures.page");
  return { default: module.GrandArchiveFixturesPage };
});
const GrandArchiveLiveMatchPage = lazyPage(async () => {
  const module = await import("../games/grand-archive/LiveMatch.page");
  return { default: module.GrandArchiveLiveMatchPage };
});
const GrandArchiveLiveMatchLandingPage = lazyPage(async () => {
  const module = await import("../games/grand-archive/LiveMatchLanding.page");
  return { default: module.GrandArchiveLiveMatchLandingPage };
});
const FleshAndBloodPracticePage = lazyPage(async () => {
  const module = await import("../games/flesh-and-blood/Practice.page");
  return { default: module.FleshAndBloodPracticePage };
});
const FleshAndBloodFixtureIndexPage = lazyPage(async () => {
  const module = await import("../games/flesh-and-blood/Fixtures.page");
  return { default: module.FleshAndBloodFixtureIndexPage };
});
const FleshAndBloodLiveMatchPage = lazyPage(async () => {
  const module = await import("../games/flesh-and-blood/LiveMatch.page");
  return { default: module.LiveMatchPage };
});
const FabLiveMatchLandingPage = lazyPage(async () => {
  const module = await import("../games/flesh-and-blood/LiveMatchLanding.page");
  return { default: module.FabLiveMatchLandingPage };
});
const RiftboundSimulatorProviders = lazyProvider(async () => {
  const module = await import("../games/riftbound/App");
  return { default: module.RiftboundSimulatorProviders };
});
const RiftboundLiveMatchLandingPage = lazyPage(async () => {
  const module = await import("../games/riftbound/LiveMatchLanding.page");
  return { default: module.RiftboundLiveMatchLandingPage };
});
const RiftboundLiveMatchPage = lazyPage(async () => {
  const module = await import("../games/riftbound/LiveMatch.page");
  return { default: module.RiftboundLiveMatchPage };
});
const RiftboundReplayPage = lazyPage(async () => {
  const module = await import("../games/riftbound/Replay.page");
  return { default: module.RiftboundReplayPage };
});
const RiftboundHostedFixturePage = lazyPage(async () => {
  const module = await import("../games/riftbound/HostedAutomatedFixture.page");
  return { default: module.RiftboundHostedAutomatedFixturePage };
});
const RiftboundBaronFixturePage = lazyPage(async () => {
  const module = await import("../games/riftbound/BaronFixture.page");
  return { default: module.BaronFixturePage };
});
const RiftboundManualFixturePage = lazyPage(async () => {
  const module = await import("../games/riftbound/ManualFixtures.page");
  return { default: module.RiftboundManualFixturesPage };
});
const RiftboundDecisionScenesFixturePage = lazyPage(async () => {
  const module = await import("../games/riftbound/DecisionScenesFixture.page");
  return { default: module.DecisionScenesFixturePage };
});
const RiftboundMovePlanFixturePage = lazyPage(async () => {
  const module = await import("../games/riftbound/MovePlanFixture.page");
  return { default: module.MovePlanFixturePage };
});
const RiftboundTokenArtworkFixturePage = lazyPage(async () => {
  const module = await import("../games/riftbound/TokenArtworkFixture.page");
  return { default: module.TokenArtworkFixturePage };
});
const RiftboundPromptCatalog = lazyPage(async () => {
  const { PromptCatalogFixturePage } = await import("../games/riftbound/PromptCatalogFixture.page");
  return { default: () => <PromptCatalogFixturePage practicePath="../practice" /> };
});
const RiftboundIdentityPreview = lazyPage(async () => ({
  default: (await import("../games/riftbound/IdentityFixture.page")).IdentityFixturePage,
}));
const RiftboundMightPreview = lazyPage(async () => ({
  default: (await import("../games/riftbound/MightFixture.page")).MightFixturePage,
}));
const RiftboundShowdownPreview = lazyPage(async () => ({
  default: (await import("../games/riftbound/ShowdownFixture.page")).ShowdownFixturePage,
}));
const RiftboundHostedPresentationPreview = lazyPage(async () => ({
  default: (await import("../games/riftbound/HostedPresentationFixture.page"))
    .HostedPresentationFixturePage,
}));
const RiftboundPlaymatPreview = lazyPage(async () => ({
  default: (await import("../games/riftbound/Fixtures.page")).RiftboundFixturesPage,
}));
const RiftboundMatchPagePreview = lazyPage(() => import("../games/riftbound/fixtures/MatchPages"));
function RiftboundFixturesPage() {
  const { fixtureId } = useParams();
  const { search } = useLocation();
  const fixture = new URLSearchParams(search).get("fixture");
  if (fixtureId === "prompts" && (!fixture || fixture === "prompts"))
    return <RiftboundPromptCatalog />;
  if (fixture === "match-pages") return <RiftboundMatchPagePreview key={search} />;
  if (fixture === "identity") return <RiftboundIdentityPreview />;
  if (fixture === "might") return <RiftboundMightPreview />;
  if (fixture === "showdown") return <RiftboundShowdownPreview />;
  if (fixture === "hosted-presentation") return <RiftboundHostedPresentationPreview />;
  if (fixture === "playmat" || fixture === "card-states") return <RiftboundPlaymatPreview />;
  if (fixture === "tokens") return <RiftboundTokenArtworkFixturePage />;
  return fixture === "hosted-automated" || fixture === "projected-opening" ? (
    <RiftboundHostedFixturePage />
  ) : fixture === "baron" ? (
    <RiftboundBaronFixturePage />
  ) : fixture === "decision-scenes" || fixture === "scenes" ? (
    <RiftboundDecisionScenesFixturePage />
  ) : fixture === "move-plan" ? (
    <RiftboundMovePlanFixturePage />
  ) : (
    <RiftboundManualFixturePage />
  );
}

const OnePiecePracticePage = lazy(async () => {
  const module = await import("../games/one-piece/pages/Practice.page");
  return { default: module.OnePiecePracticePage };
});
const AlphaClashPracticePage = lazy(async () => {
  const module = await import("../games/alpha-clash/pages/Practice.page");
  return { default: module.AlphaClashPracticePage };
});
const AlphaClashHomePage = lazy(async () => {
  const module = await import("../games/alpha-clash/pages/Home.page");
  return { default: module.AlphaClashHomePage };
});
const AlphaClashLiveMatchPage = lazy(async () => {
  const module = await import("../games/alpha-clash/pages/LiveMatch.page");
  return { default: module.AlphaClashLiveMatchPage };
});
const AlphaClashFixtureIndexPage = lazy(async () => {
  const module = await import("../games/alpha-clash/pages/FixtureRoutes.page");
  return { default: module.AlphaClashFixtureIndexPage };
});
const AlphaClashFixturePage = lazy(async () => {
  const module = await import("../games/alpha-clash/pages/FixtureRoutes.page");
  return { default: module.AlphaClashFixturePage };
});
const AlphaClashLiveMatchLandingPage = lazy(async () => {
  const module = await import("../games/alpha-clash/pages/LiveMatchLanding.page");
  return { default: module.AlphaClashLiveMatchLandingPage };
});
const OnePieceFixtureIndexPage = lazy(async () => {
  const module = await import("../games/one-piece/pages/FixtureRoutes.page");
  return { default: module.OnePieceFixtureIndexPage };
});
const OnePieceFixturePage = lazy(async () => {
  const module = await import("../games/one-piece/pages/FixtureRoutes.page");
  return { default: module.OnePieceFixturePage };
});
const OnePieceTestStatePage = lazy(async () => {
  const module = await import("../games/one-piece/pages/TestState.page");
  return { default: module.OnePieceTestStatePage };
});
const NarutoPracticePage = lazy(async () => {
  const module = await import("../games/naruto/pages/Practice.page");
  return { default: module.NarutoPracticePage };
});
const NarutoFixtureIndexPage = lazy(async () => {
  const module = await import("../games/naruto/pages/FixtureRoutes.page");
  return { default: module.NarutoFixtureIndexPage };
});
const NarutoFixturePage = lazy(async () => {
  const module = await import("../games/naruto/pages/FixtureRoutes.page");
  return { default: module.NarutoFixturePage };
});
const NarutoTestStatePage = lazy(async () => {
  const module = await import("../games/naruto/pages/TestState.page");
  return { default: module.NarutoTestStatePage };
});
const NarutoLiveMatchPage = lazy(async () => {
  const module = await import("../games/naruto/pages/LiveMatch.page");
  return { default: module.NarutoLiveMatchPage };
});
const NarutoLiveMatchLandingPage = lazy(async () => {
  const module = await import("../games/naruto/pages/LiveMatchLanding.page");
  return { default: module.NarutoLiveMatchLandingPage };
});
const TesterHubPage = lazy(async () => {
  const module = await import("./testingHub");
  return { default: module.TesterHubPage };
});

function testerHubPage(
  game: Exclude<RegisteredRouteGame, "grand-archive" | "alpha-clash" | "lorcana">,
): PageComponent {
  return function GameTesterHubPage() {
    return <TesterHubPage game={game} />;
  };
}

interface SimulatorRouteRegistration {
  Providers: ProviderComponent;
  pages: Partial<Record<SimulatorRouteKind, PageComponent>>;
}

function withSuspense(Page: PageComponent): PageComponent {
  return function SuspendedRoutePage() {
    return (
      <Suspense fallback={null}>
        <Page />
      </Suspense>
    );
  };
}

const onePiecePractice = withSuspense(OnePiecePracticePage);
const onePieceFixtures = withSuspense(OnePieceFixtureIndexPage);
const onePieceFixture = withSuspense(OnePieceFixturePage);
const onePieceTestState = withSuspense(OnePieceTestStatePage);
const narutoPractice = withSuspense(NarutoPracticePage);
const narutoFixtures = withSuspense(NarutoFixtureIndexPage);
const narutoFixture = withSuspense(NarutoFixturePage);
const narutoTestState = withSuspense(NarutoTestStatePage);
const narutoLiveMatch = withSuspense(NarutoLiveMatchPage);
const narutoLiveMatchLanding = withSuspense(NarutoLiveMatchLandingPage);
const lorcanaFixtures = withSuspense(lazyPage(() => import("../games/lorcana/Fixture.page")));
const lorcanaPractice = withSuspense(lazyPage(() => import("../games/lorcana/Practice.page")));

type RegisteredRouteGame =
  | "lorcana"
  | "one-piece"
  | "alpha-clash"
  | "gundam"
  | "cyberpunk"
  | "riftbound"
  | "flesh-and-blood"
  | "grand-archive"
  | "naruto";

const ROUTE_REGISTRY: Record<RegisteredRouteGame, SimulatorRouteRegistration> = {
  lorcana: {
    Providers: Fragment,
    pages: {
      "live-match": withSuspense(lazyPage(() => import("../games/lorcana/LiveMatch.page"))),
      "match-landing": withSuspense(lazyPage(() => import("../games/lorcana/LiveMatch.page"))),
      replay: withSuspense(lazyPage(() => import("../games/lorcana/Replay.page"))),
      "replay-fork": withSuspense(lazyPage(() => import("../games/lorcana/ReplayFork.page"))),
      "bot-vs-bot": withSuspense(lazyPage(() => import("../games/lorcana/BotSetup.page"))),
      "practice-vs-ai": lorcanaPractice,
      "play-practice": lorcanaPractice,
      tests: lorcanaFixtures,
      "test-fixture": lorcanaFixtures,
    },
  },
  "grand-archive": {
    Providers: GrandArchiveSimulatorProviders,
    pages: {
      "game-index": withSuspense(GrandArchiveHomePage),
      "play-practice": withSuspense(GrandArchivePracticePage),
      "practice-vs-ai": withSuspense(GrandArchivePracticePage),
      tests: withSuspense(GrandArchiveFixturesPage),
      "test-fixture": withSuspense(GrandArchiveFixturesPage),
      "live-match": withSuspense(GrandArchiveLiveMatchPage),
      "match-landing": withSuspense(GrandArchiveLiveMatchLandingPage),
    },
  },
  "flesh-and-blood": {
    Providers: FleshAndBloodSimulatorProviders,
    pages: {
      replay: lazyPage(async () => {
        const module = await import("../games/flesh-and-blood/Replay.page");
        return { default: module.FabReplayPage };
      }),
      "replay-fork": lazyPage(async () => {
        const module = await import("../games/flesh-and-blood/ReplayFork.page");
        return { default: module.FabReplayForkPage };
      }),
      "game-index": withSuspense(testerHubPage("flesh-and-blood")),
      // Real player local-play surface (also used for fixtures).
      "play-practice": withSuspense(FleshAndBloodPracticePage),
      "practice-vs-ai": withSuspense(FleshAndBloodPracticePage),
      // Catalog helper only — discovery, not the play surface.
      tests: withSuspense(FleshAndBloodFixtureIndexPage),
      // Same component as practice (Gundam VsAi / Cyberpunk BoardShared pattern).
      "test-fixture": withSuspense(FleshAndBloodPracticePage),
      "live-match": withSuspense(FleshAndBloodLiveMatchPage),
      "match-landing": FabLiveMatchLandingPage,
    },
  },
  riftbound: {
    Providers: RiftboundSimulatorProviders,
    pages: {
      "practice-vs-ai": withSuspense(
        lazyPage(async () => {
          const module = await import("../games/riftbound/PracticeMode.page");
          return { default: module.RiftboundPracticeModePage };
        }),
      ),
      "game-index": withSuspense(testerHubPage("riftbound")),
      tests: RiftboundFixturesPage,
      "test-fixture": withSuspense(RiftboundFixturesPage),
      "match-landing": RiftboundLiveMatchLandingPage,
      "live-match": RiftboundLiveMatchPage,
      replay: RiftboundReplayPage,
    },
  },
  "alpha-clash": {
    Providers: AlphaClashSimulatorProviders,
    pages: {
      "game-index": withSuspense(AlphaClashHomePage),
      tests: withSuspense(AlphaClashFixtureIndexPage),
      "test-fixture": withSuspense(AlphaClashFixturePage),
      "play-practice": withSuspense(AlphaClashPracticePage),
      "practice-vs-ai": withSuspense(AlphaClashPracticePage),
      "match-landing": withSuspense(AlphaClashLiveMatchLandingPage),
      "live-match": withSuspense(AlphaClashLiveMatchPage),
    },
  },
  "one-piece": {
    Providers: OnePieceSimulatorProviders,
    pages: {
      "game-index": withSuspense(testerHubPage("one-piece")),
      "play-practice": onePiecePractice,
      "practice-vs-ai": onePiecePractice,
      tests: onePieceFixtures,
      "test-engine-state": onePieceTestState,
      "test-fixture": onePieceFixture,
    },
  },
  gundam: {
    Providers: GundamSimulatorProviders,
    pages: {
      "game-index": withSuspense(testerHubPage("gundam")),
      "play-practice": GundamPracticePage,
      "practice-vs-ai": GundamPracticePage,
      tests: GundamFixtureIndexPage,
      "test-engine-state": GundamTestStatePage,
      "test-fixture": GundamVsAiPage,
      "match-landing": GundamLiveMatchLandingPage,
      "live-match": GundamLiveMatchPage,
      replay: GundamReplayPage,
      "replay-fork": GundamReplayForkPage,
      "vs-ai": GundamVsAiPage,
      "bot-vs-bot": GundamBotVsBotPage,
      "bot-bench-ui": GundamBotBenchUiPage,
    },
  },
  cyberpunk: {
    Providers: CyberpunkSimulatorProviders,
    pages: {
      "game-index": withSuspense(testerHubPage("cyberpunk")),
      "play-practice": CyberpunkWebviewPracticePage,
      "practice-vs-ai": CyberpunkPracticePage,
      tests: CyberpunkTestsPage,
      "test-engine-state": CyberpunkTestStatePage,
      "test-demo": CyberpunkDemoFixturePage,
      "test-fixture": CyberpunkTestFixturePage,
      "match-landing": CyberpunkLiveMatchLandingPage,
      "live-match": CyberpunkLiveMatchPage,
      replay: CyberpunkReplayPage,
      "replay-fork": CyberpunkReplayForkPage,
      matchmaking: CyberpunkMatchmakingPage,
      decks: CyberpunkDecksPage,
      "deck-detail": CyberpunkDeckDetailPage,
      "practice-match": CyberpunkPracticeMatchPage,
      "vs-ai": CyberpunkPracticePage,
    },
  },
  naruto: {
    Providers: NarutoSimulatorProviders,
    pages: {
      "game-index": withSuspense(testerHubPage("naruto")),
      "play-practice": narutoPractice,
      "practice-vs-ai": narutoPractice,
      tests: narutoFixtures,
      "test-engine-state": narutoTestState,
      "test-fixture": narutoFixture,
      "match-landing": narutoLiveMatchLanding,
      "live-match": narutoLiveMatch,
    },
  },
};

export interface ResolvedSimulatorRoute {
  Providers: ProviderComponent;
  Page: PageComponent;
}

export function resolveSimulatorRoute(
  gameSlug: GameSlug | null,
  routeKind: SimulatorRouteKind,
): ResolvedSimulatorRoute | null {
  if (!gameSlug) {
    return null;
  }
  const registration = isRegisteredRouteGame(gameSlug) ? ROUTE_REGISTRY[gameSlug] : undefined;
  const Page = registration?.pages[routeKind];
  if (!registration || !Page) {
    return null;
  }
  return { Providers: registration.Providers, Page };
}

function isRegisteredRouteGame(gameSlug: GameSlug): gameSlug is RegisteredRouteGame {
  return gameSlug in ROUTE_REGISTRY;
}

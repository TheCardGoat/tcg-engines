import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import { createColorSchemeStorage } from "../src/simulator/settings/color-scheme-storage";
import "@mantine/core/styles.css";
import "../src/app.css";
import "@tcg/simulator-ui/styles/theme.css";
import { SimulatorSettingsProvider } from "../src/simulator/settings/SimulatorSettingsProvider";
import { SimulatorAudioProvider } from "../src/simulator/audio";
import { RiftboundSimulatorProviders } from "../src/games/riftbound/App";
import { BrowserRouter } from "react-router";
import { RiftboundPracticeModePage } from "../src/games/riftbound/PracticeMode.page";

import { ActionRecipePreview } from "../src/components/animation-fixtures/ActionRecipePreview";

const PromptCatalog = lazy(() =>
  import("../src/games/riftbound/PromptCatalogFixture.page").then((m) => ({
    default: m.PromptCatalogFixturePage,
  })),
);
const ProjectedOpening = lazy(() =>
  import("../src/games/riftbound/HostedAutomatedFixture.page").then((m) => ({
    default: m.RiftboundHostedAutomatedFixturePage,
  })),
);
const ManualFixtures = lazy(() =>
  import("../src/games/riftbound/ManualFixtures.page").then((m) => ({
    default: m.RiftboundManualFixturesPage,
  })),
);

const colorSchemeManager = createColorSchemeStorage();

const BaronFixture = lazy(() =>
  import("../src/games/riftbound/BaronFixture.page").then((m) => ({ default: m.BaronFixturePage })),
);
const ScenesFixture = lazy(() =>
  import("../src/games/riftbound/DecisionScenesFixture.page").then((m) => ({
    default: m.DecisionScenesFixturePage,
  })),
);
const HostedPresentationFixture = lazy(() =>
  import("../src/games/riftbound/HostedPresentationFixture.page").then((m) => ({
    default: m.HostedPresentationFixturePage,
  })),
);
const hostedPresentationFixture =
  new URLSearchParams(window.location.search).get("fixture") === "hosted-presentation";
const actionsFixture = new URLSearchParams(window.location.search).get("fixture") === "actions";
const InteractionFixture = lazy(() =>
  import("../src/games/riftbound/RiftboundInteractionInventory").then((m) => ({
    default: m.RiftboundInteractionInventory,
  })),
);
const IdentityFixture = lazy(() =>
  import("../src/games/riftbound/IdentityFixture.page").then((m) => ({
    default: m.IdentityFixturePage,
  })),
);
const TokenArtworkFixture = lazy(() =>
  import("../src/games/riftbound/TokenArtworkFixture.page").then((m) => ({
    default: m.TokenArtworkFixturePage,
  })),
);
const MightFixture = lazy(() =>
  import("../src/games/riftbound/MightFixture.page").then((m) => ({ default: m.MightFixturePage })),
);
const ShowdownFixture = lazy(() =>
  import("../src/games/riftbound/ShowdownFixture.page").then((m) => ({
    default: m.ShowdownFixturePage,
  })),
);
const params = new URLSearchParams(window.location.search);
const interactionFixture = params.get("fixture") === "interactions";
const scenesFixture = new URLSearchParams(window.location.search).get("fixture") === "scenes";
const baronFixture = new URLSearchParams(window.location.search).get("fixture") === "baron";
const root = document.getElementById("root");
if (!root) throw new Error("Missing bot preview root");
const previewRoot = createRoot(root);
if (import.meta.hot) import.meta.hot.dispose(() => previewRoot.unmount());
previewRoot.render(
  <MantineProvider defaultColorScheme="dark" colorSchemeManager={colorSchemeManager}>
    <SimulatorSettingsProvider>
      <SimulatorAudioProvider>
        <RiftboundSimulatorProviders>
          <BrowserRouter>
            <Suspense fallback={<p>Loading practice…</p>}>
              {params.get("fixture") === "tokens" ? (
                <TokenArtworkFixture />
              ) : params.get("fixture") === "projected-opening" ? (
                <ProjectedOpening />
              ) : params.get("fixture") === "prompts" ? (
                <PromptCatalog />
              ) : params.get("fixture") === "manual" ? (
                <ManualFixtures />
              ) : params.get("fixture") === "identity" ? (
                <IdentityFixture />
              ) : params.get("fixture") === "might" ? (
                <MightFixture />
              ) : params.get("fixture") === "showdown" ? (
                <ShowdownFixture />
              ) : hostedPresentationFixture ? (
                <HostedPresentationFixture />
              ) : actionsFixture ? (
                <ActionRecipePreview />
              ) : interactionFixture ? (
                <InteractionFixture scenario={params.get("scenario") ?? "priority"} />
              ) : scenesFixture ? (
                <ScenesFixture />
              ) : baronFixture ? (
                <BaronFixture />
              ) : (
                <RiftboundPracticeModePage />
              )}
            </Suspense>
          </BrowserRouter>
        </RiftboundSimulatorProviders>
      </SimulatorAudioProvider>
    </SimulatorSettingsProvider>
  </MantineProvider>,
);

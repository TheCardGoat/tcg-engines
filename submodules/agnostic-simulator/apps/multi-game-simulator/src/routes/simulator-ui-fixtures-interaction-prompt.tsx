import "@mantine/core/styles.css";
import { useLocation } from "react-router";
import { PresentationSettingsProvider } from "@tcg/simulator-presentation/settings";
import { normalizeAnimationSpeed } from "../simulator/settings/simulator-settings";
import { MantineProvider } from "@mantine/core";

import InteractionPromptFixturesPage from "../components/InteractionPromptFixturesPage";

export default function SimulatorUiFixturesInteractionPromptRoute() {
  const speed = normalizeAnimationSpeed(new URLSearchParams(useLocation().search).get("speed"));
  return (
    <MantineProvider defaultColorScheme="dark">
      <PresentationSettingsProvider speed={speed}>
        <InteractionPromptFixturesPage />
      </PresentationSettingsProvider>
    </MantineProvider>
  );
}

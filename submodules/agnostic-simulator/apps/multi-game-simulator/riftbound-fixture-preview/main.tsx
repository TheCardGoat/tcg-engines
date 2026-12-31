import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import "@mantine/core/styles.css";
import "../src/app.css";
import "@tcg/simulator-ui/styles/theme.css";
import { SimulatorSettingsProvider } from "../src/simulator/settings/SimulatorSettingsProvider";
import { SimulatorAudioProvider } from "../src/simulator/audio";
import { RiftboundSimulatorProviders } from "../src/games/riftbound/App";
import { RiftboundManualFixturesPage } from "../src/games/riftbound/ManualFixtures.page";

const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  <MantineProvider defaultColorScheme="dark">
    <SimulatorSettingsProvider>
      <SimulatorAudioProvider>
        <RiftboundSimulatorProviders>
          <RiftboundManualFixturesPage />
        </RiftboundSimulatorProviders>
      </SimulatorAudioProvider>
    </SimulatorSettingsProvider>
  </MantineProvider>,
);

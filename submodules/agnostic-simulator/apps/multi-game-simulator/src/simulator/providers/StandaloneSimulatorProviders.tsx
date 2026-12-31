import type { ReactNode } from "react";
import { SimulatorAudioProvider } from "../audio";
import { SimulatorSettingsProvider } from "../settings/SimulatorSettingsProvider";

/** Standalone boards use the same presentation preferences as registered routes. */
export function StandaloneSimulatorProviders({ children }: { children: ReactNode }) {
  return (
    <SimulatorSettingsProvider>
      <SimulatorAudioProvider>{children}</SimulatorAudioProvider>
    </SimulatorSettingsProvider>
  );
}

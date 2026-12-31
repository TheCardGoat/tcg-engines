import { PhoneChainPages } from "./RiftboundPhoneChain";
import { SimulatorEntityVisualProvider } from "@tcg/simulator-ui";
import { RiftboundEntityVisual } from "./RiftboundCardFace";
import { useEffect, type ReactNode } from "react";
import { registerSimulatorSoundAssets } from "@tcg/simulator-presentation/audio/sound-service";
import {
  RIFTBOUND_SOUND_ASSETS,
  RIFTBOUND_SOUND_GAINS,
  RIFTBOUND_SOUND_VARIANTS,
} from "./riftbound-audio";

export function RiftboundSimulatorProviders({ children }: { children: ReactNode }) {
  // The global pack can contain a saved electronic preset from another game.
  // Riftbound owns its recordings; cleanup restores other games' pack selection.
  useEffect(
    () =>
      registerSimulatorSoundAssets(
        RIFTBOUND_SOUND_ASSETS,
        RIFTBOUND_SOUND_GAINS,
        RIFTBOUND_SOUND_VARIANTS,
      ),
    [],
  );
  return (
    <SimulatorEntityVisualProvider renderer={RiftboundEntityVisual}>
      <PhoneChainPages>
        <div data-game="riftbound">{children}</div>
      </PhoneChainPages>
    </SimulatorEntityVisualProvider>
  );
}

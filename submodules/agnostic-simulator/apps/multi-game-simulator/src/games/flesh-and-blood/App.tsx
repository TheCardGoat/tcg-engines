import { useEffect, useState, type ReactNode } from "react";

import { SimulatorEntityVisualProvider } from "@tcg/simulator-ui";
import { FabTabletopCardFace } from "./FabBoardCardFace";
import { FabAutomationSettingsProvider } from "./fab-automation-settings";
import { FabRoutePresentationCatalog } from "./FabPresentationCatalog";
import "./flesh-and-blood.css";
import "./flesh-and-blood-board-layout.css";

export function FleshAndBloodSimulatorProviders({ children }: { children: ReactNode }) {
  return (
    <FabRoutePresentationCatalog>
      <FabSimulatorSurface>{children}</FabSimulatorSurface>
    </FabRoutePresentationCatalog>
  );
}

function FabSimulatorSurface({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
    document.body.classList.add("fab-simulator-active");
    return () => {
      document.body.classList.remove("fab-simulator-active");
    };
  }, []);

  return (
    <div
      className="fab-simulator-root"
      data-game="flesh-and-blood"
      data-fab-hydrated={hydrated ? "true" : "false"}
    >
      <SimulatorEntityVisualProvider renderer={FabTabletopCardFace}>
        <FabAutomationSettingsProvider>{children}</FabAutomationSettingsProvider>
      </SimulatorEntityVisualProvider>
    </div>
  );
}

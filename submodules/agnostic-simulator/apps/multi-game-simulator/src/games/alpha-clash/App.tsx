import { AlphaClashEntityVisual } from "./AlphaClashCardFace";
import { selectionVariables } from "@tcg/simulator-presentation/selection";
import "@mantine/core/styles.css";

import { useEffect, type ReactNode } from "react";
import { MantineProvider } from "@mantine/core";
import { SimulatorEntityVisualProvider } from "@tcg/simulator-ui";

export interface AlphaClashSimulatorProvidersProps {
  children: ReactNode;
}

export function AlphaClashSimulatorProviders({ children }: AlphaClashSimulatorProvidersProps) {
  useEffect(() => {
    document.body.classList.add("alpha-clash-active");
    return () => {
      document.body.classList.remove("alpha-clash-active");
    };
  }, []);

  return (
    <MantineProvider defaultColorScheme="light">
      <SimulatorEntityVisualProvider renderer={AlphaClashEntityVisual}>
        <div className="alpha-clash-root" style={selectionVariables}>
          {children}
        </div>
      </SimulatorEntityVisualProvider>
    </MantineProvider>
  );
}

export default AlphaClashSimulatorProviders;

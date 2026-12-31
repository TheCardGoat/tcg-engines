import { useEffect, type ReactNode } from "react";
import { SimulatorEntityVisualProvider } from "@tcg/simulator-ui";
import { GundamSimulatorEntityVisual } from "./src/animation/gundamAnimationVisual";
import { Router } from "./Router";

export interface GundamSimulatorAppProps {
  basename?: string;
}

export interface GundamSimulatorProvidersProps {
  children: ReactNode;
}

export function GundamSimulatorProviders({ children }: GundamSimulatorProvidersProps) {
  useEffect(() => {
    void import("./src/index.css");
    document.body.classList.add("gundam-simulator-active");

    return () => {
      document.body.classList.remove("gundam-simulator-active");
    };
  }, []);

  return (
    <SimulatorEntityVisualProvider renderer={GundamSimulatorEntityVisual}>
      <div className="gundam-simulator-root">{children}</div>
    </SimulatorEntityVisualProvider>
  );
}

export function GundamSimulatorApp({ basename }: GundamSimulatorAppProps) {
  return (
    <GundamSimulatorProviders>
      <Router basename={basename} />
    </GundamSimulatorProviders>
  );
}

export default GundamSimulatorApp;

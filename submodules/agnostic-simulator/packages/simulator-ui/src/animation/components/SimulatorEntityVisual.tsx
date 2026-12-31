import type { SimulatorEntity } from "@tcg/simulator-contract";
import type { ComponentType, ReactNode } from "react";
import { CardFace } from "../../components/CardFace";
import { projectSimulatorEntityForFace } from "../../components/entity-visibility";
import {
  SimulatorEntityVisualContext,
  useSimulatorEntityRenderer,
  type CardVisualFaceProps,
  type SimulatorEntityVisualProps,
} from "../provider/contexts";

export function SimulatorEntityVisual({
  entity,
  density,
  className,
  presentation,
  faceProps,
}: SimulatorEntityVisualProps) {
  const Renderer = useSimulatorEntityRenderer();
  if (!Renderer) {
    throw new Error(
      "SimulatorEntityVisual must be rendered inside SimulatorEntityVisualProvider or a simulator animation scope.",
    );
  }
  const projected = projectSimulatorEntityForFace(entity);
  return (
    <Renderer
      entity={projected}
      density={density}
      className={className}
      presentation={presentation}
      faceProps={faceProps}
    />
  );
}

/** Shared card surfaces use the active game's face, including when rendered in a portal. */
export function GameCardFace({
  entity,
  ...faceProps
}: CardVisualFaceProps & { entity: SimulatorEntity }) {
  const Renderer = useSimulatorEntityRenderer();
  if (!Renderer) return <CardFace entity={entity} as="div" {...faceProps} />;
  return (
    <Renderer
      entity={projectSimulatorEntityForFace(entity)}
      density={faceProps.density === "full" ? "large" : (faceProps.density ?? "normal")}
      faceProps={{ as: "div", ...faceProps }}
    />
  );
}

export function SimulatorEntityVisualProvider({
  renderer,
  children,
}: {
  readonly renderer: ComponentType<SimulatorEntityVisualProps>;
  readonly children: ReactNode;
}) {
  return (
    <SimulatorEntityVisualContext.Provider value={renderer}>
      {children}
    </SimulatorEntityVisualContext.Provider>
  );
}

export function projectEntityVisual(
  entity: SimulatorEntity,
  face: "public" | "hidden",
): SimulatorEntity {
  return projectSimulatorEntityForFace(entity, face);
}

import type { SimulatorEntity, SimulatorZone } from "@tcg/simulator-contract";

import { CardPile } from "./CardPile";
import type { ZoneCardInput } from "./ZoneCardFace";

export interface CardStackProps extends ZoneCardInput {
  zone: SimulatorZone | undefined;
  entities: SimulatorEntity[];
  entityCount: number;
  label?: string;
  emptyLabel?: string;
  density?: "mini" | "compact";
  className?: string;
  fill?: boolean;
}

export function CardStack({ entities, label, ...props }: CardStackProps) {
  return (
    <CardPile
      {...props}
      layout="stack"
      label={label ?? props.zone?.label ?? "Stack"}
      top={entities[0]}
    />
  );
}

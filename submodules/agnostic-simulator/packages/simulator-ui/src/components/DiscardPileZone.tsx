import type { SimulatorEntity } from "@tcg/simulator-contract";
import { CardPile, type CardPileProps } from "./CardPile";

export interface DiscardPileZoneProps extends Omit<
  CardPileProps,
  "layout" | "top" | "children" | "label"
> {
  entities: SimulatorEntity[];
  label?: string;
}

export function DiscardPileZone({ entities, label, ...props }: DiscardPileZoneProps) {
  return (
    <CardPile
      {...props}
      layout="discard-pile"
      label={label ?? props.zone?.label ?? "Discard"}
      top={entities[0]}
    />
  );
}

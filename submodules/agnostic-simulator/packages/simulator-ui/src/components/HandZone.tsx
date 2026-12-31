import { AnimatedZoneSlot } from "../animation";
import { CardFan, type CardFanProps } from "./CardFan";

export type HandZoneProps = CardFanProps;

/** A hand adds one zone anchor around the fan's individual card anchors. */
export function HandZone({ zone, ariaLabel = "Hand zone", ...props }: HandZoneProps) {
  const contents = <CardFan {...props} ariaLabel={ariaLabel} zone={zone} />;
  return zone ? (
    <AnimatedZoneSlot animationRef={{ kind: "zone", id: zone.id, ownerId: zone.ownerId }}>
      {contents}
    </AnimatedZoneSlot>
  ) : (
    contents
  );
}

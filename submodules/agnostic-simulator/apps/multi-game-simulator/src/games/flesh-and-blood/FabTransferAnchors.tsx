import { AnimatedZoneSlot } from "@tcg/simulator-ui";

/**
 * A resolved link can collapse into history before its cards leave the chain.
 * Keep a fallback at the board center for both players. The transfer driver
 * prefers a card's actual slot while it is visible.
 */
export function FabTransferAnchors({ playerId }: { playerId: string }) {
  return (
    <>
      {(["stack", "combat-chain"] as const).map((zone) => (
        <AnimatedZoneSlot
          key={zone}
          animationRef={{ kind: "zone", id: `${playerId}:${zone}`, ownerId: playerId }}
          className={`fab-animation-${zone}-anchor`}
        >
          <span aria-hidden />
        </AnimatedZoneSlot>
      ))}
    </>
  );
}

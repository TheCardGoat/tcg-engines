import { asCardInstanceId, asPlayerId, buildAnimationScript } from "@tcg/cyberpunk-engine";
import { cyberpunkAnimationScriptToAnimationPlans } from "./sharedEvents";

// A deterministic event trace for the playground. Use the same script builder
// and viewer projection as the game, including its transfer durations and cues.
export function cyberpunkTransferBurst(count: number) {
  const cardId = asCardInstanceId("stress-unit");
  const playerId = asPlayerId("p1");
  const sequence = ["hand", "field", "trash"] as const;
  return Array.from({ length: count }, (_, index) => {
    const fromZone = sequence[index % sequence.length]!;
    const toZone = sequence[(index + 1) % sequence.length]!;
    const version = index + 1;
    const script = buildAnimationScript([
      { type: "cardMoved", cardId, playerId, fromZone, toZone },
    ]);
    const [plan] = cyberpunkAnimationScriptToAnimationPlans(script, {
      viewerSeatId: playerId,
      idPrefix: "stress-" + version,
    });
    if (!plan) throw new Error("Missing transfer plan for update " + version);
    return { state: toZone, version, plan, correlationId: plan.id };
  });
}

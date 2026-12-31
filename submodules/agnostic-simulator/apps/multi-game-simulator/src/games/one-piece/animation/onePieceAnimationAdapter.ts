import {
  AnimationPlanV2Schema,
  type AnimationPlanV2,
  type AnimationRef,
  type AnimationStepV2,
  type AnimationZoneRef,
} from "@tcg/protocol";
import { onePieceStepPresentation } from "@tcg/one-piece-server-adapter/animation";
import type { EngineAnimation, MatchState } from "@tcg/op-engine/practice-st01";
import type { GameAnimationAdapter } from "@tcg/simulator-runtime/animation";

const HUMAN_SEAT = "south";

export const onePieceAnimationAdapter: GameAnimationAdapter<MatchState, EngineAnimation> = {
  toAnimationPlan({ animations, transitionId }) {
    return onePieceAnimationsToAnimationPlan(animations, transitionId);
  },
};

export function onePieceAnimationsToAnimationPlan(
  animations: readonly EngineAnimation[],
  transitionId: string,
): AnimationPlanV2 | null {
  if (animations.length === 0) return null;
  return AnimationPlanV2Schema.parse({
    id: transitionId,
    version: 2,
    steps: animations.map(onePieceAnimationToStep),
  });
}

function onePieceAnimationToStep(
  animation: EngineAnimation,
  index: number,
  animations: readonly EngineAnimation[],
): AnimationStepV2 {
  const stepBase = {
    id: `${animation.id}:step`,
    ...onePieceStepPresentation(animation, index, animations),
  };

  switch (animation.data.kind) {
    case "cardMove":
      return {
        ...stepBase,
        type: "entityTransfer",
        entity: entityRef(animation.data.cardId),
        from: onePieceZoneRef(animation.data.fromOwner, animation.data.fromZone),
        to: onePieceZoneRef(animation.data.toOwner, animation.data.toZone),
        sourceFace: faceFor(animation.data.fromOwner, animation.data.fromZone),
        destinationFace: faceFor(animation.data.toOwner, animation.data.toZone),
      };
    case "attack":
      return {
        ...stepBase,
        type: "combat",
        source: entityRef(animation.data.attackerId),
        target: entityRef(animation.data.targetId),
        reason: "declared",
      };
    case "effect": {
      const source = entityRef(animation.data.sourceInstanceId);
      return {
        ...stepBase,
        type: "effect",
        source,
        targets:
          animation.data.targetIds.length > 0
            ? animation.data.targetIds.map((targetId) => entityRef(targetId))
            : [source],
        label: animation.data.label,
      };
    }
    case "generic": {
      if (
        animation.data.name === "donAttached" &&
        typeof animation.data.params.targetId === "string"
      ) {
        const target = entityRef(animation.data.params.targetId);
        const amount =
          typeof animation.data.params.amount === "number" ? animation.data.params.amount : 1;
        return {
          ...stepBase,
          type: "effect",
          source: target,
          targets: [target],
          label: `DON +${amount}`,
        };
      }
      throw new Error(`Unsupported One Piece animation data: ${animation.data.name}`);
    }
  }
}

function entityRef(id: string): Extract<AnimationRef, { kind: "entity" }> {
  return { kind: "entity", id };
}

function onePieceZoneRef(
  owner: Extract<EngineAnimation["data"], { kind: "cardMove" }>["fromOwner"],
  zone: Extract<EngineAnimation["data"], { kind: "cardMove" }>["fromZone"],
): AnimationZoneRef {
  const ownerId = owner === HUMAN_SEAT ? "player" : "opponent";
  return { kind: "zone", id: `${ownerId}-${onePieceZoneSuffix(zone)}`, ownerId };
}

function faceFor(
  owner: Extract<EngineAnimation["data"], { kind: "cardMove" }>["fromOwner"],
  zone: Extract<EngineAnimation["data"], { kind: "cardMove" }>["fromZone"],
): "public" | "hidden" {
  if (zone === "deck" || zone === "life") return "hidden";
  if (zone === "hand" && owner !== HUMAN_SEAT) return "hidden";
  return "public";
}

function onePieceZoneSuffix(
  zone: Extract<EngineAnimation["data"], { kind: "cardMove" }>["fromZone"],
): string {
  switch (zone) {
    case "leader":
      return "leader";
    case "deck":
      return "deck";
    case "hand":
      return "hand";
    case "life":
      return "life";
    case "character":
      return "characters";
    case "stage":
      return "stage";
    case "trash":
      return "trash";
    case "resolution":
      return "resolution";
  }
}

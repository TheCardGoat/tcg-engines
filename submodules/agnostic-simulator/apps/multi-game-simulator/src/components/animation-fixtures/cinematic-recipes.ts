import { SCENE_RECIPES } from "./scene-recipes";
import type { AnimationPlanV2, AnimationStepV2 } from "@tcg/protocol/animations";
import { CINEMATIC_INVENTORY } from "@tcg/simulator-ui";

const source = { kind: "entity", id: "cinematic-source" } as const;
const target = { kind: "entity", id: "cinematic-target" } as const;
const other = { kind: "entity", id: "cinematic-other" } as const;
const from = { kind: "zone", id: "cinematic-origin" } as const;
const to = { kind: "zone", id: "cinematic-destination" } as const;
const center = { kind: "anchor", id: "simulator:board-center" } as const;

export interface CinematicRecipe {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly description: string;
  readonly steps: readonly AnimationStepV2[];
  readonly renderHost?: boolean;
  readonly initiallyHidden?: boolean;
  readonly moved?: boolean;
  readonly exited?: readonly string[];
  readonly hidden?: boolean;
  readonly enhanced?: boolean;
  readonly rotation?: number;
}

const transfer: AnimationStepV2 = {
  id: "transfer",
  type: "entityTransfer",
  entity: source,
  from,
  to,
  sourceFace: "public",
  destinationFace: "public",
  audioCue: "card.move",
};

export const CINEMATIC_RECIPES: readonly CinematicRecipe[] = [
  {
    id: "move",
    title: "Card transfer",
    category: "Movement",
    description: "Move the source card from the origin to the destination.",
    moved: true,
    steps: [transfer],
  },
  {
    id: "reveal-move",
    title: "Draw and reveal",
    category: "Movement",
    description: "Travel from an anonymous back to a public destination.",
    initiallyHidden: true,
    moved: true,
    steps: [{ ...transfer, sourceFace: "hidden", audioCue: "card.draw" }],
  },
  {
    id: "hide-move",
    title: "Conceal and move",
    category: "Movement",
    description: "Transfer into a hidden destination without retaining its face.",
    moved: true,
    hidden: true,
    steps: [{ ...transfer, destinationFace: "hidden" }],
  },
  {
    id: "copy",
    title: "Copy transfer",
    category: "Movement",
    description: "Keep the source visible while a visual copy travels.",
    steps: [{ ...transfer, sourcePresentation: "copy", destinationPresentation: "overlay" }],
  },
  {
    id: "underlay",
    title: "Attach underneath",
    category: "Movement",
    description: "Land beneath the destination layer.",
    renderHost: true,
    moved: true,
    steps: [{ ...transfer, destinationPresentation: "underlay", audioCue: "card.play" }],
  },
  {
    id: "rotate",
    title: "Rotate in place",
    category: "Card state",
    description: "Rotate the same card by 90 degrees.",
    rotation: 90,
    steps: [
      {
        id: "rotate",
        type: "entityStateChange",
        entity: source,
        at: source,
        change: "orientation",
        sourceFace: "public",
        destinationFace: "public",
        fromRotationDeg: 0,
        toRotationDeg: 90,
        audioCue: "card.exhaust",
      },
    ],
  },
  {
    id: "flip",
    title: "Conceal in place",
    category: "Card state",
    description: "Turn the public face into a hidden back.",
    hidden: true,
    steps: [
      {
        id: "flip",
        type: "entityStateChange",
        entity: source,
        at: source,
        change: "face",
        sourceFace: "public",
        destinationFace: "hidden",
        audioCue: "card.move",
      },
    ],
  },
  {
    id: "appearance",
    title: "Change appearance",
    category: "Card state",
    description: "Apply a new frame to the source card in place.",
    enhanced: true,
    steps: [
      {
        id: "appearance",
        type: "entityStateChange",
        entity: source,
        at: source,
        change: "appearance",
        sourceFace: "public",
        destinationFace: "public",
        audioCue: "status.apply",
      },
    ],
  },
  {
    id: "pulse",
    title: "Local pulse",
    category: "Emphasis",
    description: "Brief feedback at one registered card.",
    steps: [{ id: "pulse", type: "emphasize", at: target, style: "pulse", durationMs: 600 }],
  },
  {
    id: "spotlight",
    title: "Spotlight",
    category: "Emphasis",
    description: "Draw attention to one location.",
    steps: [
      { id: "spotlight", type: "emphasize", at: target, style: "spotlight", durationMs: 900 },
    ],
  },
  {
    id: "connection",
    title: "Effect connection",
    category: "Targeting",
    description: "Trace the link from the source card to target A.",
    steps: [
      {
        id: "connection",
        type: "effect",
        audioCue: "effect.trigger",
        source,
        targets: [target],
        showText: false,
        durationMs: 800,
      },
    ],
  },
  ...CINEMATIC_INVENTORY.map(
    (item): CinematicRecipe => ({
      ...item,
      steps: [
        {
          id: item.id,
          type: "effect",
          cinematic: item.id,
          audioCue: "effect.trigger",
          source,
          targets:
            item.category === "Area" ? [center] : item.id === "chain" ? [target, other] : [target],
          tone: item.category === "Recovery" ? "positive" : "neutral",
          showText: false,
          durationMs: item.durationMs,
        },
      ],
    }),
  ),
  {
    id: "source-reveal",
    title: "Staged source card",
    category: "Emphasis",
    description: "Stage the viewer-safe source while its effect connects.",
    steps: [
      {
        id: "source-reveal",
        type: "effect",
        source,
        targets: [target],
        presentation: "source-card",
        sourceFace: "public",
        label: "Source effect",
        showText: false,
        audioCue: "effect.trigger",
        audioOffsetMs: 264,
        durationMs: 1200,
      },
    ],
  },
  ...(["declared", "blocked", "resolved"] as const).map(
    (reason): CinematicRecipe => ({
      id: reason === "resolved" ? "combat" : "combat-" + reason,
      title: "Combat · " + reason,
      category: "Impact",
      description: "Check the line and impact between the attacker and the defender.",
      steps: [
        {
          id: "combat",
          type: "combat",
          source,
          target,
          reason,
          showText: false,
          durationMs: 1000,
          audioCue:
            reason === "declared"
              ? "combat.start"
              : reason === "blocked"
                ? "combat.block"
                : "combat.hit",
        },
      ],
    }),
  ),
  {
    id: "gain",
    title: "Value gain",
    category: "Recovery",
    description: "A positive value rises at its owner.",
    steps: [
      {
        id: "gain",
        type: "valueDelta",
        subject: target,
        delta: 2,
        fromValue: 3,
        toValue: 5,
        audioCue: "stat.increase",
        tone: "positive",
        durationMs: 800,
      },
    ],
  },
  {
    id: "loss",
    title: "Value loss",
    category: "Impact",
    description: "A negative value rises at its owner.",
    steps: [
      {
        id: "loss",
        type: "valueDelta",
        subject: target,
        delta: -2,
        fromValue: 5,
        toValue: 3,
        audioCue: "stat.decrease",
        tone: "negative",
        durationMs: 800,
      },
    ],
  },
  {
    id: "turn",
    title: "Turn announcement",
    category: "Announcements",
    description: "Announce a turn without moving board entities.",
    steps: [
      {
        id: "turn",
        type: "phaseChange",
        from: "Opponent turn",
        to: "Your turn",
        variant: "turn",
        audioCue: "turn.change",
        turnNumber: 2,
        durationMs: 1000,
      },
    ],
  },
  {
    id: "phase",
    title: "Phase announcement",
    category: "Announcements",
    description: "Announce a phase boundary.",
    steps: [
      {
        id: "phase",
        type: "phaseChange",
        from: "Start",
        to: "Main",
        variant: "phase",
        audioCue: "phase.change",
        durationMs: 800,
      },
    ],
  },
  ...(["shuffle", "die", "coin", "selection"] as const).map(
    (kind): CinematicRecipe => ({
      id: kind,
      title: `Randomization: ${kind}`,
      category: "Announcements",
      description: "Show the fixed result from the fixture.",
      steps: [
        {
          id: kind,
          type: "randomization",
          kind,
          audioCue:
            kind === "die"
              ? "random.die"
              : kind === "coin"
                ? "random.coin"
                : kind === "shuffle"
                  ? "deck.shuffle"
                  : "choice.confirm",
          at: target,
          resultLabel: kind === "die" ? "4" : kind === "coin" ? "Heads" : "Ready",
          durationMs: 900,
        },
      ],
    }),
  ),
  {
    id: "comparison",
    title: "Value comparison",
    category: "Announcements",
    description: "Show two public values and their resolved outcome.",
    steps: [
      {
        id: "comparison",
        type: "comparison",
        title: "Comparison",
        participants: [
          { entity: source, label: "Source", valueLabel: "4", tone: "winner" },
          { entity: target, label: "Target", valueLabel: "2", tone: "loser" },
        ],
        resultLabel: "Source wins",
        durationMs: 1200,
      },
    ],
  },
  {
    id: "result",
    title: "Draw result",
    category: "Announcements",
    description: "Show a terminal result.",
    steps: [
      {
        id: "result",
        type: "gameResult",
        outcome: "draw",
        reasonLabel: "Fixture complete",
        durationMs: 1200,
      },
    ],
  },
  ...(["fixture", "opponent"] as const).map(
    (winner): CinematicRecipe => ({
      id: "winner-" + winner,
      title: winner === "fixture" ? "Victory" : "Defeat",
      category: "Announcements",
      description: "Check the result and sound from the local player's seat.",
      steps: [
        {
          type: "gameResult",
          id: "result",
          outcome: "winner",
          winner: { kind: "player", id: winner },
        },
      ],
    }),
  ),
  {
    id: "hold",
    title: "Timed pause",
    category: "Sequences",
    description: "Wait one beat. The board and sound should stay still.",
    steps: [{ id: "wait", type: "hold", durationMs: 600 }],
  },
  {
    id: "sequence",
    title: "Arrival → effect → recovery",
    category: "Sequences",
    description: "One timeline: transfer, arrival rings, projectile, then value feedback.",
    moved: true,
    steps: [
      { ...transfer, audioCue: "card.play" },
      {
        id: "arrival",
        type: "effect",
        cinematic: "summon",
        targets: [to],
        startAtMs: 450,
        durationMs: 650,
        showText: false,
      },
      {
        id: "shot",
        type: "effect",
        cinematic: "projectile",
        audioCue: "effect.trigger",
        source: to,
        targets: [target],
        startAtMs: 1000,
        durationMs: 700,
        showText: false,
      },
      { id: "pause", type: "hold", startAtMs: 1700, durationMs: 150 },
      {
        id: "recovery",
        type: "valueDelta",
        subject: target,
        delta: 2,
        tone: "positive",
        startAtMs: 1850,
        fromValue: 8,
        toValue: 10,
        audioCue: "stat.increase",
        durationMs: 650,
      },
    ],
  },
  ...SCENE_RECIPES,
];

export function cinematicFixturePlan(recipe: CinematicRecipe, id: string): AnimationPlanV2 {
  return { id, version: 2, steps: [...recipe.steps] };
}

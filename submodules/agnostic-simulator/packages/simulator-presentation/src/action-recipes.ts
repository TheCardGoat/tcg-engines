import type { SimulatorAudioCueId } from "@tcg/protocol";

/** Adapters classify accepted outcomes, never card names or printed rules text. */
export type ActionRecipe =
  | "damage"
  | "transfer"
  | "stat"
  | "status"
  | "remove"
  | "orient"
  | "shuffle"
  | "reveal"
  | "counter"
  | "relation";

interface ActionPresentation {
  readonly recipe: ActionRecipe;
  readonly cue: SimulatorAudioCueId;
}

/** One selected action owns its cue. Do not also emit generic move/value sounds. */
export const ACTION_PRESENTATIONS = {
  damage: { recipe: "damage", cue: "combat.hit" },
  draw: { recipe: "transfer", cue: "card.draw" },
  move: { recipe: "transfer", cue: "card.move" },
  recycle: { recipe: "transfer", cue: "card.move" },
  banish: { recipe: "transfer", cue: "card.move" },
  discard: { recipe: "transfer", cue: "card.discard" },
  play: { recipe: "transfer", cue: "card.play" },
  summon: { recipe: "transfer", cue: "card.play" },
  resourceGain: { recipe: "stat", cue: "resource.gain" },
  resourceSpend: { recipe: "stat", cue: "resource.spend" },
  channel: { recipe: "transfer", cue: "resource.gain" },
  buff: { recipe: "stat", cue: "stat.increase" },
  debuff: { recipe: "stat", cue: "stat.decrease" },
  heal: { recipe: "stat", cue: "life.gain" },
  lifeLoss: { recipe: "stat", cue: "life.loss" },
  statusApply: { recipe: "status", cue: "status.apply" },
  statusRemove: { recipe: "status", cue: "status.remove" },
  preventDamage: { recipe: "status", cue: "damage.prevent" },
  destroy: { recipe: "remove", cue: "card.destroy" },
  ready: { recipe: "orient", cue: "card.ready" },
  exhaust: { recipe: "orient", cue: "card.exhaust" },
  shuffle: { recipe: "shuffle", cue: "deck.shuffle" },
  reveal: { recipe: "reveal", cue: "card.reveal" },
  choose: { recipe: "reveal", cue: "choice.confirm" },
  counter: { recipe: "counter", cue: "effect.counter" },
  ownership: { recipe: "relation", cue: "relation.change" },
  attach: { recipe: "relation", cue: "relation.change" },
  detach: { recipe: "relation", cue: "relation.change" },
} as const satisfies Record<string, ActionPresentation>;

export type PresentedAction = keyof typeof ACTION_PRESENTATIONS;

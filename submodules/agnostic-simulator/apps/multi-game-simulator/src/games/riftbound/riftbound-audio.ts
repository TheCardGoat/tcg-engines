import {
  casino,
  casinoVariants,
  sciFiAssets,
  sciFiGains,
} from "@tcg/simulator-presentation/audio/kenney";
import type {
  SimulatorSoundId,
  SimulatorSoundAssets,
  SimulatorSoundGains,
} from "@tcg/simulator-presentation/audio/sound-service";

const fantasy = "https://cdn.tcg.online/public/riftbound/audio/fantasy-deck-builder/v1";

/** Routine card handling follows the shared sound pack. Kenney Casino Audio
 * supplies destruction, resource spend and die recordings (CC0).
 * Reveal and other effects use licensed Rogue Waves Fantasy Deck Builder files.
 * https://roguewaveslibrary.com/products/fantasy-deck-builder
 * Baron keeps its dedicated teleport_02 entrance in baron-audio.ts.
 */
export const RIFTBOUND_SOUND_ASSETS = {
  "effect.counter": sciFiAssets["effect.counter"],
  "card.destroy": casino("cards-pack-open-2"),
  "card.reveal": `${fantasy}/gamemisc-card-flip-deal-single-5.5753ac8517a63829.mp3`,
  "resource.gain": `${fantasy}/resource-gain.364c9751647850fe.mp3`,
  "resource.spend": casino("chip-lay-3"),
  "resource.steal": `${fantasy}/resource-steal.30a79c70e1149efd.mp3`,
  "counter.move": `${fantasy}/counter-move.4d0a65bda17a70eb.mp3`,
  "counter.land": `${fantasy}/counter-land.03c4d6c078d9d0af.mp3`,
  "life.gain": `${fantasy}/life-gain.a611554c78706585.mp3`,
  "life.loss": `${fantasy}/life-loss.fcfb1ed8f5e95e6a.mp3`,
  "combat.start": `${fantasy}/combat-start.fb686e42ac3122e0.mp3`,
  "combat.hit": `${fantasy}/combat-hit.6d0b519113b11a62.mp3`,
  "combat.block": `${fantasy}/combat-block.b9d19f1e2b94d4e8.mp3`,
  "damage.prevent": `${fantasy}/damage-prevent.65d37ab3a34cbbaf.mp3`,
  "effect.trigger": `${fantasy}/effect-trigger.ef3b4a870cfafb44.mp3`,
  "phase.change": `${fantasy}/phase-change.90e4cd4dd8b6c284.mp3`,
  "turn.change": `${fantasy}/turn-change.aa532f9e830a396b.mp3`,
  "random.die": casino("die-throw-1"),
  "random.coin": `${fantasy}/random-coin.86e68fb61e9edbef.mp3`,
  "game.win": `${fantasy}/game-win.cfc7e0e8aff5dc25.mp3`,
  "game.loss": `${fantasy}/game-loss.22a046709274d035.mp3`,
  "attention.reminder": `${fantasy}/attention-reminder.4dcb0012549f78ed.mp3`,
} as const satisfies SimulatorSoundAssets;

export const RIFTBOUND_SOUND_VARIANTS = {
  "random.die": casinoVariants["random.die"],
} as const;

export const RIFTBOUND_SOUND_GAINS = {
  "resource.spend": 0.4,
  "effect.counter": sciFiGains["effect.counter"],
} as const satisfies SimulatorSoundGains;

export const RIFTBOUND_SOUND_LABELS = {
  "stat.increase": "Buff",
  "stat.decrease": "Debuff",
  "status.apply": "Apply status",
  "status.remove": "Remove status",
  "card.ready": "Ready card",
  "card.exhaust": "Exhaust card",
  "choice.confirm": "Confirm choice",
  "effect.counter": "Counter effect",
  "relation.change": "Change control or attachment",
  "card.draw": "Draw card",
  "card.move": "Move card",
  "card.play": "Play card",
  "card.discard": "Discard card",
  "card.destroy": "Destroy card",
  "card.reveal": "Reveal card",
  "deck.shuffle": "Shuffle deck",
  "resource.gain": "Gain resource",
  "resource.spend": "Spend resource",
  "resource.steal": "Steal resource",
  "counter.move": "Move counter",
  "counter.land": "Place counter",
  "life.gain": "Gain life",
  "life.loss": "Lose life",
  "combat.start": "Start combat",
  "combat.hit": "Combat hit",
  "combat.block": "Block",
  "damage.prevent": "Prevent damage",
  "effect.trigger": "Trigger ability",
  "phase.change": "Change phase",
  "turn.change": "Change turn",
  "random.die": "Roll die",
  "random.coin": "Flip coin",
  "game.win": "Win game",
  "game.loss": "Lose game",
  "attention.reminder": "Action reminder",
} as const satisfies Record<SimulatorSoundId, string>;

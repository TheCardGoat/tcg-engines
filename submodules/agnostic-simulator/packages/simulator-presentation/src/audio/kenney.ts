import type {
  SimulatorSoundAssets,
  SimulatorSoundGains,
  SimulatorSoundVariants,
} from "./sound-service";

// CC0, https://kenney.nl/assets/casino-audio and https://kenney.nl/assets/sci-fi-sounds.
// Only the recordings used by a profile are preloaded. Keep the original filename case.
const root = (
  import.meta.env.VITE_SIMULATOR_KENNEY_AUDIO_BASE ?? "https://cdn.tcg.online/public/audio/kenney"
).replace(/\/+$/, "");

const casinoFiles = [
  "card-fan-1",
  "card-fan-2",
  "card-place-1",
  "card-place-2",
  "card-place-3",
  "card-place-4",
  "card-shove-1",
  "card-shove-2",
  "card-shove-3",
  "card-shove-4",
  "card-shuffle",
  "card-slide-1",
  "card-slide-2",
  "card-slide-3",
  "card-slide-4",
  "card-slide-5",
  "card-slide-6",
  "card-slide-7",
  "card-slide-8",
  "cards-pack-open-1",
  "cards-pack-open-2",
  "cards-pack-take-out-1",
  "cards-pack-take-out-2",
  "chip-lay-1",
  "chip-lay-2",
  "chip-lay-3",
  "chips-collide-1",
  "chips-collide-2",
  "chips-collide-3",
  "chips-collide-4",
  "chips-handle-1",
  "chips-handle-2",
  "chips-handle-3",
  "chips-handle-4",
  "chips-handle-5",
  "chips-handle-6",
  "chips-stack-1",
  "chips-stack-2",
  "chips-stack-3",
  "chips-stack-4",
  "chips-stack-5",
  "chips-stack-6",
  "dice-grab-1",
  "dice-grab-2",
  "dice-shake-1",
  "dice-shake-2",
  "dice-shake-3",
  "dice-throw-1",
  "dice-throw-2",
  "dice-throw-3",
  "die-throw-1",
  "die-throw-2",
  "die-throw-3",
  "die-throw-4",
] as const;

const sciFiFiles = [
  "computerNoise_000",
  "computerNoise_001",
  "computerNoise_002",
  "computerNoise_003",
  "doorClose_000",
  "doorClose_001",
  "doorClose_002",
  "doorOpen_000",
  "doorOpen_001",
  "doorOpen_002",
  "engineCircular_000",
  "engineCircular_001",
  "engineCircular_002",
  "engineCircular_003",
  "engineCircular_004",
  "explosionCrunch_000",
  "explosionCrunch_001",
  "explosionCrunch_002",
  "explosionCrunch_003",
  "explosionCrunch_004",
  "forceField_000",
  "forceField_001",
  "forceField_002",
  "forceField_003",
  "forceField_004",
  "impactMetal_000",
  "impactMetal_001",
  "impactMetal_002",
  "impactMetal_003",
  "impactMetal_004",
  "laserLarge_000",
  "laserLarge_001",
  "laserLarge_002",
  "laserLarge_003",
  "laserLarge_004",
  "laserRetro_000",
  "laserRetro_001",
  "laserRetro_002",
  "laserRetro_003",
  "laserRetro_004",
  "laserSmall_000",
  "laserSmall_001",
  "laserSmall_002",
  "laserSmall_003",
  "laserSmall_004",
  "lowFrequency_explosion_000",
  "lowFrequency_explosion_001",
  "slime_000",
  "slime_001",
  "spaceEngineLarge_000",
  "spaceEngineLarge_001",
  "spaceEngineLarge_002",
  "spaceEngineLarge_003",
  "spaceEngineLarge_004",
  "spaceEngineLow_000",
  "spaceEngineLow_001",
  "spaceEngineLow_002",
  "spaceEngineLow_003",
  "spaceEngineLow_004",
  "spaceEngineSmall_000",
  "spaceEngineSmall_001",
  "spaceEngineSmall_002",
  "spaceEngineSmall_003",
  "spaceEngineSmall_004",
  "spaceEngine_000",
  "spaceEngine_001",
  "spaceEngine_002",
  "spaceEngine_003",
  "thrusterFire_000",
  "thrusterFire_001",
  "thrusterFire_002",
  "thrusterFire_003",
  "thrusterFire_004",
] as const;

export const KENNEY_CATALOG = { casino: casinoFiles, sciFi: sciFiFiles };

export function casino(file: (typeof casinoFiles)[number]) {
  return `${root}/kenney_casino-audio/Audio/${file}.ogg`;
}

export function sciFi(file: (typeof sciFiFiles)[number]) {
  return `${root}/kenney_sci-fi-sounds/Audio/${file}.ogg`;
}

export const casinoAssets = {
  "card.draw": casino("card-slide-5"),
  "card.move": casino("card-slide-2"),
  "card.play": casino("card-place-2"),
  "card.discard": casino("card-shove-1"),
  "card.reveal": casino("card-slide-6"),
  "card.ready": casino("card-slide-7"),
  "card.exhaust": casino("card-slide-8"),
  "deck.shuffle": casino("card-fan-1"),
  "resource.gain": casino("chips-collide-2"),
  "resource.spend": casino("chip-lay-3"),
  "resource.steal": casino("chips-collide-1"),
  "counter.move": casino("chips-handle-2"),
  "counter.land": casino("chip-lay-1"),
  "relation.change": casino("chips-stack-1"),
  "random.die": casino("die-throw-1"),
  "random.coin": casino("chip-lay-2"),
} satisfies SimulatorSoundAssets;

// Trim the lead-in before contact. The second placement is 4.4 dB louder.
export const casinoVariants = {
  "card.play": [
    { url: casinoAssets["card.play"], clipMs: [193, 260] },
    { url: casino("card-place-1"), clipMs: [153, 530], gain: 0.603 },
  ],
  "card.move": [
    { url: casino("card-slide-2"), clipMs: [55, 520], gain: 0.48 },
    { url: casino("card-slide-3"), clipMs: [65, 525], gain: 0.53 },
    { url: casino("card-slide-4"), clipMs: [87, 365], gain: 0.7 },
  ],
  "card.discard": [
    { url: casino("card-shove-1"), clipMs: [110, 650] },
    { url: casino("card-shove-3"), clipMs: [110, 575] },
  ],
  "random.die": [
    { url: casino("die-throw-1"), clipMs: [150, 375] },
    { url: casino("die-throw-2"), clipMs: [70, 570] },
  ],
} as const satisfies SimulatorSoundVariants;

export const casinoGains = {
  "resource.spend": 0.4,
  "deck.shuffle": 0.6,
} satisfies SimulatorSoundGains;

export const sciFiAssets = {
  ...casinoAssets,
  "card.destroy": sciFi("explosionCrunch_000"),
  "combat.hit": sciFi("impactMetal_002"),
  "combat.block": sciFi("impactMetal_004"),
  "damage.prevent": sciFi("forceField_000"),
  "effect.trigger": sciFi("laserSmall_001"),
  "effect.counter": sciFi("forceField_002"),
  "relation.change": sciFi("impactMetal_000"),
  "status.apply": sciFi("doorOpen_000"),
  "status.remove": sciFi("doorClose_000"),
} satisfies SimulatorSoundAssets;

// Match the much hotter sci-fi transients to the card sounds before master volume.
export const sciFiGains = {
  ...casinoGains,
  "card.destroy": 0.23,
  "combat.hit": 0.28,
  "combat.block": 0.32,
  "damage.prevent": 0.12,
  "effect.trigger": 0.65,
  "effect.counter": 0.12,
  "relation.change": 0.3,
} satisfies SimulatorSoundGains;

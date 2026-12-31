import { encodeWav } from "@tcg/simulator-runtime/audio";
import { Howl, Howler } from "howler";
import type { SimulatorAudioCueId } from "@tcg/protocol";
import { simulatorSoundAssetUrl, type SimulatorSoundPackId } from "./sound-packs";
import { casinoAssets, casinoGains, casinoVariants, sciFiAssets, sciFiGains } from "./kenney";
import { simulatorAudioDebug } from "./debug";

interface SynthRecipe {
  readonly duration: number;
  readonly render: (ctx: OfflineAudioContext, dest: AudioNode, now: number) => void;
}

const SAMPLE_RATE = 44_100;
export type SimulatorSoundId = SimulatorAudioCueId | "attention.reminder";
export type SimulatorSoundAssets = Readonly<Partial<Record<SimulatorSoundId, string>>>;
export type SimulatorSoundGains = Readonly<Partial<Record<SimulatorSoundId, number>>>;
type SoundId = SimulatorSoundId;
interface SoundVariant {
  readonly url: string;
  readonly gain?: number;
  readonly clipMs?: readonly [start: number, duration: number];
}
export type SimulatorSoundVariants = Readonly<Partial<Record<SoundId, readonly SoundVariant[]>>>;
interface SoundProfile {
  readonly variants: SimulatorSoundVariants;
  readonly nextVariant: Map<SoundId, number>;
  readonly assets: SimulatorSoundAssets;
  readonly gains: SimulatorSoundGains;
}
const soundProfiles: SoundProfile[] = [];
let packProfile: SoundProfile | undefined;
const failedAssets = new Set<string>();
interface SoundClip {
  readonly sound: Howl;
  readonly assetUrl?: string;
  readonly fallback?: boolean;
}
interface SoundAudition {
  readonly requestId: number;
  readonly signal: AbortSignal;
}
const howlMap = new Map<SoundId, SoundClip>();
const blobUrls: string[] = [];
const assetSounds = new Map<string, Howl>();
let currentVolume = 50;
let muteGeneration = 0;
const cueReadiness = new Map<SoundId, Promise<void>>();
let initialized = false;
let initGeneration = 0;
let readyPromise: Promise<void> | null = null;
let currentSoundPack: SimulatorSoundPackId = "original";

// New semantic cues are generated for every pack until dedicated pack assets exist.
const generatedActionRecipes = {
  "stat.increase": {
    duration: 0.2,
    render: (ctx, dest, now) => synthTone(ctx, dest, now, 420, 740),
  },
  "stat.decrease": {
    duration: 0.2,
    render: (ctx, dest, now) => synthDown(ctx, dest, now, 620, 300),
  },
  "status.apply": { duration: 0.16, render: (ctx, dest, now) => synthClick(ctx, dest, now, 560) },
  "status.remove": { duration: 0.16, render: (ctx, dest, now) => synthClick(ctx, dest, now, 320) },
  "card.ready": { duration: 0.16, render: (ctx, dest, now) => synthTone(ctx, dest, now, 380, 580) },
  "card.exhaust": {
    duration: 0.16,
    render: (ctx, dest, now) => synthDown(ctx, dest, now, 480, 280),
  },
  "choice.confirm": { duration: 0.12, render: (ctx, dest, now) => synthClick(ctx, dest, now, 720) },
  "effect.counter": {
    duration: 0.2,
    render: (ctx, dest, now) => synthDown(ctx, dest, now, 740, 130),
  },
  "relation.change": {
    duration: 0.16,
    render: (ctx, dest, now) => synthClick(ctx, dest, now, 440),
  },
} satisfies Partial<Record<SimulatorAudioCueId, SynthRecipe>>;

const recipes: Record<SimulatorAudioCueId, SynthRecipe> = {
  ...generatedActionRecipes,
  "card.draw": {
    duration: 0.26,
    render: (ctx, dest, now) => synthPaper(ctx, dest, now, 0.2, 0.24),
  },
  "card.move": { duration: 0.3, render: (ctx, dest, now) => synthPaper(ctx, dest, now, 0.24, 0.3) },
  "card.play": { duration: 0.32, render: synthLanding },
  "card.discard": {
    duration: 0.2,
    render: (ctx, dest, now) => synthDown(ctx, dest, now, 260, 110),
  },
  "card.destroy": {
    duration: 0.24,
    render: (ctx, dest, now) => synthDown(ctx, dest, now, 180, 64),
  },
  "card.reveal": {
    duration: 0.2,
    render: (ctx, dest, now) => synthTone(ctx, dest, now, 640, 960),
  },
  "deck.shuffle": { duration: 0.28, render: synthShuffle },
  "resource.gain": {
    duration: 0.16,
    render: (ctx, dest, now) => synthTone(ctx, dest, now, 520, 760),
  },
  "resource.spend": { duration: 0.12, render: (ctx, dest, now) => synthClick(ctx, dest, now, 360) },
  "resource.steal": {
    duration: 0.22,
    render: (ctx, dest, now) => synthTone(ctx, dest, now, 340, 920),
  },
  "counter.move": {
    duration: 0.2,
    render: (ctx, dest, now) => synthTone(ctx, dest, now, 520, 780),
  },
  "counter.land": {
    duration: 0.22,
    render: (ctx, dest, now) => synthClick(ctx, dest, now, 620),
  },
  "life.gain": {
    duration: 0.24,
    render: (ctx, dest, now) => synthTone(ctx, dest, now, 440, 880),
  },
  "life.loss": {
    duration: 0.22,
    render: (ctx, dest, now) => synthDown(ctx, dest, now, 220, 72),
  },
  "combat.start": { duration: 0.14, render: (ctx, dest, now) => synthClick(ctx, dest, now, 180) },
  "combat.hit": { duration: 0.18, render: synthHit },
  "combat.block": {
    duration: 0.2,
    render: (ctx, dest, now) => synthClick(ctx, dest, now, 140),
  },
  "damage.prevent": {
    duration: 0.22,
    render: (ctx, dest, now) => synthTone(ctx, dest, now, 300, 620),
  },
  "effect.trigger": {
    duration: 0.2,
    render: (ctx, dest, now) => synthTone(ctx, dest, now, 760, 980),
  },
  "phase.change": {
    duration: 0.18,
    render: (ctx, dest, now) => synthTone(ctx, dest, now, 420, 520),
  },
  "turn.change": {
    duration: 0.28,
    render: (ctx, dest, now) => synthTone(ctx, dest, now, 260, 520),
  },
  "random.die": {
    duration: 0.24,
    render: (ctx, dest, now) => {
      synthClick(ctx, dest, now, 240);
      synthClick(ctx, dest, now + 0.07, 310);
      synthClick(ctx, dest, now + 0.14, 190);
    },
  },
  "random.coin": {
    duration: 0.3,
    render: (ctx, dest, now) => {
      synthClick(ctx, dest, now, 170);
      for (const [frequency, gain] of [
        [1480, 0.07],
        [2310, 0.035],
        [3670, 0.018],
      ]) {
        const tone = ctx.createOscillator();
        tone.type = "sine";
        tone.frequency.value = frequency;
        tone.connect(envelope(ctx, now, 0.24, gain)).connect(dest);
        tone.start(now);
        tone.stop(now + 0.26);
      }
    },
  },
  "game.win": { duration: 0.75, render: synthVictory },
  "game.loss": { duration: 0.6, render: (ctx, dest, now) => synthDown(ctx, dest, now, 260, 80) },
};

const attentionRecipe: SynthRecipe = {
  duration: 0.32,
  render: (ctx, dest, now) => {
    synthTone(ctx, dest, now, 520, 660);
    synthTone(ctx, dest, now + 0.14, 660, 880);
  },
};

export function initSimulatorSoundService(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }
  // Called from the user's play gesture, before async asset preparation.
  // An idle AudioContext must be resumed while that gesture is still active.
  if (Howler.ctx?.state === "suspended") {
    void Howler.ctx.resume().catch((error: unknown) => {
      console.debug("Could not resume simulator audio", error);
    });
  }
  if (initialized) {
    return readyPromise ?? Promise.resolve();
  }
  initialized = true;
  const generation = ++initGeneration;
  Howler.volume(volumeToGain(currentVolume));
  if (currentSoundPack === "kenney-casino") {
    packProfile = prepareProfile(casinoAssets, casinoGains, casinoVariants);
  } else if (currentSoundPack === "kenney-sci-fi") {
    packProfile = prepareProfile(sciFiAssets, sciFiGains, casinoVariants);
  }
  const packReady =
    currentSoundPack === "original" ||
    currentSoundPack === "kenney-casino" ||
    currentSoundPack === "kenney-sci-fi"
      ? Promise.all(
          (Object.entries(recipes) as [SimulatorAudioCueId, SynthRecipe][]).map(([id, recipe]) =>
            prepareCue(id, prerenderSound(id, recipe, generation)),
          ),
        ).then(() => undefined)
      : loadCdnSoundPack(currentSoundPack, generation);
  readyPromise = Promise.all([
    packReady,
    prepareCue(
      "attention.reminder",
      prerenderSound("attention.reminder", attentionRecipe, generation),
    ),
  ]).then(() => undefined);
  return readyPromise;
}

// Do not make a ready contact sound wait for every other clip in the pack.
function prepareCue(id: SoundId, ready: Promise<void>): Promise<void> {
  cueReadiness.set(id, ready);
  return ready;
}

/** Read only the active output. Do not initialize the player to measure latency. */
export function simulatorOutputLatencyMs(): number {
  const ctx = Howler.ctx;
  if (!ctx || ctx.state !== "running") return 0;
  const seconds = (ctx.baseLatency ?? 0) + (ctx.outputLatency ?? 0);
  return Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 0;
}

/** Snapshot the in-memory player without reading or changing player preferences. */
export function getSimulatorSoundState() {
  return { pack: currentSoundPack, volume: currentVolume, initialized };
}

export function restoreSimulatorSoundState(
  previous: ReturnType<typeof getSimulatorSoundState>,
): void {
  setSimulatorSoundVolume(previous.volume);
  if (previous.initialized) {
    void setSimulatorSoundPack(previous.pack).catch(() => undefined);
  } else {
    disposeSimulatorSoundService();
    currentSoundPack = previous.pack;
  }
}

export function setSimulatorSoundPack(packId: SimulatorSoundPackId): Promise<void> {
  if (packId === currentSoundPack && initialized) {
    return readyPromise ?? Promise.resolve();
  }
  disposeSimulatorSoundService();
  currentSoundPack = packId;
  return initSimulatorSoundService();
}

export function setSimulatorSoundVolume(volume: number): void {
  if (!Number.isFinite(volume)) {
    return;
  }
  currentVolume = Math.max(0, Math.min(100, Math.round(volume)));
  if (currentVolume === 0) muteGeneration++;
  Howler.volume(volumeToGain(currentVolume));
}

export function disposeSimulatorSoundService(): void {
  ++initGeneration;
  for (const { sound } of howlMap.values()) {
    sound.unload();
  }
  for (const url of blobUrls) {
    URL.revokeObjectURL(url);
  }
  howlMap.clear();
  cueReadiness.clear();
  for (const howl of assetSounds.values()) howl.unload();
  assetSounds.clear();
  failedAssets.clear();
  packProfile = undefined;
  blobUrls.length = 0;
  initialized = false;
  readyPromise = null;
}

export function playSimulatorSound(
  id: SimulatorAudioCueId | null | undefined,
  shouldPlay?: () => boolean,
  assetUrl?: string,
): void {
  if (!id) {
    return;
  }
  // Only an explicit attention reminder should play in a background tab.
  playSound(id, () => !globalThis.document?.hidden && (shouldPlay?.() ?? true), assetUrl);
}

/** Mount a game's defaults without changing the user's selected global pack. */
export function registerSimulatorSoundAssets(
  assets: SimulatorSoundAssets,
  gains: SimulatorSoundGains = {},
  variants: SimulatorSoundVariants = {},
): () => void {
  const profile = prepareProfile(assets, gains, variants);
  soundProfiles.push(profile);
  return () => {
    const index = soundProfiles.indexOf(profile);
    if (index !== -1) soundProfiles.splice(index, 1);
  };
}

function prepareProfile(
  assets: SimulatorSoundAssets,
  gains: SimulatorSoundGains,
  variants: SimulatorSoundVariants,
): SoundProfile {
  const profile: SoundProfile = {
    assets: { ...assets },
    gains: { ...gains },
    variants,
    nextVariant: new Map(),
  };
  for (const [id, url] of Object.entries(profile.assets)) {
    const choices = variants[id as SoundId];
    if (choices?.length) {
      for (const choice of choices) loadAsset(choice.url, choice.clipMs);
    } else preloadSimulatorSoundAsset(url);
  }
  return profile;
}

function soundProfileFor(id: SoundId): SoundProfile | undefined {
  return (
    soundProfiles.findLast((profile) => profile.assets[id] !== undefined) ??
    (packProfile?.assets[id] ? packProfile : undefined)
  );
}

/** Preload a game-selected asset through the same volume and mute service. */
export function preloadSimulatorSoundAsset(url: string): void {
  loadAsset(url);
}

function loadAsset(url: string, clip?: SoundVariant["clipMs"]): Howl | undefined {
  if (typeof window === "undefined" || navigator.userAgent.includes("jsdom")) return;
  const key = clip ? JSON.stringify([url, ...clip]) : url;
  let sound = assetSounds.get(key);
  if (!sound) {
    sound = new Howl({
      src: [url],
      ...(clip ? { sprite: { __default: [clip[0], clip[1]] } } : {}),
      preload: true,
      volume: 1,
      onloaderror: (_id, error) => {
        if (assetSounds.get(key) === sound) failedAssets.add(url);
        console.debug(`Failed to load simulator asset: ${url}`, error);
      },
    });
    assetSounds.set(key, sound);
  }
  return sound;
}

/** An interface cue, kept separate from game animation sound packs. */
export function playActionAttentionSound(shouldPlay: () => boolean): void {
  playSound("attention.reminder", shouldPlay);
}

/** A cancellable fixture audition uses the live pack's filtering, variants and gains. */
export function auditionSimulatorSound(id: SoundId, audition: SoundAudition): void {
  playSound(
    id,
    () => !audition.signal.aborted && !globalThis.document?.hidden,
    undefined,
    audition,
  );
}

function playSound(
  id: SoundId,
  shouldPlay: () => boolean = () => true,
  assetUrl?: string,
  audition?: SoundAudition,
): void {
  const request = audition ? { requestId: audition.requestId } : undefined;
  if (currentVolume === 0 || !shouldPlay()) {
    simulatorAudioDebug("suppressed", { ...request, cue: id, reason: "muted" });
    return;
  }
  // Browsers can queue Howler playback indefinitely before the first gesture.
  // Do not queue stale sounds or make a presentation wait for an unlock.
  if (typeof navigator !== "undefined" && navigator.userActivation?.hasBeenActive === false) {
    simulatorAudioDebug("suppressed", { ...request, cue: id, reason: "user-activation-required" });
    return;
  }
  const profile = soundProfileFor(id);
  const variants = assetUrl === undefined ? profile?.variants[id] : undefined;
  let index = profile?.nextVariant.get(id) ?? 0;
  // A failed clip never advances on playback. Look for a healthy variant
  // before falling back to the base cue when the whole rotation is unavailable.
  if (variants?.length) {
    for (let n = 0; n < variants.length; n++) {
      const candidate = variants[index];
      if (candidate && !failedAssets.has(candidate.url)) break;
      index = (index + 1) % variants.length;
    }
  }
  const variant = variants?.[index];
  const selectedAsset = assetUrl ?? variant?.url ?? profile?.assets[id];
  const configuredGain = assetUrl !== undefined ? 1 : (variant?.gain ?? profile?.gains[id] ?? 1);
  const gain = Number.isFinite(configuredGain) ? Math.max(0, Math.min(1, configuredGain)) : 1;
  const mute = muteGeneration;
  const profileIsCurrent = () =>
    muteGeneration === mute && (assetUrl !== undefined || soundProfileFor(id) === profile);
  if (selectedAsset && !failedAssets.has(selectedAsset)) {
    const sound = loadAsset(selectedAsset, variant?.clipMs);
    if (!sound) return;
    const generation = initGeneration;
    const play = () => {
      if (
        generation !== initGeneration ||
        !profileIsCurrent() ||
        !shouldPlay() ||
        currentVolume === 0
      )
        return;
      if (variant && variants) profile?.nextVariant.set(id, (index + 1) % variants.length);
      const playbackId = playObservedSound(
        sound,
        id,
        audition,
        selectedAsset,
        variants?.some((choice) => failedAssets.has(choice.url)),
      );
      if (gain !== 1) sound.volume(gain, playbackId);
      simulatorAudioDebug("played", { cue: id, assetUrl: selectedAsset, gain });
    };
    playAfterLoad(sound, play, () => {
      if (generation !== initGeneration || !profileIsCurrent()) return;
      failedAssets.add(selectedAsset);
      playSound(id, shouldPlay, assetUrl, audition);
    });
    return;
  }
  const ready = initialized ? readyPromise : initSimulatorSoundService();
  const readiness = cueReadiness.get(id) ?? ready;
  const generation = initGeneration;
  const canPlay = () =>
    generation === initGeneration && profileIsCurrent() && currentVolume !== 0 && shouldPlay();
  const playWhenCurrent = () => {
    if (!canPlay()) return;
    const clip = howlMap.get(id);
    if (!clip) {
      simulatorAudioDebug("unavailable", { ...request, cue: id });
      return;
    }
    playAfterLoad(
      clip.sound,
      () => {
        if (!canPlay()) return;
        playObservedSound(
          clip.sound,
          id,
          audition,
          clip.assetUrl,
          clip.fallback || !!selectedAsset,
        );
        simulatorAudioDebug("played", { cue: id });
      },
      () => {
        if (howlMap.get(id) !== clip) return;
        howlMap.delete(id);
        clip.sound.unload();
        simulatorAudioDebug("unavailable", { ...request, cue: id });
      },
    );
  };
  if (readiness) {
    void readiness.then(playWhenCurrent).catch((error: unknown) => {
      console.debug(`Failed to prepare simulator sound: ${id}`, error);
    });
    return;
  }
  playWhenCurrent();
}

// Rendering a WAV and decoding it are separate steps. Calling Howl.play()
// before decode would queue an unconditional play inside Howler, bypassing
// the caller's mute, visibility and cancellation checks at playback time.
function playAfterLoad(sound: Howl, play: () => void, onError: () => void): void {
  const state = sound.state();
  if (state === "loaded") return play();
  if (state === "unloaded") return onError();
  const loaded = () => {
    sound.off("loaderror", failed);
    play();
  };
  const failed = () => {
    sound.off("load", loaded);
    onError();
  };
  sound.once("load", loaded);
  sound.once("loaderror", failed);
}

function volumeToGain(volume: number): number {
  return (Math.max(0, Math.min(100, volume)) / 100) ** 2;
}

function playObservedSound(
  sound: Howl,
  cue: SoundId,
  audition?: SoundAudition,
  assetUrl?: string,
  fallback = false,
): number {
  const request = audition ? { requestId: audition.requestId } : undefined;
  let playbackId: number;
  const started = (reportedId: number) => {
    if (reportedId !== playbackId) return;
    sound.off("play", started);
    sound.off("playerror", failed);
    simulatorAudioDebug(
      "started",
      {
        ...(audition && { ...request, assetUrl, fallback }),
        cue,
        playbackId,
        timingSource: "howler-callback",
        contextState: Howler.ctx?.state ?? "html5",
        volume: currentVolume,
      },
      sound,
    );
  };
  const failed = (reportedId: number) => {
    if (reportedId !== playbackId) return;
    sound.off("play", started);
    sound.off("playerror", failed);
    if (audition) cleanup();
    simulatorAudioDebug("unavailable", { ...request, cue, reason: "playback-error" });
  };
  const cleanup = () => {
    audition?.signal.removeEventListener("abort", stop);
    sound.off("end", ended, playbackId);
  };
  const ended = () => {
    cleanup();
    simulatorAudioDebug("ended", { ...request, cue, playbackId });
  };
  const stop = () => {
    cleanup();
    sound.off("play", started);
    sound.off("playerror", failed);
    sound.stop(playbackId);
  };
  // Howler callbacks are asynchronous, including when playback starts synchronously.
  // Match the returned voice ID: concurrent cues may use the same cached Howl.
  sound.on("play", started);
  sound.on("playerror", failed);
  playbackId = sound.play();
  if (audition) {
    sound.once("end", ended, playbackId);
    audition.signal.addEventListener("abort", stop, { once: true });
  }
  return playbackId;
}

async function prerenderSound(
  id: SoundId,
  recipe: SynthRecipe,
  generation: number,
  profile?: { volume: number; rate: number },
): Promise<void> {
  // Asset-backed sounds can still play when offline synthesis is unavailable.
  if (typeof OfflineAudioContext === "undefined") return;
  try {
    const offlineCtx = new OfflineAudioContext(
      1,
      Math.ceil(SAMPLE_RATE * (recipe.duration + 0.08)),
      SAMPLE_RATE,
    );
    recipe.render(offlineCtx, offlineCtx.destination, 0);
    const audioBuffer = await offlineCtx.startRendering();
    if (generation !== initGeneration) {
      return;
    }
    const wavData = encodeWav(audioBuffer);
    const blob = new Blob([wavData], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    blobUrls.push(url);
    howlMap.set(id, {
      sound: new Howl({ src: [url], format: ["wav"], preload: true, ...profile }),
      fallback: profile !== undefined,
    });
  } catch (error) {
    console.debug(`Failed to render simulator sound: ${id}`, error);
  }
}

async function loadCdnSoundPack(
  packId: Parameters<typeof simulatorSoundAssetUrl>[0],
  generation: number,
): Promise<void> {
  // Test environments must never fetch CDN assets; plays become no-ops.
  if (typeof navigator !== "undefined" && navigator.userAgent.includes("jsdom")) {
    return;
  }
  const profile = { volume: packId === "signal" ? 0.55 : 1, rate: packId === "signal" ? 0.88 : 1 };
  await Promise.all(
    (Object.keys(recipes) as SimulatorAudioCueId[]).map((id) =>
      prepareCue(
        id,
        id in generatedActionRecipes
          ? prerenderSound(id, recipes[id], generation)
          : new Promise<void>((resolve) => {
              const howl = new Howl({
                src: [simulatorSoundAssetUrl(packId, id)],
                format: ["wav"],
                preload: true,
                // Signal samples are louder and brighter than the generated packs.
                ...profile,
                onload: () => {
                  if (generation === initGeneration) {
                    howlMap.set(id, { sound: howl, assetUrl: simulatorSoundAssetUrl(packId, id) });
                  } else {
                    howl.unload();
                  }
                  resolve();
                },
                onloaderror: (_soundId, error) => {
                  howl.unload();
                  console.debug(`Failed to load ${packId}/${id}; using generated cue`, error);
                  // One unavailable recording must not silence the entire shared pack.
                  // A superseded pack must not repopulate the current sound map.
                  if (generation !== initGeneration) {
                    resolve();
                    return;
                  }
                  void prerenderSound(id, recipes[id], generation, profile).then(resolve);
                },
              });
            }),
      ),
    ),
  );
}

function envelope(ctx: BaseAudioContext, now: number, duration: number, peak = 0.18): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  return gain;
}

function synthTone(
  ctx: BaseAudioContext,
  dest: AudioNode,
  now: number,
  from: number,
  to: number,
): void {
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(from, now);
  osc.frequency.exponentialRampToValueAtTime(to, now + 0.16);
  osc.connect(envelope(ctx, now, 0.18)).connect(dest);
  osc.start(now);
  osc.stop(now + 0.2);
}

function synthDown(
  ctx: BaseAudioContext,
  dest: AudioNode,
  now: number,
  from: number,
  to: number,
): void {
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(from, now);
  osc.frequency.exponentialRampToValueAtTime(to, now + 0.18);
  osc.connect(envelope(ctx, now, 0.22, 0.14)).connect(dest);
  osc.start(now);
  osc.stop(now + 0.24);
}

function synthClick(ctx: BaseAudioContext, dest: AudioNode, now: number, frequency: number): void {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(frequency, now);
  osc.connect(envelope(ctx, now, 0.08, 0.09)).connect(dest);
  osc.start(now);
  osc.stop(now + 0.1);
}

function createNoiseBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * durationSec), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function synthNoiseSweep(
  ctx: BaseAudioContext,
  dest: AudioNode,
  now: number,
  cutoff: number,
): void {
  const noise = ctx.createBufferSource();
  noise.buffer = createNoiseBuffer(ctx, 0.14);
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.setValueAtTime(cutoff, now);
  noise
    .connect(filter)
    .connect(envelope(ctx, now, 0.12, 0.08))
    .connect(dest);
  noise.start(now);
  noise.stop(now + 0.14);
}

function synthShuffle(ctx: BaseAudioContext, dest: AudioNode, now: number): void {
  synthPaper(ctx, dest, now, 0.11, 0.22);
  synthPaper(ctx, dest, now + 0.075, 0.13, 0.18);
  synthPaper(ctx, dest, now + 0.15, 0.15, 0.2);
}

function synthHit(ctx: BaseAudioContext, dest: AudioNode, now: number): void {
  synthNoiseSweep(ctx, dest, now, 240);
  synthDown(ctx, dest, now, 180, 120);
}

function synthVictory(ctx: BaseAudioContext, dest: AudioNode, now: number): void {
  synthTone(ctx, dest, now, 330, 660);
  synthTone(ctx, dest, now + 0.18, 440, 880);
  synthTone(ctx, dest, now + 0.36, 550, 990);
}

/** Band-limited paper friction: a soft attack, a short body, and a silent tail. */
function synthPaper(
  ctx: BaseAudioContext,
  dest: AudioNode,
  now: number,
  duration: number,
  peak: number,
): void {
  const source = ctx.createBufferSource();
  source.buffer = createNoiseBuffer(ctx, duration);
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.65;
  band.frequency.setValueAtTime(2600, now);
  band.frequency.exponentialRampToValueAtTime(700, now + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(peak, now + duration * 0.22);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.92);
  gain.gain.linearRampToValueAtTime(0, now + duration);
  source.connect(band).connect(gain).connect(dest);
  source.start(now);
  source.stop(now + duration);
}

/** A felt contact and low body are distinct from the airborne paper cue. */
function synthLanding(ctx: BaseAudioContext, dest: AudioNode, now: number): void {
  synthPaper(ctx, dest, now, 0.09, 0.42);
  const body = ctx.createOscillator();
  body.type = "sine";
  body.frequency.setValueAtTime(170, now);
  body.frequency.exponentialRampToValueAtTime(72, now + 0.14);
  body.connect(envelope(ctx, now, 0.22, 0.32)).connect(dest);
  body.start(now);
  body.stop(now + 0.25);
}

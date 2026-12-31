// @vitest-environment jsdom
import { observeSimulatorAudioDebug } from "@tcg/simulator-presentation/audio/debug";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const howlerMock = vi.hoisted(() => {
  const instances: Array<{
    options: {
      onload?: () => void;
      onloaderror?: (id: number, error: unknown) => void;
      src?: string[];
      volume?: number;
      rate?: number;
    };
    state: () => string;
    once: ReturnType<typeof vi.fn>;
    on: ReturnType<typeof vi.fn>;
    off: ReturnType<typeof vi.fn>;
    play: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    volume: ReturnType<typeof vi.fn>;
    unload: ReturnType<typeof vi.fn>;
  }> = [];
  return {
    instances,
    volume: vi.fn(),
    ctx: {
      state: "running",
      baseLatency: 0.005,
      outputLatency: 0.024,
      resume: vi.fn(async () => {}),
    },
  };
});

vi.mock("howler", () => ({
  Howl: class {
    readonly play = vi.fn(() => 17);
    readonly stop = vi.fn();
    readonly volume = vi.fn();
    readonly unload = vi.fn();
    readonly state = () => "loaded";
    readonly once = vi.fn();
    readonly on = vi.fn();
    readonly off = vi.fn();

    constructor(
      readonly options: {
        onload?: () => void;
        onloaderror?: (id: number, error: unknown) => void;
        src?: string[];
        volume?: number;
        rate?: number;
      },
    ) {
      howlerMock.instances.push(this);
    }
  },
  Howler: { volume: howlerMock.volume, ctx: howlerMock.ctx },
}));

import {
  auditionSimulatorSound,
  disposeSimulatorSoundService,
  initSimulatorSoundService,
  playSimulatorSound,
  setSimulatorSoundPack,
  preloadSimulatorSoundAsset,
  setSimulatorSoundVolume,
  simulatorOutputLatencyMs,
  registerSimulatorSoundAssets,
  playActionAttentionSound,
} from "@tcg/simulator-presentation/audio/sound-service";

const realUserAgent = window.navigator.userAgent;

describe("simulator sound service", () => {
  const unregisterProfiles: Array<() => void> = [];
  afterEach(() => {
    for (const unregister of unregisterProfiles.splice(0)) unregister();
    disposeSimulatorSoundService();
    howlerMock.instances.length = 0;
    howlerMock.ctx.state = "running";
    setSimulatorSoundVolume(50);
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Object.defineProperty(window.navigator, "userAgent", {
      value: realUserAgent,
      configurable: true,
    });
  });

  it("reads the running audio output latency without starting or resuming audio", () => {
    expect(simulatorOutputLatencyMs()).toBe(29);
    howlerMock.ctx.state = "suspended";
    expect(simulatorOutputLatencyMs()).toBe(0);
    expect(howlerMock.ctx.resume).not.toHaveBeenCalled();
    expect(howlerMock.instances).toHaveLength(0);
  });

  it("rotates Kenney recordings, applies gain, honors mute and unloads on pack changes", async () => {
    Object.defineProperty(navigator, "userAgent", { value: "test-browser", configurable: true });
    vi.spyOn(console, "debug").mockImplementation(() => {});
    await setSimulatorSoundPack("kenney-sci-fi");
    const recording = (file: string) =>
      howlerMock.instances.find((sound) => sound.options.src?.[0]?.endsWith(file));
    playSimulatorSound("card.move");
    playSimulatorSound("card.move");
    expect(recording("card-slide-2.ogg")?.play).toHaveBeenCalledOnce();
    expect(recording("card-slide-3.ogg")?.play).toHaveBeenCalledOnce();
    const shield = recording("forceField_000.ogg");
    playSimulatorSound("damage.prevent");
    expect(shield?.volume).toHaveBeenCalledWith(0.12, 17);
    setSimulatorSoundVolume(0);
    playSimulatorSound("damage.prevent");
    expect(shield?.play).toHaveBeenCalledOnce();
    await setSimulatorSoundPack("kenney-casino");
    expect(shield?.unload).toHaveBeenCalledOnce();
    setSimulatorSoundVolume(50);
    playSimulatorSound("damage.prevent");
    expect(shield?.play).toHaveBeenCalledOnce();
    playSimulatorSound("card.discard");
    expect(
      howlerMock.instances.some(
        (s) => s.options.src?.[0]?.endsWith("card-shove-1.ogg") && s.play.mock.calls.length === 1,
      ),
    ).toBe(true);
    await setSimulatorSoundPack("original");
  });

  it("skips failed Kenney variants and keeps rotating the remaining recordings", async () => {
    Object.defineProperty(navigator, "userAgent", { value: "test-browser", configurable: true });
    vi.spyOn(console, "debug").mockImplementation(() => {});
    await setSimulatorSoundPack("kenney-casino");
    const slide = (n: number) =>
      howlerMock.instances.find((sound) =>
        sound.options.src?.[0]?.endsWith(`card-slide-${n}.ogg`),
      )!;
    const first = slide(2);
    first.state = () => "loading";
    playSimulatorSound("card.move");
    first.options.onloaderror?.(0, "missing");
    const retry = first.once.mock.calls.find(([event]) => event === "loaderror")?.[1];
    expect(retry).toBeTypeOf("function");
    retry();
    expect(slide(3).play).toHaveBeenCalledOnce();
    playSimulatorSound("card.move");
    playSimulatorSound("card.move");
    expect(slide(2).play).not.toHaveBeenCalled();
    expect(slide(3).play).toHaveBeenCalledTimes(2);
    expect(slide(4).play).toHaveBeenCalledOnce();
    await setSimulatorSoundPack("original");
  });

  it("resumes idle audio synchronously on a new play gesture, including after initialization", async () => {
    await initSimulatorSoundService();
    expect(howlerMock.ctx.resume).not.toHaveBeenCalled();
    howlerMock.ctx.state = "suspended";
    const ready = initSimulatorSoundService();
    expect(howlerMock.ctx.resume).toHaveBeenCalledTimes(1);
    await ready;
  });

  it("reports a cue suppressed before the first user gesture without queuing playback", () => {
    const activation = { hasBeenActive: false, isActive: false };
    Object.defineProperty(window.navigator, "userActivation", {
      value: activation,
      configurable: true,
    });
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    const events: Array<{ label: string; payload: unknown }> = [];
    const unsubscribe = observeSimulatorAudioDebug(({ label, payload }) =>
      events.push({ label, payload }),
    );
    const unregister = registerSimulatorSoundAssets({ "card.play": "/card-play.mp3" });
    unregisterProfiles.push(unregister);

    playSimulatorSound("card.play");
    expect(events).toContainEqual({
      label: "suppressed",
      payload: { cue: "card.play", reason: "user-activation-required" },
    });
    expect(howlerMock.instances[0]?.play).not.toHaveBeenCalled();
    activation.hasBeenActive = true;
    playSimulatorSound("card.play");
    expect(howlerMock.instances[0]?.play).toHaveBeenCalledTimes(1);
    unsubscribe();
    Reflect.deleteProperty(window.navigator, "userActivation");
  });

  it("alternates placement recordings at their matched gains and respects a cancelled cue", () => {
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    unregisterProfiles.push(
      registerSimulatorSoundAssets(
        { "card.play": "/place.ogg" },
        {},
        {
          "card.play": [
            { url: "/place.ogg" },
            { url: "/alternate.ogg", gain: 0.603, clipMs: [153, 530] },
          ],
        },
      ),
    );
    const base = howlerMock.instances.find((sound) => sound.options.src?.[0] === "/place.ogg")!;
    const alternate = howlerMock.instances.find(
      (sound) => sound.options.src?.[0] === "/alternate.ogg",
    )!;
    playSimulatorSound("card.play");
    playSimulatorSound("card.play", () => false);
    playSimulatorSound("card.play");
    playSimulatorSound("card.play");
    expect(base.play).toHaveBeenCalledTimes(2);
    expect(alternate.play).toHaveBeenCalledTimes(1);
    expect(alternate.options).toMatchObject({ sprite: { __default: [153, 530] } });
    expect(alternate.volume).toHaveBeenCalledWith(0.603, 17);
  });

  it("plays a cue requested while the selected sound pack is still loading", async () => {
    // Howler is mocked, so nothing fetches: bypass the jsdom CDN-load guard.
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    const ready = setSimulatorSoundPack("tabletop");
    const cardPlay = howlerMock.instances[2];
    expect(cardPlay).toBeDefined();

    playSimulatorSound("card.play");
    expect(cardPlay!.play).not.toHaveBeenCalled();

    for (const instance of howlerMock.instances) instance.options.onload?.();
    await ready;
    await Promise.resolve();

    expect(cardPlay!.play).toHaveBeenCalledTimes(1);
  });
  it("silences gameplay while hidden but keeps the dedicated attention reminder", () => {
    Object.defineProperty(navigator, "userAgent", { value: "test-browser", configurable: true });
    unregisterProfiles.push(
      registerSimulatorSoundAssets({
        "card.draw": "/draw.ogg",
        "attention.reminder": "/attention.ogg",
      }),
    );
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    playSimulatorSound("card.draw");
    playActionAttentionSound(() => true);
    expect(howlerMock.instances[0]?.play).not.toHaveBeenCalled();
    expect(howlerMock.instances[1]?.play).toHaveBeenCalledOnce();
  });

  it("plays a ready impact without waiting for unrelated recordings", async () => {
    Object.defineProperty(navigator, "userAgent", { value: "test-browser", configurable: true });
    const ready = setSimulatorSoundPack("tabletop");
    const hit = howlerMock.instances.find((sound) =>
      sound.options.src?.[0]?.endsWith("combat.hit.wav"),
    )!;
    playSimulatorSound("combat.hit");
    hit.options.onload?.();
    await Promise.resolve();
    expect(hit.play).toHaveBeenCalledOnce();
    for (const sound of howlerMock.instances) {
      if (sound !== hit) sound.options.onload?.();
    }
    await ready;
    expect(hit.play).toHaveBeenCalledOnce();
  });

  it("does not revive a pending clip after mute and unmute", () => {
    Object.defineProperty(navigator, "userAgent", { value: "test-browser", configurable: true });
    unregisterProfiles.push(registerSimulatorSoundAssets({ "card.draw": "/draw.ogg" }));
    const clip = howlerMock.instances[0]!;
    clip.state = () => "loading";
    playSimulatorSound("card.draw");
    setSimulatorSoundVolume(0);
    setSimulatorSoundVolume(75);
    clip.once.mock.calls.find(([event]) => event === "load")?.[1]();
    expect(clip.play).not.toHaveBeenCalled();
  });

  it("keeps healthy pack cues playable when another recording fails", async () => {
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    const ready = setSimulatorSoundPack("tabletop");
    const failed = howlerMock.instances.find((sound) =>
      sound.options.src?.[0]?.endsWith("deck.shuffle.wav"),
    )!;
    const hit = howlerMock.instances.find((sound) =>
      sound.options.src?.[0]?.endsWith("combat.hit.wav"),
    )!;
    expect(failed).toBeDefined();
    expect(hit).toBeDefined();
    playSimulatorSound("combat.hit");
    for (const sound of howlerMock.instances) {
      if (sound === failed) sound.options.onloaderror?.(0, "unavailable recording");
      else sound.options.onload?.();
    }
    await expect(ready).resolves.toBeUndefined();
    await Promise.resolve();
    expect(failed.unload).toHaveBeenCalledTimes(1);
    expect(hit.play).toHaveBeenCalledTimes(1);
    playSimulatorSound("combat.hit");
    await Promise.resolve();
    expect(hit.play).toHaveBeenCalledTimes(2);
  });

  function mockGeneratedAudio() {
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    const parameter = () => ({
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
    });
    const node = () => ({
      frequency: parameter(),
      gain: parameter(),
      Q: parameter(),
      connect() {
        return this;
      },
      start() {},
      stop() {},
    });
    vi.stubGlobal(
      "OfflineAudioContext",
      class {
        sampleRate = 44100;
        destination = {};
        createOscillator = node;
        createGain = node;
        createBiquadFilter = node;
        createBufferSource = node;
        createBuffer(_channels: number, length: number) {
          return { getChannelData: () => new Float32Array(length) };
        }
        async startRendering() {
          return {
            numberOfChannels: 1,
            length: 1,
            sampleRate: 44100,
            getChannelData: () => new Float32Array(1),
          };
        }
      },
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:generated-test");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  }

  it.each(["ready", "muted", "cancelled", "hidden", "disposed", "failed"] as const)(
    "checks a generated cue again when Howler finishes decoding (%s)",
    async (outcome) => {
      mockGeneratedAudio();
      await setSimulatorSoundPack("original");
      for (const clip of howlerMock.instances) clip.state = () => "loading";
      let permitted = true;
      playSimulatorSound("card.draw", () => permitted);
      await Promise.resolve();
      expect(howlerMock.instances.some((clip) => clip.play.mock.calls.length)).toBe(false);

      const clip = howlerMock.instances.find((sound) => sound.once.mock.calls.length)!;
      expect(clip.options.src).toEqual(["blob:generated-test"]);
      if (outcome === "failed") {
        const onError = clip.once.mock.calls.find(([event]) => event === "loaderror")?.[1];
        onError();
        expect(clip.off).toHaveBeenCalledWith("load", expect.any(Function));
        expect(clip.unload).toHaveBeenCalledOnce();
        expect(clip.play).not.toHaveBeenCalled();
        return;
      }
      if (outcome === "muted") {
        setSimulatorSoundVolume(0);
        setSimulatorSoundVolume(50);
      } else if (outcome === "cancelled") permitted = false;
      else if (outcome === "hidden") vi.spyOn(document, "hidden", "get").mockReturnValue(true);
      else if (outcome === "disposed") disposeSimulatorSoundService();
      clip.state = () => "loaded";
      const onLoad = clip.once.mock.calls.find(([event]) => event === "load")?.[1];
      expect(onLoad).toBeTypeOf("function");
      onLoad();
      expect(clip.play).toHaveBeenCalledTimes(outcome === "ready" ? 1 : 0);
      expect(clip.off).toHaveBeenCalledWith("loaderror", expect.any(Function));
    },
  );

  it("preserves Signal volume and rate when a recording falls back to generated audio", async () => {
    mockGeneratedAudio();
    const ready = setSimulatorSoundPack("signal");
    const recordings = [...howlerMock.instances];
    const failed = recordings.find((sound) =>
      sound.options.src?.[0]?.endsWith("card.discard.wav"),
    )!;
    expect(failed).toBeDefined();
    for (const sound of recordings) {
      if (sound === failed) sound.options.onloaderror?.(0, "missing");
      else sound.options.onload?.();
    }
    await ready;
    playSimulatorSound("card.discard");
    await Promise.resolve();
    const fallback = howlerMock.instances.find(
      (sound) => sound.options.src?.[0] === "blob:generated-test" && sound.play.mock.calls.length,
    );
    expect(fallback?.options).toMatchObject({ volume: 0.55, rate: 0.88 });
    expect(failed.play).not.toHaveBeenCalled();
  });

  it("reports an audition fallback and stops only the requested playback ID", async () => {
    mockGeneratedAudio();
    const ready = setSimulatorSoundPack("tabletop");
    for (const clip of [...howlerMock.instances]) {
      if (clip.options.src?.[0]?.endsWith("card.draw.wav"))
        clip.options.onloaderror?.(0, "missing");
      else clip.options.onload?.();
    }
    await ready;
    const observer = vi.fn();
    const unsubscribe = observeSimulatorAudioDebug(observer);
    try {
      const controller = new AbortController();
      auditionSimulatorSound("card.draw", { requestId: 31, signal: controller.signal });
      await Promise.resolve();
      const fallback = howlerMock.instances.find((clip) => clip.play.mock.calls.length)!;
      const started = fallback.on.mock.calls.find(([event]) => event === "play")?.[1];
      started(17);
      expect(observer).toHaveBeenCalledWith(
        expect.objectContaining({
          label: "started",
          payload: expect.objectContaining({ cue: "card.draw", requestId: 31, fallback: true }),
        }),
      );
      controller.abort();
      expect(fallback.stop).toHaveBeenCalledExactlyOnceWith(17);
    } finally {
      unsubscribe();
    }
  });

  it("does not replay a queued cue from a failed pack after switching packs", async () => {
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    const oldReady = setSimulatorSoundPack("tabletop");
    const oldSounds = [...howlerMock.instances];
    playSimulatorSound("combat.hit");
    const nextReady = setSimulatorSoundPack("signal");
    const nextSounds = howlerMock.instances.filter((sound) => !oldSounds.includes(sound));
    for (const sound of oldSounds) sound.options.onloaderror?.(0, "late old-pack failure");
    for (const sound of nextSounds) sound.options.onload?.();
    await Promise.all([oldReady, nextReady]);
    await Promise.resolve();
    expect(oldSounds.every((sound) => sound.play.mock.calls.length === 0)).toBe(true);
    expect(nextSounds.every((sound) => sound.play.mock.calls.length === 0)).toBe(true);
    playSimulatorSound("combat.hit");
    await Promise.resolve();
    expect(
      nextSounds.find((sound) => sound.options.src?.[0]?.endsWith("combat.hit.wav"))?.play,
    ).toHaveBeenCalledTimes(1);
  });

  it("cancels a queued cue when its scene is muted before loading completes", async () => {
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    const ready = setSimulatorSoundPack("tabletop");
    const cardPlay = howlerMock.instances[2];
    let audible = true;
    playSimulatorSound("card.play", () => audible);
    audible = false;
    for (const instance of howlerMock.instances) instance.options.onload?.();
    await ready;
    await Promise.resolve();
    expect(cardPlay!.play).not.toHaveBeenCalled();
  });
  it("preloads one game asset and uses it instead of the synthesized cue", () => {
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    const url = "/assets/card-place-2.ogg";
    preloadSimulatorSoundAsset(url);
    preloadSimulatorSoundAsset(url);
    expect(howlerMock.instances).toHaveLength(1);
    playSimulatorSound("resource.gain", () => true, url);
    expect(howlerMock.instances[0]?.options.src).toEqual([url]);
    expect(howlerMock.instances[0]?.play).toHaveBeenCalledTimes(1);
    setSimulatorSoundVolume(0);
    playSimulatorSound("resource.gain", () => true, url);
    expect(howlerMock.instances[0]?.play).toHaveBeenCalledTimes(1);
    disposeSimulatorSoundService();
    expect(howlerMock.instances[0]?.unload).toHaveBeenCalledTimes(1);
  });

  it("uses game defaults for ordinary and attention cues, with explicit assets taking priority", () => {
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    unregisterProfiles.push(
      registerSimulatorSoundAssets({
        "card.draw": "/library/card-slide.ogg",
        "attention.reminder": "/library/token.ogg",
        "effect.trigger": "/library/magic.ogg",
      }),
    );
    playSimulatorSound("card.draw");
    playActionAttentionSound(() => true);
    playSimulatorSound("effect.trigger", () => true, "/library/baron.ogg");
    const played = howlerMock.instances.filter((sound) => sound.play.mock.calls.length > 0);
    expect(played.map((sound) => sound.options.src?.[0])).toEqual([
      "/library/card-slide.ogg",
      "/library/token.ogg",
      "/library/baron.ogg",
    ]);
    setSimulatorSoundVolume(0);
    playSimulatorSound("card.draw");
    expect(played[0]?.play).toHaveBeenCalledTimes(1);
    setSimulatorSoundVolume(50);
    playSimulatorSound("card.draw", () => false);
    expect(played[0]?.play).toHaveBeenCalledTimes(1);
  });

  it("attenuates only the selected cue's playback and restores the prior game's gain", () => {
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    unregisterProfiles.push(
      registerSimulatorSoundAssets({ "resource.spend": "/token.ogg" }, { "resource.spend": 0.8 }),
    );
    const unregister = registerSimulatorSoundAssets(
      { "resource.spend": "/token.ogg", "card.play": "/token.ogg" },
      { "resource.spend": 0.4 },
    );
    unregisterProfiles.push(unregister);
    playSimulatorSound("resource.spend");
    const sound = howlerMock.instances[0]!;
    expect(sound.volume).toHaveBeenCalledExactlyOnceWith(0.4, 17);
    playSimulatorSound("card.play");
    playSimulatorSound("resource.spend", () => true, "/token.ogg");
    expect(sound.volume).toHaveBeenCalledTimes(1);
    setSimulatorSoundVolume(0);
    playSimulatorSound("resource.spend");
    expect(sound.play).toHaveBeenCalledTimes(3);
    setSimulatorSoundVolume(50);
    unregister();
    playSimulatorSound("resource.spend");
    expect(sound.volume).toHaveBeenLastCalledWith(0.8, 17);
  });

  it("restores the previous profile when a game unmounts and cancels its queued sounds", () => {
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    const unregisterPrevious = registerSimulatorSoundAssets({ "card.draw": "/previous.ogg" });
    const unregisterGame = registerSimulatorSoundAssets({ "card.draw": "/game.ogg" });
    unregisterProfiles.push(unregisterPrevious, unregisterGame);
    const gameSound = howlerMock.instances[1]!;
    gameSound.state = () => "loading";
    playSimulatorSound("card.draw");
    const onLoad = gameSound.once.mock.calls.find(([event]) => event === "load")?.[1];
    expect(onLoad).toEqual(expect.any(Function));
    unregisterGame();
    unregisterGame();
    onLoad();
    expect(gameSound.play).not.toHaveBeenCalled();
    playSimulatorSound("card.draw");
    expect(howlerMock.instances[0]?.play).toHaveBeenCalledTimes(1);
  });

  it("retains registered defaults across service resets and removes them on cleanup", async () => {
    Object.defineProperty(window.navigator, "userAgent", {
      value: "test-browser",
      configurable: true,
    });
    const unregister = registerSimulatorSoundAssets({ "card.draw": "/game.ogg" });
    unregisterProfiles.push(unregister);
    disposeSimulatorSoundService();
    playSimulatorSound("card.draw");
    expect(howlerMock.instances[1]?.options.src).toEqual(["/game.ogg"]);
    expect(howlerMock.instances[1]?.play).toHaveBeenCalledTimes(1);
    unregister();
    // The next game falls back to its selected pack instead of the old recording.
    const ready = setSimulatorSoundPack("tabletop");
    playSimulatorSound("card.draw");
    for (const sound of howlerMock.instances) sound.options.onload?.();
    await ready;
    await Promise.resolve();
    expect(howlerMock.instances[1]?.play).toHaveBeenCalledTimes(1);
    expect(
      howlerMock.instances.find((sound) => sound.options.src?.[0]?.endsWith("card.draw.wav"))?.play,
    ).toHaveBeenCalledTimes(1);
  });
});

it("reports started only from the real Howler play callback", () => {
  Object.defineProperty(window.navigator, "userAgent", {
    value: "test-browser",
    configurable: true,
  });
  const observer = vi.fn(),
    stop = observeSimulatorAudioDebug(observer);
  try {
    playSimulatorSound("card.play", () => true, "/test/card.ogg");
    expect(observer.mock.calls.some(([event]) => event.label === "started")).toBe(false);
    const callback = howlerMock.instances[0]?.on.mock.calls.find(
      ([event]) => event === "play",
    )?.[1];
    expect(typeof callback).toBe("function");
    if (typeof callback === "function") callback(17);
    expect(observer).toHaveBeenCalledWith(
      expect.objectContaining({
        label: "started",
        payload: expect.objectContaining({ cue: "card.play", contextState: "running" }),
      }),
    );
  } finally {
    stop();
    disposeSimulatorSoundService();
  }
});

it("reports a playback error so the presentation can continue", () => {
  Object.defineProperty(window.navigator, "userAgent", {
    value: "test-browser",
    configurable: true,
  });
  const observer = vi.fn(),
    stop = observeSimulatorAudioDebug(observer);
  try {
    playSimulatorSound("card.play", () => true, "/test/error.ogg");
    const callback = howlerMock.instances
      .at(-1)
      ?.on.mock.calls.find(([event]) => event === "playerror")?.[1];
    callback?.(17);
    expect(observer).toHaveBeenCalledWith(
      expect.objectContaining({
        label: "unavailable",
        payload: { cue: "card.play", reason: "playback-error" },
      }),
    );
  } finally {
    stop();
    disposeSimulatorSoundService();
    howlerMock.instances.length = 0;
    Object.defineProperty(window.navigator, "userAgent", {
      value: realUserAgent,
      configurable: true,
    });
  }
});

it("attributes overlapping shared-asset callbacks to their own playback IDs", () => {
  Object.defineProperty(window.navigator, "userAgent", {
    value: "test-browser",
    configurable: true,
  });
  const observer = vi.fn(),
    stop = observeSimulatorAudioDebug(observer);
  try {
    preloadSimulatorSoundAsset("/test/shared.ogg");
    const sound = howlerMock.instances.at(-1)!;
    sound.play.mockReturnValueOnce(31).mockReturnValueOnce(32);
    playSimulatorSound("card.move", () => true, "/test/shared.ogg");
    playSimulatorSound("card.draw", () => true, "/test/shared.ogg");
    const callbacks = sound.on.mock.calls
      .filter(([event]) => event === "play")
      .map(([, callback]) => callback);
    callbacks.forEach((callback) => callback(31));
    expect(
      observer.mock.calls
        .filter(([event]) => event.label === "started")
        .map(([event]) => event.payload),
    ).toEqual([
      expect.objectContaining({
        cue: "card.move",
        playbackId: 31,
        timingSource: "howler-callback",
      }),
    ]);
    callbacks[1](32);
    expect(
      observer.mock.calls
        .filter(([event]) => event.label === "started")
        .map(([event]) => event.payload.cue),
    ).toEqual(["card.move", "card.draw"]);
    expect(sound.off).toHaveBeenCalledWith("play", callbacks[0]);
    expect(sound.off).toHaveBeenCalledWith("play", callbacks[1]);
  } finally {
    stop();
    disposeSimulatorSoundService();
    howlerMock.instances.length = 0;
    Object.defineProperty(window.navigator, "userAgent", {
      value: realUserAgent,
      configurable: true,
    });
  }
});

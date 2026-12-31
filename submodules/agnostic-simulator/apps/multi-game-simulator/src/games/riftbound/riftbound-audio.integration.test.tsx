// @vitest-environment jsdom
import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { SimulatorAudioProvider, useSimulatorAudio } from "../../simulator/audio";
import {
  SimulatorSettingsProvider,
  useSimulatorSettings,
} from "../../simulator/settings/SimulatorSettingsProvider";
import {
  SIMULATOR_SOUND_PACK_STORAGE_KEY,
  SIMULATOR_SOUND_VOLUME_STORAGE_KEY,
} from "../../simulator/settings/simulator-settings";
import {
  disposeSimulatorSoundService,
  setSimulatorSoundPack,
} from "@tcg/simulator-presentation/audio/sound-service";
import { RiftboundSimulatorProviders } from "./App";
import { RiftboundSoundPreview } from "./fixtures/RiftboundSoundPreview";
import { RIFTBOUND_SOUND_ASSETS, RIFTBOUND_SOUND_LABELS } from "./riftbound-audio";

const audio = vi.hoisted(() => ({
  instances: [] as Array<{
    options: { src: string[] };
    play: ReturnType<typeof vi.fn>;
    volume: ReturnType<typeof vi.fn>;
  }>,
}));

// Settings, profiles, cue routing, and the fixture buttons use production code.
// Browser audio and storage are supplied by the test environment.
vi.mock("howler", () => ({
  Howl: class {
    readonly play = vi.fn(() => 1);
    readonly volume = vi.fn();
    readonly unload = vi.fn();
    readonly once = vi.fn();
    readonly on = vi.fn();
    readonly off = vi.fn();
    readonly state = () => "loaded";
    constructor(readonly options: { src: string[]; onload?: () => void }) {
      audio.instances.push(this);
      queueMicrotask(() => options.onload?.());
    }
  },
  Howler: { volume: vi.fn(), ctx: { state: "running" } },
}));

const realUserAgent = navigator.userAgent;
const storageDescriptor = Object.getOwnPropertyDescriptor(window, "localStorage");

beforeEach(() => {
  // Node 26's optional localStorage can shadow jsdom's browser storage.
  const values = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return values.size;
    },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, String(value));
    },
    removeItem: (key) => {
      values.delete(key);
    },
    clear: () => {
      values.clear();
    },
  };
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
  // Enable recording loads; mocked Howler never fetches the CDN.
  Object.defineProperty(navigator, "userAgent", {
    value: "audio-test-browser",
    configurable: true,
  });
  // jsdom has no OfflineAudioContext for the unused global attention recipe.
  vi.spyOn(console, "debug").mockImplementation(() => {});
  window.localStorage.setItem(SIMULATOR_SOUND_VOLUME_STORAGE_KEY, "50");
});

afterEach(() => {
  cleanup();
  disposeSimulatorSoundService();
  audio.instances.length = 0;
  window.localStorage.removeItem(SIMULATOR_SOUND_PACK_STORAGE_KEY);
  window.localStorage.removeItem(SIMULATOR_SOUND_VOLUME_STORAGE_KEY);
  if (storageDescriptor) Object.defineProperty(window, "localStorage", storageDescriptor);
  Object.defineProperty(navigator, "userAgent", { value: realUserAgent, configurable: true });
  vi.restoreAllMocks();
});

it.each(["signal", "tabletop", "arcane", "kinetic"] as const)(
  "plays Riftbound recordings with a saved %s pack and restores that pack outside Riftbound",
  async (savedPack) => {
    window.localStorage.setItem(SIMULATOR_SOUND_PACK_STORAGE_KEY, savedPack);
    await setSimulatorSoundPack(savedPack);
    const tree = (inRiftbound: boolean) => (
      <MantineProvider env="test">
        <SimulatorSettingsProvider>
          <SimulatorAudioProvider>
            {inRiftbound ? (
              <RiftboundSimulatorProviders>
                <RiftboundSoundPreview />
              </RiftboundSimulatorProviders>
            ) : (
              <OutsideRiftbound />
            )}
          </SimulatorAudioProvider>
        </SimulatorSettingsProvider>
      </MantineProvider>
    );
    const view = render(tree(true));
    fireEvent.click(screen.getByText("Sound check"));
    for (const [cue, label] of Object.entries(RIFTBOUND_SOUND_LABELS)) {
      const expectedUrl = Object.entries(RIFTBOUND_SOUND_ASSETS).find(([id]) => id === cue)?.[1];
      // The new shared action cues use Web Audio synthesis, absent in jsdom.
      // This test covers recorded overrides and restoring the selected pack.
      if (!expectedUrl) continue;
      fireEvent.click(screen.getByRole("button", { name: label }));
      const sound = audio.instances.find((instance) => instance.options.src[0] === expectedUrl);
      expect(sound, `No sound registered for ${cue}`).toBeDefined();
      expect(sound?.play, `Playback for ${cue}`).toHaveBeenCalledTimes(1);
      if (cue === "resource.spend") expect(sound?.volume).toHaveBeenCalledWith(0.4, 1);
    }
    const played = audio.instances.filter((sound) => sound.play.mock.calls.length > 0);
    expect(played.length).toBeGreaterThan(0);
    expect(played.reduce((count, sound) => count + sound.play.mock.calls.length, 0)).toBe(
      Object.keys(RIFTBOUND_SOUND_ASSETS).length,
    );
    for (const sound of played) {
      expect(Object.values(RIFTBOUND_SOUND_ASSETS)).toContain(sound.options.src[0]);
    }
    expect(window.localStorage.getItem(SIMULATOR_SOUND_PACK_STORAGE_KEY)).toBe(savedPack);

    fireEvent.click(screen.getByRole("button", { name: "Play card" }));
    await Promise.resolve();
    const placement = audio.instances.find((sound) =>
      sound.options.src[0]?.endsWith(`/${savedPack}/card.play.wav`),
    );
    expect(placement?.play).toHaveBeenCalledOnce();

    view.rerender(tree(false));
    fireEvent.click(screen.getByRole("button", { name: "Outside game cue" }));
    await Promise.resolve();
    expect(screen.getByLabelText("Saved pack").textContent).toBe(savedPack);
    const globalSound = audio.instances.find((sound) =>
      sound.options.src[0]?.endsWith(`/${savedPack}/resource.gain.wav`),
    );
    expect(globalSound?.play).toHaveBeenCalledTimes(1);
  },
);

function OutsideRiftbound() {
  const { playCue } = useSimulatorAudio();
  const { settings } = useSimulatorSettings();
  return (
    <>
      <output aria-label="Saved pack">{settings.soundPack}</output>
      <button onClick={() => playCue("resource.gain")}>Outside game cue</button>
    </>
  );
}

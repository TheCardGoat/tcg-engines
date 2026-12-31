// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { SimulatorAudioCueIdSchema } from "@tcg/protocol";
import { RiftboundSimulatorProviders } from "./App";
import {
  RIFTBOUND_SOUND_ASSETS,
  RIFTBOUND_SOUND_VARIANTS,
  RIFTBOUND_SOUND_LABELS,
  RIFTBOUND_SOUND_GAINS,
} from "./riftbound-audio";
import { BARON_RIFT_SOUND_URL } from "./baron-audio";

const audio = vi.hoisted(() => ({
  unregister: vi.fn(),
  register: vi.fn<(...args: unknown[]) => () => void>(),
}));
vi.mock("@tcg/simulator-presentation/audio/sound-service", () => ({
  registerSimulatorSoundAssets: audio.register,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("uses the shared pack for routine cards and retains signature effects", () => {
  expect(Object.keys(RIFTBOUND_SOUND_LABELS).sort()).toEqual(
    [...SimulatorAudioCueIdSchema.options, "attention.reminder"].sort(),
  );
  const casino = "https://cdn.tcg.online/public/audio/kenney/kenney_casino-audio/Audio";
  const retained = {
    "card.destroy": "cards-pack-open-2.ogg",
    "random.die": "die-throw-1.ogg",
    "resource.spend": "chip-lay-3.ogg",
  };
  for (const [cue, url] of Object.entries(RIFTBOUND_SOUND_ASSETS)) {
    const recording = Object.entries(retained).find(([id]) => id === cue)?.[1];
    if (cue === "effect.counter")
      expect(url).toMatch(/kenney_sci-fi-sounds\/Audio\/forceField_002\.ogg$/);
    else if (recording) expect(url).toBe(`${casino}/${recording}`);
    else {
      const filename =
        cue === "card.reveal" ? "gamemisc-card-flip-deal-single-5" : cue.replaceAll(".", "-");
      expect(url).toMatch(
        new RegExp(
          `^https://cdn\\.tcg\\.online/public/riftbound/audio/fantasy-deck-builder/v1/${filename}\\.[a-f0-9]{16}\\.mp3$`,
        ),
      );
    }
    expect(url).not.toBe(BARON_RIFT_SOUND_URL);
  }
  for (const cue of ["card.draw", "card.move", "card.play", "card.discard", "deck.shuffle"]) {
    expect(RIFTBOUND_SOUND_ASSETS).not.toHaveProperty([cue]);
    expect(RIFTBOUND_SOUND_VARIANTS).not.toHaveProperty([cue]);
  }
  expect(new Set(Object.values(RIFTBOUND_SOUND_ASSETS)).size).toBe(22);
  expect(RIFTBOUND_SOUND_ASSETS["card.reveal"]).toBe(
    "https://cdn.tcg.online/public/riftbound/audio/fantasy-deck-builder/v1/gamemisc-card-flip-deal-single-5.5753ac8517a63829.mp3",
  );
  expect(BARON_RIFT_SOUND_URL).toBe(
    "https://cdn.tcg.online/public/audio/opengameart/rubberduck/sci-fi-sfx/teleport_02.ogg",
  );
});

it("keeps Riftbound recordings registered until the game exits", () => {
  audio.register.mockReturnValue(audio.unregister);
  const view = render(<RiftboundSimulatorProviders>Board</RiftboundSimulatorProviders>);
  expect(RIFTBOUND_SOUND_GAINS).toEqual({ "resource.spend": 0.4, "effect.counter": 0.12 });
  expect(audio.register).toHaveBeenCalledWith(
    RIFTBOUND_SOUND_ASSETS,
    RIFTBOUND_SOUND_GAINS,
    RIFTBOUND_SOUND_VARIANTS,
  );
  view.rerender(<RiftboundSimulatorProviders>Board</RiftboundSimulatorProviders>);
  expect(audio.unregister).not.toHaveBeenCalled();
  expect(audio.register).toHaveBeenCalledTimes(1);
  view.unmount();
  expect(audio.unregister).toHaveBeenCalledTimes(1);
});

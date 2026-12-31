import { afterEach, expect, it, mock } from "bun:test";

const play = mock((_id: string) => {});
const volume = mock((_level: number) => {});
const dispose = mock(() => {});
const pack = mock(async (_id: string) => {});
mock.module("@tcg/simulator-presentation/audio/sound-service", () => ({
  playSimulatorSound: play,
  setSimulatorSoundVolume: volume,
  disposeSimulatorSoundService: dispose,
  setSimulatorSoundPack: pack,
}));
const service = await import("./sound-service");
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else Reflect.deleteProperty(globalThis, "window");
  play.mockClear();
  volume.mockClear();
  pack.mockClear();
  dispose.mockClear();
});

it("uses the same saved pack, volume and cleanup as the shared simulator", () => {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => (key === "matchmaking.player.soundPack" ? "signal" : null),
      },
    },
  });
  service.initSoundService();
  expect(pack).toHaveBeenCalledWith("signal");
  service.setSoundVolume(0);
  expect(volume).toHaveBeenCalledWith(0);
  service.disposeSoundService();
  expect(dispose).toHaveBeenCalledTimes(1);
});

it("maps native animation events to shared cues even with reduced motion", () => {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { matchMedia: () => ({ matches: true }) },
  });
  service.initSoundService();
  expect(pack).toHaveBeenCalledWith("original");
  service.playSound(service.boardMoveVariantToSoundId("draw"));
  service.playSound(service.boardMoveVariantToSoundId("play-action-sing"));
  service.playSound(service.boardMoveVariantToSoundId("ink-faceDown"));
  service.playSound("challenge-hit");
  service.playSound(null);
  expect(play.mock.calls).toEqual([
    ["card.draw"],
    ["card.play"],
    ["resource.gain"],
    ["combat.hit"],
  ]);
});

it("plays each shared cue once per parallel group and repeats on a new move", () => {
  service.playBoardMoveBatch([
    { variant: "draw" },
    { variant: "draw" },
    { variant: "play-character" },
    { variant: "play-item" },
  ]);
  service.playBoardMoveBatch([{ variant: "draw" }]);
  expect(play.mock.calls).toEqual([["card.draw"], ["card.play"], ["card.draw"]]);
});

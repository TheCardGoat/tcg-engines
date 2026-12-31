import { afterEach, expect, it, vi } from "vite-plus/test";
import { observeSimulatorAudioDebug, simulatorAudioDebug } from "./debug";
import { measureOnset } from "./onset";

class Clock {
  state = "running";
  currentTime = 3.2;
  getOutputTimestamp = () => ({ contextTime: 3.1, performanceTime: 975 });
}
class Source {
  context = new Clock();
  channels = [new Float32Array(500), new Float32Array(500)];
  buffer = {
    sampleRate: 1000,
    numberOfChannels: 2,
    length: 500,
    getChannelData: (index: number) => this.channels[index],
  };
}
function playback() {
  vi.stubGlobal("AudioContext", Clock);
  vi.stubGlobal("AudioBufferSourceNode", Source);
  const source = new Source();
  const voice = {
    _node: { bufferSource: source },
    _seek: 0.1,
    _stop: 0.3,
    _rate: 0.5,
    _playStart: 3,
  };
  const sound = { _soundById: vi.fn((id: number) => (id === 27 ? voice : undefined)) };
  return { sound, source };
}
const payload = { cue: "card.move", playbackId: 27 };

afterEach(() => vi.unstubAllGlobals());

it("uses the first signal across channels, the sprite offset, rate and output clock", () => {
  const { sound, source } = playback();
  source.channels[0][70] = 0.8;
  source.channels[0][105] = 0.00001;
  source.channels[0][190] = 0.2;
  source.channels[1][140] = -0.3;
  // 40 ms into the sprite at half rate is 80 ms after start, 20 ms before the timestamp.
  const onset = measureOnset(sound, payload, 1000);
  expect(onset?.source).toBe("output");
  expect(onset && "at" in onset && onset.at).toBeCloseTo(955);
});

it.each([0, 100, 1100])("falls back to the render clock for invalid output time %d", (time) => {
  const { sound, source } = playback();
  source.context.getOutputTimestamp = () => ({ contextTime: 3, performanceTime: time });
  source.channels[0][100] = 0.1;
  const onset = measureOnset(sound, payload, 1000);
  expect(onset?.source).toBe("render");
  expect(onset && "at" in onset && onset.at).toBeCloseTo(800);
});

it("distinguishes a silent sprite from unavailable timing or another playback", () => {
  const { sound, source } = playback();
  source.channels[0][99] = source.channels[1][300] = 0.9;
  expect(measureOnset(sound, payload, 1000)).toEqual({ source: "silent" });
  expect(measureOnset(sound, { playbackId: 28 }, 1000)).toBeUndefined();
  expect(measureOnset({}, payload, 1000)).toBeUndefined();
  source.context.state = "suspended";
  expect(measureOnset(sound, payload, 1000)).toBeUndefined();
});

it("reads the voice once for opted-in observers only and stops immediately on unsubscribe", () => {
  const { sound } = playback();
  const plain = vi.fn();
  const measured = vi.fn();
  const stop = observeSimulatorAudioDebug(plain);
  const first = observeSimulatorAudioDebug(measured, { measureOnset: true });
  const second = observeSimulatorAudioDebug(vi.fn(), { measureOnset: true });
  try {
    simulatorAudioDebug("started", payload, sound);
    first();
    second();
    simulatorAudioDebug("started", payload, sound);
    expect(sound._soundById).toHaveBeenCalledExactlyOnceWith(27);
    expect(measured).toHaveBeenCalledWith(expect.objectContaining({ onset: { source: "silent" } }));
    expect(plain).toHaveBeenCalledTimes(2);
    expect(plain.mock.calls[0][0]).not.toHaveProperty("onset");
  } finally {
    stop();
    first();
    second();
  }
});

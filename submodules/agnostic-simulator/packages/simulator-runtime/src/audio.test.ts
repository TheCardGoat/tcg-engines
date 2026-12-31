import { expect, it } from "vitest";
import { encodeWav } from "./audio";

it("encodes stereo PCM with a valid WAV header, interleaving and clipping", () => {
  const channels = [new Float32Array([-2, 0.5]), new Float32Array([2, -0.5])];
  const wav = encodeWav({
    numberOfChannels: 2,
    length: 2,
    sampleRate: 48000,
    getChannelData: (index) => channels[index]!,
  });
  const view = new DataView(wav);
  const text = (start: number, length: number) =>
    new TextDecoder().decode(new Uint8Array(wav, start, length));
  expect(text(0, 4)).toBe("RIFF");
  expect(text(8, 4)).toBe("WAVE");
  expect(text(36, 4)).toBe("data");
  expect(view.getUint32(4, true)).toBe(wav.byteLength - 8);
  expect(view.getUint16(22, true)).toBe(2);
  expect(view.getUint32(24, true)).toBe(48000);
  expect(view.getUint32(28, true)).toBe(192000);
  expect(view.getUint16(32, true)).toBe(4);
  expect(view.getUint16(34, true)).toBe(16);
  expect(view.getUint32(40, true)).toBe(8);
  expect([44, 46, 48, 50].map((offset) => view.getInt16(offset, true))).toEqual([
    -32768, 32767, 16383, -16384,
  ]);
});

it("matches six checked-in outputs of the original Lorcana WAV encoder", async () => {
  const { readFile } = await import("node:fs/promises");
  const { createHash } = await import("node:crypto");
  const golden = JSON.parse(
    await readFile(new URL("./audio-golden.json", import.meta.url), "utf8"),
  );
  const samples = golden.samples.map((channel: number[]) => new Float32Array(channel));
  for (const entry of golden.cases) {
    const wav = encodeWav({
      numberOfChannels: entry.channels,
      length: 5,
      sampleRate: entry.rate,
      getChannelData: (index) => samples[index]!,
    });
    expect(createHash("sha256").update(new Uint8Array(wav)).digest("hex")).toBe(entry.sha256);
  }
});

import { beforeEach, expect, it, vi } from "vitest";
import { loadSound, startSound } from "./sounds";

/** What makes the sound: tones for the alarm, or the player of a file. */
let played: Set<string>;
const nodeNamed = (name: string) =>
  class {
    gain = { setValueAtTime() {}, setTargetAtTime() {} };
    connect = <To>(to: To) => to;
    start() {
      played.add(name);
    }
    stop() {}
  };
const context = {
  currentTime: 2,
  decodeAudioData: async () => ({ duration: 8 }),
} as unknown as BaseAudioContext;

beforeEach(() => {
  played = new Set();
  for (const name of [
    "GainNode",
    "WaveShaperNode",
    "OscillatorNode",
    "AudioBufferSourceNode",
  ]) {
    vi.stubGlobal(name, nodeNamed(name));
  }
});

it("rings the alarm as long as the file of the siren is not there", async () => {
  startSound(context, "siren");
  const request = vi.fn(async () => new Response(null, { status: 404 }));
  vi.stubGlobal("fetch", request);
  await expect(loadSound(context, "siren")).rejects.toThrow("404");
  startSound(context, "siren");
  expect([...played]).toEqual(["OscillatorNode"]);

  played.clear();
  request.mockResolvedValue(new Response("the file"));
  await loadSound(context, "siren");
  await loadSound(context, "siren");
  expect(request).toHaveBeenCalledTimes(2);
  expect(startSound(context, "siren", 5).until).toBe(13);
  expect([...played]).toEqual(["AudioBufferSourceNode"]);
});

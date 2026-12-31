import { afterEach, expect, it, vi } from "vitest";
import { startSound } from "./sounds";

const starts: number[] = [];
const stops: number[] = [];
const pitches: [number, number][] = [];
const disconnect = vi.fn();

class AudioNodeStub {
  gain = {
    setValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  };
  connect<To>(to: To) {
    return to;
  }
  disconnect = disconnect;
}

class OscillatorStub extends AudioNodeStub {
  frequency = {
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: (pitch: number, time: number) => {
      pitches.push([pitch, time]);
    },
  };
  start(time: number) {
    starts.push(time);
  }
  stop(time: number) {
    stops.push(time);
  }
}

afterEach(() => vi.unstubAllGlobals());

it("synthesizes eight seconds of siren with four pitch sweeps and no file to load", () => {
  vi.stubGlobal("GainNode", AudioNodeStub);
  vi.stubGlobal("WaveShaperNode", AudioNodeStub);
  vi.stubGlobal("OscillatorNode", OscillatorStub);
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const context = { currentTime: 2 } as BaseAudioContext;
  const playing = startSound(context, "siren", 5);

  expect(starts).toEqual([5]);
  expect(stops).toEqual([13]);
  expect(playing.until).toBe(13);
  expect(pitches).toEqual([
    [1600, 5.85], [680, 7],
    [1600, 7.85], [680, 9],
    [1600, 9.85], [680, 11],
    [1600, 11.85], [680, 13],
  ]);
  expect(fetch).not.toHaveBeenCalled();
  playing.end();
  expect(disconnect).toHaveBeenCalledOnce();
});

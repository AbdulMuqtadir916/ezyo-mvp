/** When it starts, its pitch in hertz, and how long it takes to fade, in seconds. */
type Note = [start: number, pitch: number, seconds: number];
/**
 * What makes one note sound like a bell and another like wood: a few tones at once. Each is
 * so many times the pitch, this loud, and fades after this share of the note.
 */
type Tone = [times: number, volume: number, share: number];

type Sound = { name: string; volume: number; notes: Note[]; tones: Tone[] };

/** Two notes in quick turns, like the bell of a telephone. */
const ringsAt = (...starts: number[]) =>
  starts.flatMap((start) =>
    Array.from({ length: 10 }, (_, index): Note => [
      start + index * 0.04,
      // The same note starts again after a whole number of waves, so they add up.
      index % 2 === 0 ? 1050 : 1312.5,
      0.3,
    ]),
  );

/**
 * Made for Ezyo, as notes and not as files: nobody else has a right to them, and there is
 * nothing to load. Each is as loud as it can be without distortion, and the alarm is the
 * loudest.
 */
export const SOUNDS = {
  // For a busy shop: rings like a telephone, twice. Small speakers play its high tones best.
  alarm: {
    name: "Order alarm",
    volume: 0.53,
    notes: ringsAt(0, 0.6, 1.5, 2.1),
    tones: [
      [1, 1, 1],
      [3, 0.4, 1],
      [5, 0.2, 1],
    ],
  },
  // Three notes for the three syllables of the name, the last one longest.
  ezyo: {
    name: "Ezyo",
    volume: 0.6,
    notes: [
      [0, 988, 0.35],
      [0.13, 1109, 0.35],
      [0.26, 1480, 1.1],
    ],
    tones: [
      [1, 1, 1],
      [2, 0.3, 0.5],
      [3, 0.12, 0.3],
      [0.5, 0.25, 0.8],
    ],
  },
  bell: {
    name: "Counter bell",
    volume: 0.5,
    notes: [
      [0, 2093, 0.9],
      [0.24, 2093, 1.2],
    ],
    tones: [
      [1, 1, 1],
      [1.5, 0.25, 0.6],
      [2.76, 0.35, 0.4],
      [4.1, 0.15, 0.2],
    ],
  },
  door: {
    name: "Doorbell",
    volume: 0.63,
    notes: [
      [0, 880, 1.1],
      [0.45, 698, 1.4],
    ],
    tones: [
      [1, 1, 1],
      [2, 0.4, 0.6],
      [3, 0.2, 0.4],
      [4.2, 0.08, 0.2],
    ],
  },
  wood: {
    name: "Xylophone",
    volume: 0.64,
    notes: [
      [0, 1047, 0.3],
      [0.1, 1319, 0.3],
      [0.2, 1568, 0.3],
      [0.3, 2093, 0.45],
    ],
    tones: [
      [1, 1, 1],
      [3, 0.35, 0.35],
      [6.2, 0.12, 0.15],
    ],
  },
} satisfies Record<string, Sound>;

export type SoundId = keyof typeof SOUNDS;

/** A sound that plays or is about to: when it is over, and the way to end it before that. */
export type Playing = { until: number; end: () => void };

/** Plays it now, or later. Times are seconds on the clock of the context. */
export function startSound(
  context: BaseAudioContext,
  id: SoundId,
  earliest = 0,
): Playing {
  const { volume, notes, tones }: Sound = SOUNDS[id];
  const output = new GainNode(context, { gain: volume });
  output.connect(context.destination);
  const begin = Math.max(context.currentTime, earliest);
  for (const [start, pitch, seconds] of notes) {
    for (const [times, loudness, share] of tones) {
      const from = begin + start;
      const until = from + seconds * share;
      const tone = new OscillatorNode(context, { frequency: pitch * times });
      const level = new GainNode(context, { gain: 0 });
      level.gain.setValueAtTime(0, from);
      // Without this short rise it would click.
      level.gain.linearRampToValueAtTime(loudness, from + 0.005);
      level.gain.exponentialRampToValueAtTime(0.001, until);
      tone.connect(level).connect(output);
      tone.start(from);
      tone.stop(until);
    }
  }
  return {
    until:
      begin + Math.max(...notes.map(([start, , seconds]) => start + seconds)),
    end: () => output.disconnect(),
  };
}

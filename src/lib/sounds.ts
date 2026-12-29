/** When it starts, its pitch in hertz, and how long it takes to fade, in seconds. */
type Note = [start: number, pitch: number, seconds: number];
/**
 * What makes one note sound like a bell and another like wood: a few tones at once. Each is
 * so many times the pitch, this loud, and fades after this share of the note.
 */
type Tone = [times: number, volume: number, share: number];

type Tune = { name: string; volume: number; notes: Note[]; tones: Tone[] };
/** A file in "public". */
type Recording = { name: string; file: string };
type Sound = Tune | Recording | { name: string };

/**
 * The alarm of a shop: two steel bells that are hit in quick turns, in short rings one after
 * the other. Times are in seconds.
 */
const RINGS = 14;
const RING_EVERY = 0.56;
const RING_LASTS = 0.44;
const HIT_EVERY = 0.04;
const BELLS = [1050, 1312.5];
const STEEL: [times: number, volume: number][] = [
  [1, 0.35],
  [2, 0.23],
  [3.01, 0.28],
  [4.2, 0.14],
];
/**
 * Pushes a wave against the limit until it fills it. Nothing can play above that limit, so a
 * full, rough wave is what makes the alarm as strong as a phone can play it.
 */
const PUSHED = Float32Array.from({ length: 2049 }, (_, index) =>
  Math.tanh(8 * (index / 1024 - 1)),
);

/**
 * All but the siren are made for Ezyo, as notes and not as files: nobody else has a right to
 * them, and there is nothing to load. Each is as loud as it can be without distortion, and
 * the alarm is the loudest.
 */
export const SOUNDS = {
  // For a busy shop: hard ringing for eight seconds, see `ringHard`.
  alarm: { name: "Order alarm" },
  // Also eight seconds. By soumages, from Pixabay: ADR-010 has its licence.
  siren: { name: "Siren", file: "/sounds/siren.mp3" },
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

/** The files that are ready to play. */
const recordings = new Map<SoundId, AudioBuffer>();

/** Gets the file of a sound that has one, so that it can play at once. */
export async function loadSound(context: BaseAudioContext, id: SoundId) {
  const sound: Sound = SOUNDS[id];
  if (!("file" in sound) || recordings.has(id)) return;
  const response = await fetch(sound.file);
  if (!response.ok) throw new Error(`${sound.file}: ${response.status}`);
  const file = await response.arrayBuffer();
  recordings.set(id, await context.decodeAudioData(file));
}

/**
 * Plays it now, or later. Times are seconds on the clock of the context. As long as the file
 * of a sound is not there, the alarm rings: an order is never silent.
 */
export function startSound(
  context: BaseAudioContext,
  id: SoundId,
  earliest = 0,
): Playing {
  const sound: Sound = SOUNDS[id];
  const recording = recordings.get(id);
  const output = new GainNode(context);
  output.connect(context.destination);
  const begin = Math.max(context.currentTime, earliest);
  const until =
    "notes" in sound
      ? playNotes(context, sound, output, begin)
      : recording
        ? playRecording(context, recording, output, begin)
        : ringHard(context, output, begin);
  return { until, end: () => output.disconnect() };
}

function playNotes(
  context: BaseAudioContext,
  { volume, notes, tones }: Tune,
  output: GainNode,
  begin: number,
) {
  output.gain.value = volume;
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
  return (
    begin + Math.max(...notes.map(([start, , seconds]) => start + seconds))
  );
}

/** What goes through it comes out as strong as a phone can play it. */
function pushInto(context: BaseAudioContext, output: GainNode) {
  const limit = new WaveShaperNode(context, {
    curve: PUSHED,
    oversample: "4x",
  });
  output.gain.value = 0.86;
  limit.connect(output);
  return limit;
}

/** As it is, a recording is quiet next to the alarm. Half of the push keeps its character. */
function playRecording(
  context: BaseAudioContext,
  recording: AudioBuffer,
  output: GainNode,
  begin: number,
) {
  const player = new AudioBufferSourceNode(context, { buffer: recording });
  const half = new GainNode(context, { gain: 0.5 });
  player.connect(half).connect(pushInto(context, output));
  player.start(begin);
  return begin + recording.duration;
}

function ringHard(context: BaseAudioContext, output: GainNode, begin: number) {
  const until = begin + RINGS * RING_EVERY;
  const limit = pushInto(context, output);
  BELLS.forEach((pitch, bell) => {
    const level = new GainNode(context, { gain: 0 });
    level.connect(limit);
    for (let ring = 0; ring < RINGS; ring++) {
      const start = begin + ring * RING_EVERY;
      for (
        let hit = start + bell * HIT_EVERY;
        hit < start + RING_LASTS;
        hit += BELLS.length * HIT_EVERY
      ) {
        level.gain.setValueAtTime(1, hit);
        level.gain.setTargetAtTime(0, hit, 0.1);
      }
      level.gain.setTargetAtTime(0, start + RING_LASTS, 0.02);
    }
    for (const [times, volume] of STEEL) {
      const tone = new OscillatorNode(context, { frequency: pitch * times });
      tone.connect(new GainNode(context, { gain: volume })).connect(level);
      tone.start(begin);
      tone.stop(until);
    }
  });
  return until;
}

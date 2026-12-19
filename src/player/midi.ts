import type { Document } from "../core/index.js";
import { actualNotePerBeat } from "../core/index.js";
import { compileArrangement, melodyPitchSpans, skipInitialArrangementRests, type Arrangement, type Melody } from "./melody.js";

export interface MidiExportOptions {
  omitInitialRests?: boolean;
}

const HEADER_CHUNK_TYPE = [0x4d, 0x54, 0x68, 0x64];
const HEADER_CHUNK_LENGTH = [0x00, 0x00, 0x00, 0x06];
const HEADER_CHUNK_FORMAT1 = [0x00, 0x01];
const TRACK_CHUNK_TYPE = [0x4d, 0x54, 0x72, 0x6b];
const MESSAGE_NOTEON_PREFIX = 0x90;
const MESSAGE_NOTEOFF_PREFIX = 0x80;
const MESSAGE_PROGRAMCHANGE_PREFIX = 0xc0;
const META_EVENT_PREFIX = 0xff;
const META_EVENT_END = 0x2f;
const META_EVENT_TIMESIG = 0x58;
const META_EVENT_TEMPO = 0x51;
const META_TIMESIG_CC = 0x18;
const META_TIMESIG_BB = 0x08;
const TICKS_PER_QUARTER_NOTE = 96;
const TICKS_PER_NOTE = TICKS_PER_QUARTER_NOTE * 4;
const DEFAULT_VELOCITY = 64;
const DRUM_CHANNEL = 9;
const MELODIC_CHANNELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15] as const;

function toBytes(number: number, byteCount: number): number[] {
  const bytes: number[] = [];
  let current = number;
  for (let i = 0; i < byteCount; i += 1) {
    bytes[byteCount - 1 - i] = current & 0xff;
    current >>= 8;
  }
  return bytes;
}

function toVarInt(number: number): number[] {
  if (number < 0) {
    throw new Error("Negative numbers are not supported in MIDI variable integers.");
  }
  const bytes: number[] = [];
  let current = number;
  do {
    let byte = current & 0x7f;
    current >>= 7;
    if (bytes.length > 0) {
      byte |= 0x80;
    }
    bytes.push(byte);
  } while (current > 0);
  return bytes.reverse();
}

interface MIDIEvent {
  toBytes(): number[];
}

class MIDIMetaEvent implements MIDIEvent {
  constructor(
    private readonly type: number,
    private readonly data: number[] = [],
  ) {}

  toBytes(): number[] {
    return [0, META_EVENT_PREFIX, this.type, ...toVarInt(this.data.length), ...this.data];
  }
}

class MIDINoteEvent implements MIDIEvent {
  constructor(
    private readonly delta: number,
    private readonly type: number,
    private readonly channel: number,
    private readonly note: number,
    private readonly velocity: number,
  ) {}

  toBytes(): number[] {
    return [...toVarInt(this.delta), this.type | this.channel, this.note, this.velocity];
  }
}

class MIDITrack {
  private readonly events: MIDIEvent[] = [];

  constructor(
    private readonly channel: number,
    private readonly program: number | null,
  ) {}

  addEvent(event: MIDIEvent) {
    this.events.push(event);
  }

  noteOn(deltaTicks: number, note: number, velocity: number) {
    this.addEvent(new MIDINoteEvent(deltaTicks, MESSAGE_NOTEON_PREFIX, this.channel, note, velocity));
  }

  noteOff(deltaTicks: number, note: number) {
    this.addEvent(new MIDINoteEvent(deltaTicks, MESSAGE_NOTEOFF_PREFIX, this.channel, note, 0));
  }

  toBytes(): number[] {
    const bytes: number[] = [];
    if (this.channel >= 0 && this.program !== null) {
      bytes.push(0, MESSAGE_PROGRAMCHANGE_PREFIX | this.channel, this.program);
    }
    for (const event of this.events) {
      bytes.push(...event.toBytes());
    }
    bytes.push(...new MIDIMetaEvent(META_EVENT_END).toBytes());
    return [...TRACK_CHUNK_TYPE, ...toBytes(bytes.length, 4), ...bytes];
  }
}

function buildMetaTrack(source: Pick<Melody, "tempo" | "beatsPerMeasure" | "beatsPerWholeNote">): number[] {
  const track = new MIDITrack(-1, 0);
  const tempoBytes = toBytes(Math.round((60000000 / source.tempo) * (source.beatsPerWholeNote / 4)), 3);
  track.addEvent(new MIDIMetaEvent(META_EVENT_TEMPO, tempoBytes));
  const timeSignature = {
    beatsPerMeasure: source.beatsPerMeasure as 2 | 3 | 4 | 6 | 9 | 12,
    beatsPerWholeNote: source.beatsPerWholeNote as 2 | 4 | 8 | 16,
  };
  const timeSigBytes = [
    source.beatsPerMeasure,
    Math.log2(source.beatsPerWholeNote),
    META_TIMESIG_CC * actualNotePerBeat(timeSignature) * 4,
    META_TIMESIG_BB,
  ];
  track.addEvent(new MIDIMetaEvent(META_EVENT_TIMESIG, timeSigBytes));
  return track.toBytes();
}

function buildMusicTrack(melody: Melody & { volume?: number }, program: number, channel: number): number[] {
  const drum = program >= 128;
  const track = new MIDITrack(drum ? DRUM_CHANNEL : channel, drum ? null : program);
  const volume = "volume" in melody && typeof melody.volume === "number" ? melody.volume : 1;
  const events = melodyPitchSpans(melody.notes)
    .flatMap((span) => [
      { tick: Math.round(span.offset * TICKS_PER_NOTE), kind: "on" as const, note: span.note, velocity: span.velocity },
      { tick: Math.round((span.offset + span.duration) * TICKS_PER_NOTE), kind: "off" as const, note: span.note },
    ])
    // Spans are in attack order. Stable sorting by tick releases earlier spans
    // before a repeated attack, even when thirds sum to slightly different times.
    .sort((left, right) => left.tick - right.tick);
  let previousTick = 0;
  for (const event of events) {
    const deltaTicks = event.tick - previousTick;
    if (event.kind === "on") {
      track.noteOn(deltaTicks, event.note, Math.max(0, Math.min(127, Math.round((event.velocity ?? DEFAULT_VELOCITY) * volume))));
    } else {
      track.noteOff(deltaTicks, event.note);
    }
    previousTick = event.tick;
  }
  return track.toBytes();
}

function labelChannel(trackName: string): number | null {
  return /^T(?:[1-9]|1[1-6])$/.test(trackName) ? Number(trackName.slice(1)) - 1 : null;
}

function musicChannelForTrack(trackName: string, usedChannels: Set<number>, program: number): number {
  if (program >= 128) {
    return DRUM_CHANNEL;
  }
  const labeledChannel = labelChannel(trackName);
  if (labeledChannel !== null) {
    usedChannels.add(labeledChannel);
    return labeledChannel;
  }
  const channel = MELODIC_CHANNELS.find((candidate) => !usedChannels.has(candidate));
  if (channel === undefined) {
    throw new Error(`MIDI export supports at most ${MELODIC_CHANNELS.length} melodic tracks.`);
  }
  usedChannels.add(channel);
  return channel;
}

function buildArrangementTracks(arrangement: Arrangement): number[][] {
  const usedChannels = new Set(
    arrangement.tracks
      .map((track) => labelChannel(track.name))
      .filter((channel): channel is number => channel !== null),
  );
  return arrangement.tracks.map((track) => buildMusicTrack(track, track.program, musicChannelForTrack(track.name, usedChannels, track.program)));
}

export function exportMidiBytes(document: Document, program = 0, options: MidiExportOptions = {}): Uint8Array {
  const compiled = compileArrangement(document, program);
  const arrangement = options.omitInitialRests ? skipInitialArrangementRests(compiled) : compiled;
  return arrangementMidiBytes(arrangement);
}

export function arrangementMidiBytes(arrangement: Arrangement): Uint8Array {
  const tracks = [buildMetaTrack(arrangement), ...buildArrangementTracks(arrangement)];
  const bytes = [
    ...HEADER_CHUNK_TYPE,
    ...HEADER_CHUNK_LENGTH,
    ...HEADER_CHUNK_FORMAT1,
    ...toBytes(tracks.length, 2),
    ...toBytes(TICKS_PER_QUARTER_NOTE, 2),
    ...tracks.flat(),
  ];
  return new Uint8Array(bytes);
}

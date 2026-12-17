import { groupScoreLines, type Document as ScoreDocument } from "../core/index.js";
import type { Arrangement } from "../player/index.js";

/** A monotonic cursor over the same expanded arrangement used by audio export. */
export function createVideoTimeline(arrangement: Arrangement) {
  const secondsPerWhole = 60 / arrangement.tempo * arrangement.beatsPerWholeNote;
  const events = arrangement.tracks.flatMap(track => {
    let offset = 0;
    return track.notes.flatMap(note => {
      const start = offset * secondsPerWhole;
      offset += note.duration;
      return note.index < 0 ? [] : [
        { time: start, index: note.index, delta: 1 },
        { time: offset * secondsPerWhole, index: note.index, delta: -1 },
      ];
    });
  }).sort((a, b) => a.time - b.time || a.delta - b.delta);
  const active = new Map<number, number>();
  let cursor = 0;
  return (seconds: number): number[] => {
    while (cursor < events.length && events[cursor]!.time <= seconds + 1e-9) {
      const event = events[cursor++]!;
      const count = (active.get(event.index) ?? 0) + event.delta;
      if (count > 0) active.set(event.index, count);
      else active.delete(event.index);
    }
    return [...active.keys()].sort((a, b) => a - b);
  };
}

export interface VideoBounds { top: number; bottom: number }

const VIEW_PADDING = 40;

/** Measure once per simultaneous group so changing highlights cannot change its framing. */
export function createVideoViewport(score: ScoreDocument, notes: ReadonlyMap<number, VideoBounds>, baseHeight: number, scoreHeight: number) {
  const groups = new Map<number, VideoBounds>();
  for (const lines of groupScoreLines(score.score)) {
    const bounds = { top: Infinity, bottom: -Infinity };
    for (const line of lines) {
      for (const measure of line.measures) {
        for (const note of measure.notes) {
          const rect = notes.get(note.index);
          if (!rect) continue;
          bounds.top = Math.min(bounds.top, rect.top);
          bounds.bottom = Math.max(bounds.bottom, rect.bottom);
          groups.set(note.index, bounds);
        }
      }
    }
  }

  let openingGroup: VideoBounds | undefined;
  let viewport: { top: number; height: number } | undefined;
  return (indices: number[]) => {
    const active = indices.flatMap(index => groups.has(index) ? [groups.get(index)!] : []);
    if (!active.length) return viewport ?? { top: 0, height: baseHeight };
    // Initial rest trimming can make the first played group differ from the first written one.
    if (!viewport && !score.header.hidden) openingGroup = active[0];
    const bottom = Math.max(...active.map(group => group.bottom));
    if (openingGroup && active.includes(openingGroup)) {
      viewport = { top: 0, height: Math.max(baseHeight, bottom + VIEW_PADDING) };
    } else {
      openingGroup = undefined;
      const top = Math.min(...active.map(group => group.top));
      const height = Math.max(baseHeight, bottom - top + 2 * VIEW_PADDING);
      viewport = { top: followVideoNotes(viewport?.top ?? 0, height, scoreHeight, active), height };
    }
    return viewport;
  };
}

/** Keep a stable viewport until the active notes leave it, including repeat jumps. */
export function followVideoNotes(previousTop: number, height: number, scoreHeight: number, bounds: VideoBounds[]) {
  if (!bounds.length) return previousTop;
  const top = Math.min(...bounds.map(b => b.top));
  const bottom = Math.max(...bounds.map(b => b.bottom));
  const padding = Math.min(VIEW_PADDING, height / 8);
  if (top >= previousTop + padding && bottom <= previousTop + height - padding) return previousTop;
  return Math.max(0, Math.min(top - padding, scoreHeight - height));
}

export function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
    if (signal.aborted) abort();
  });
}

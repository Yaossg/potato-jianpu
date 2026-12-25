import {
  AudioSample, AudioSampleSource, BufferTarget, CanvasSource, Mp4OutputFormat,
  Output, Quality, WebMOutputFormat, canEncodeAudio, canEncodeVideo,
} from "mediabunny";
import type { Document as ScoreDocument } from "../core/index.js";
import { compileArrangement, skipInitialArrangementRests } from "../player/index.js";
import { renderSvg, type RenderOptions } from "../renderer/index.js";
import { renderDocumentPcm, type BrowserAudioExportOptions } from "./audio-export.js";
import { embedPngExportFonts } from "./svg-fonts.js";
import { VIDEO_BITRATES, type VideoSettings } from "./video-settings.js";
import { abortable, createVideoTimeline, createVideoViewport, type VideoBounds } from "./video-timeline.js";

export type VideoExportPhase = "preparing" | "rendering" | "finalizing";
export interface VideoExportOptions extends BrowserAudioExportOptions {
  settings: VideoSettings;
  signal: AbortSignal;
  renderOptions: RenderOptions;
  onProgress: (phase: VideoExportPhase, progress: number) => void;
}

const SAMPLE_RATE = 48000;
const AUDIO_QUALITY = new Quality({ bitrate: 128_000 });

export class VideoUnsupportedError extends Error {}

async function chooseFormat(format: VideoSettings["format"], width: number, height: number, frameRate: number, quality: Quality) {
  for (const candidate of [
    { extension: "mp4", video: "avc", audio: "aac" },
    { extension: "webm", video: "vp9", audio: "opus" },
    { extension: "webm", video: "vp8", audio: "opus" },
  ] as const) {
    if (format !== "auto" && candidate.extension !== format) continue;
    if (candidate.extension === "mp4" && (width % 2 !== 0 || height % 2 !== 0)) continue;
    const [video, audio] = await Promise.all([
      canEncodeVideo(candidate.video, { width, height, frameRate, quality }),
      canEncodeAudio(candidate.audio, { sampleRate: SAMPLE_RATE, numberOfChannels: 2, quality: AUDIO_QUALITY }),
    ]);
    if (video && audio) return candidate;
  }
  throw new VideoUnsupportedError();
}

const NOTE_PAD = 4; // Include strokes and italic glyph overhangs outside the SVG bounding box.
const SPRITE_GAP = 8;

interface NoteSprite extends VideoBounds {
  left: number;
  right: number;
  node: SVGGraphicsElement;
  transform: DOMMatrix;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Pack separate normal and red copies below the score in the same vector image.
 * Keeping each note isolated avoids coloring adjacent notes whose boxes overlap. */
function packNotes(root: SVGSVGElement, notes: Map<number, NoteSprite>, scoreWidth: number, scoreHeight: number) {
  let x = 0;
  let y = Math.ceil(scoreHeight) + SPRITE_GAP;
  let rowHeight = 0;
  let width = Math.ceil(scoreWidth);
  for (const note of notes.values()) {
    const pairWidth = 2 * (note.width + SPRITE_GAP);
    if (x && x + pairWidth > width) {
      x = 0;
      y += rowHeight + SPRITE_GAP;
      rowHeight = 0;
    }
    note.x = x;
    note.y = y;
    const { a, b, c, d, e, f } = note.transform;
    const normal = note.node;
    const active = normal.cloneNode(true) as SVGGraphicsElement;
    active.classList.add("active");
    for (const node of [normal, active]) {
      node.setAttribute("transform", `matrix(${a} ${b} ${c} ${d} ${e + x + NOTE_PAD - note.left} ${f + y + NOTE_PAD - note.top})`);
      root.appendChild(node);
      x += note.width + SPRITE_GAP;
    }
    width = Math.max(x, width);
    rowHeight = Math.max(rowHeight, note.height);
  }
  const height = y + rowHeight;
  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  root.setAttribute("viewBox", `0 0 ${width} ${height}`);
}

/** Decode fonts and score just once. Only the output viewport is a bitmap. */
async function createScorePainter(score: ScoreDocument, options: VideoExportOptions) {
  const { width, height } = options.settings.size;
  const { highlight } = options.settings;
  const svgText = await abortable(embedPngExportFonts(renderSvg(score, {
    ...options.renderOptions, activeNoteIndices: [], activeNoteIndex: undefined,
  })), options.signal);
  const root = new DOMParser().parseFromString(svgText, "image/svg+xml").documentElement as unknown as SVGSVGElement;
  const scoreWidth = Number(root.getAttribute("width"));
  const scoreHeight = Number(root.getAttribute("height"));
  const holder = document.createElement("div");
  holder.setAttribute("aria-hidden", "true");
  holder.style.cssText = "position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none";
  holder.appendChild(root);
  document.body.appendChild(holder);
  const notes = new Map<number, NoteSprite>();
  try {
    root.getBoundingClientRect();
    await abortable(document.fonts.ready, options.signal);
    const rootRect = root.getBoundingClientRect();
    const scale = scoreWidth / rootRect.width;
    root.querySelectorAll<SVGGraphicsElement>("[data-note-index]").forEach(node => {
      const index = Number(node.getAttribute("data-note-index"));
      const rect = node.getBoundingClientRect();
      const top = (rect.top - rootRect.top) * scale;
      const bottom = (rect.bottom - rootRect.top) * scale;
      const left = (rect.left - rootRect.left) * scale;
      const right = (rect.right - rootRect.left) * scale;
      notes.set(index, { node, transform: node.getCTM()!, left, right, top, bottom,
        x: 0, y: 0, width: Math.ceil(right - left) + 2 * NOTE_PAD, height: Math.ceil(bottom - top) + 2 * NOTE_PAD });
    });
  } finally {
    holder.remove();
  }
  if (highlight) packNotes(root, notes, scoreWidth, scoreHeight);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" }));
  const image = new Image();
  try {
    image.src = url;
    await abortable(image.decode(), options.signal);
  } finally {
    URL.revokeObjectURL(url);
  }
  const viewport = createVideoViewport(score, notes, scoreWidth * height / width, scoreHeight);
  let lastTop = 0;
  let lastKey: string | undefined;
  let lastHeight = 0;
  let previous: NoteSprite[] = [];
  return (indices: number[]) => {
    const key = indices.join(",");
    if (key === lastKey) return;
    const active = indices.flatMap(index => notes.has(index) ? [notes.get(index)!] : []);
    const { top: origin, height: viewHeight } = viewport(indices);
    const viewWidth = viewHeight * width / height;
    const moved = lastKey === undefined || origin !== lastTop || viewHeight !== lastHeight;
    lastTop = origin;
    lastHeight = viewHeight;
    lastKey = key;
    if (!highlight && !moved) return;
    const scale = height / viewHeight;
    const left = (scoreWidth - viewWidth) / 2;
    // Redraw the old and new highlights, including any overlapping notes.
    const dirty = moved ? [] : [...previous, ...active];
    previous = active;
    return (context: CanvasRenderingContext2D) => {
      if (dirty.length) {
        context.save();
        context.beginPath();
        for (const note of dirty) {
          context.rect(Math.floor((note.left - left - NOTE_PAD) * scale), Math.floor((note.top - origin - NOTE_PAD) * scale),
            Math.ceil(note.width * scale) + 1, Math.ceil(note.height * scale) + 1);
        }
        context.clip();
      }
      context.fillStyle = options.renderOptions.background || "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, scoreWidth, scoreHeight, -left * scale, -origin * scale, scoreWidth * scale, scoreHeight * scale);
      if (highlight) {
        const selected = new Set(indices);
        const margin = 2 * NOTE_PAD + 2 / scale;
        for (const [index, note] of notes) {
          if (note.bottom + NOTE_PAD < origin || note.top - NOTE_PAD > origin + viewHeight) continue;
          if (dirty.length && !dirty.some(other =>
            note.left <= other.right + margin && note.right >= other.left - margin &&
            note.top <= other.bottom + margin && note.bottom >= other.top - margin)) continue;
          const x = note.x + (selected.has(index) ? note.width + SPRITE_GAP : 0);
          context.drawImage(image, x, note.y, note.width, note.height,
            (note.left - left - NOTE_PAD) * scale, (note.top - origin - NOTE_PAD) * scale, note.width * scale, note.height * scale);
        }
      }
      if (dirty.length) context.restore();
    };
  };
}

export async function exportBrowserVideo(score: ScoreDocument, options: VideoExportOptions) {
  const { signal, onProgress, settings } = options;
  const { width, height } = settings.size;
  const { frameRate } = settings;
  const variable = settings.frameRateMode === "variable";
  const quality = new Quality({ bitrate: VIDEO_BITRATES[settings.quality] });
  signal.throwIfAborted();
  onProgress("preparing", 0);
  const format = await abortable(chooseFormat(settings.format, width, height, frameRate, quality), signal);
  const compiled = compileArrangement(score, options.program);
  const arrangement = options.omitInitialRests ? skipInitialArrangementRests(compiled) : compiled;
  const activeAt = createVideoTimeline(arrangement);
  const audio = await abortable(renderDocumentPcm(score, {
    ...options, sampleRate: SAMPLE_RATE,
    onLoadStatus: status => { if (!signal.aborted) options.onLoadStatus?.(status); },
  }, "Video"), signal);
  const paint = await createScorePainter(score, options);
  signal.throwIfAborted();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  const output = new Output({
    format: format.extension === "mp4" ? new Mp4OutputFormat() : new WebMOutputFormat(),
    target: new BufferTarget(),
  });
  const videoSource = new CanvasSource(canvas, { codec: format.video, quality });
  const audioSource = new AudioSampleSource({ codec: format.audio, quality: AUDIO_QUALITY });
  output.addVideoTrack(videoSource, variable ? undefined : { frameRate });
  output.addAudioTrack(audioSource);
  const cancel = () => { void output.cancel().catch(() => {}); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    signal.throwIfAborted();
    await output.start();
    const duration = audio.frames / audio.sampleRate;
    const frameCount = Math.ceil(audio.frames * frameRate / audio.sampleRate);
    let audioCursor = 0;
    let yieldedAt = performance.now();
    // Both modes reuse the canvas. Only VFR merges identical frames, for up to two seconds.
    let startFrame = 0;
    paint(activeAt(0))!(context);
    for (let frame = 1; frame <= frameCount; frame++) {
      signal.throwIfAborted();
      const end = Math.min(frame / frameRate, duration);
      const drawNext = frame < frameCount ? paint(activeAt(end)) : undefined;
      if (variable && !drawNext && frame < frameCount && frame - startFrame < frameRate * 2) continue;
      const timestamp = startFrame / frameRate;
      // CFR keeps the last frame whole even when the audio ends between frames.
      await videoSource.add(timestamp, variable ? end - timestamp : 1 / frameRate);
      signal.throwIfAborted();
      // Interleave audio and video so the muxer need not buffer a whole track.
      const audioEnd = Math.min(audio.frames, Math.round(end * audio.sampleRate));
      if (audioEnd > audioCursor) {
        const sample = new AudioSample({
          data: audio.pcm.subarray(audioCursor * 2, audioEnd * 2), format: "s16",
          numberOfChannels: 2, sampleRate: audio.sampleRate, timestamp: audioCursor / audio.sampleRate,
        });
        try { await audioSource.add(sample); } finally { sample.close(); }
        audioCursor = audioEnd;
      }
      signal.throwIfAborted();
      drawNext?.(context);
      startFrame = frame;
      if (performance.now() - yieldedAt > 40 || frame === frameCount) {
        onProgress("rendering", frame / frameCount);
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        yieldedAt = performance.now();
      }
    }
    signal.throwIfAborted();
    videoSource.close();
    audioSource.close();
    onProgress("finalizing", 1);
    await output.finalize();
    signal.throwIfAborted();
    return { blob: new Blob([output.target.buffer!], { type: `video/${format.extension}` }), extension: format.extension };
  } finally {
    signal.removeEventListener("abort", cancel);
    if (output.state !== "finalized") await output.cancel();
    canvas.width = canvas.height = 0;
  }
}

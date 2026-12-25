import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import * as core from "../dist/core/index.js";
import * as player from "../dist/player/index.js";
import * as renderer from "../dist/renderer/index.js";
import { parse } from "../dist/parser/index.js";

async function load(name, imports = {}, globals = {}) {
  const source = await readFile(new URL(`../src/web/${name}.ts`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  vm.runInNewContext(outputText, { exports, setTimeout, performance, ...globals, require(path) {
    assert.ok(path in imports, `unexpected import ${path}`);
    return imports[path];
  } });
  return exports;
}
const timeline = await load("video-timeline", { "../core/index.js": core });
const videoSettings = await load("video-settings");
const { DEFAULT_VIDEO_SETTINGS } = videoSettings;
function score(source) {
  const result = parse(source);
  assert.equal(result.ok, true);
  return result.value;
}

test("video highlights sustained simultaneous voices and clears them during the release tail", () => {
  const arrangement = player.compileArrangement(score("tempo: 120\n===\nT1: 1 - 2 - |\nT2: 3 4 5 6 |"));
  const at = timeline.createVideoTimeline(arrangement);
  const [first, second] = arrangement.tracks;
  assert.deepEqual([...at(0)], [first.notes[0].index, second.notes[0].index]);
  assert.deepEqual([...at(0.5)], [first.notes[0].index, second.notes[1].index]);
  assert.deepEqual([...at(1)], [first.notes[1].index, second.notes[2].index]);
  assert.deepEqual([...at(2)], []);
});

test("video follows expanded repeats, ornaments, and shared initial-rest trimming", () => {
  for (const source of ["tempo: 120\n===\n|: 1 2 3 4 :|", "tempo: 120\n===\n0 1(tr) 2 3 |"] ) {
    const arrangement = player.skipInitialArrangementRests(player.compileArrangement(score(source)));
    const at = timeline.createVideoTimeline(arrangement);
    let time = 0;
    for (const note of arrangement.tracks[0].notes) {
      assert.deepEqual([...at(time + 1e-6)], [note.index]);
      time += note.duration * 60 / arrangement.tempo * arrangement.beatsPerWholeNote;
    }
    assert.deepEqual([...at(time)], []);
  }
});

test("viewport follows forward and repeat-back jumps without moving for every note", () => {
  assert.equal(timeline.followVideoNotes(0, 450, 1600, [{ top: 100, bottom: 140 }]), 0);
  const next = timeline.followVideoNotes(0, 450, 1600, [{ top: 700, bottom: 740 }]);
  assert.equal(next, 660);
  assert.equal(timeline.followVideoNotes(next, 450, 1600, [{ top: 720, bottom: 760 }]), next);
  assert.equal(timeline.followVideoNotes(next, 450, 1600, [{ top: 100, bottom: 140 }]), 60);
  assert.equal(timeline.followVideoNotes(next, 450, 1600, []), next);
});

async function harness({
  supported = ["avc", "aac"], cancelAtFrame, failFinalize = false,
  frames = 24001, noteTops = [100, 100], source = "1 2 3 4",
} = {}) {
  const controller = new AbortController();
  const state = { video: [], audio: [], images: 0, disposed: 0, removed: 0, pcmCalls: 0, progress: [], probes: [], highlights: 0, svgAttributes: {} };
  state.draws = [];
  const root = {
    getAttribute: name => name === "width" ? "800" : "1200",
    setAttribute(name, value) { state.svgAttributes[name] = value; },
    getBoundingClientRect: () => ({ width: 800, left: 0, top: 0 }),
    appendChild() {},
    querySelectorAll: () => noteTops.map((top, index) => ({
      getAttribute: () => String(index),
      getBoundingClientRect: () => ({ left: 50, right: 70, top, bottom: top + 30 }),
      getCTM: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
      setAttribute() {},
      cloneNode() { return { setAttribute() {}, classList: { add() { state.highlights++; } } }; },
    })),
  };
  const context = {
    save() {}, beginPath() {}, rect() {}, clip() {}, restore() {},
    fillRect() { state.draws.push([]); },
    drawImage(_image, ...args) { state.draws.at(-1).push(args); },
  };
  const modules = {
    mediabunny: {
      canEncodeVideo: async (codec, { quality, ...options }) => {
        state.probes.push({ codec, ...options, bitrate: quality.bitrate });
        return supported.includes(codec);
      },
      canEncodeAudio: async codec => supported.includes(codec),
      Quality: class { constructor(options) { Object.assign(this, options); } },
      BufferTarget: class {}, Mp4OutputFormat: class {}, WebMOutputFormat: class {},
      Output: class {
        state = "pending";
        target = { buffer: new ArrayBuffer(1) };
        constructor() { state.output = this; }
        addVideoTrack(_source, metadata) { state.frameRate = metadata?.frameRate; }
        addAudioTrack() {}
        async start() { this.state = "started"; }
        async finalize() { if (failFinalize) throw Error("encoder failure"); this.state = "finalized"; }
        async cancel() { this.state = "canceled"; }
      },
      CanvasSource: class {
        constructor({ width, height }, { codec, quality }) {
          state.canvas = { width, height, codec, bitrate: quality.bitrate };
        }
        async add(time, duration) {
          state.video.push({ time, duration, draw: state.draws.length });
          if (state.video.length === cancelAtFrame) controller.abort();
        }
        close() {}
      },
      AudioSampleSource: class { async add(sample) { state.audio.push(sample); } close() {} },
      AudioSample: class {
        constructor(init) { Object.assign(this, init); }
        close() { state.disposed++; }
      },
    },
    "../player/index.js": player,
    "../renderer/index.js": renderer,
    "./audio-export.js": { async renderDocumentPcm() {
      state.pcmCalls++;
      return { frames, sampleRate: 48000, pcm: new Int16Array(frames * 2) };
    } },
    "./svg-fonts.js": { embedPngExportFonts: async text => text },
    "./video-settings.js": videoSettings,
    "./video-timeline.js": timeline,
  };
  const exporter = await load("video-export", modules, {
    Blob, URL,
    Image: class { async decode() { state.images++; } },
    DOMParser: class { parseFromString() { return { documentElement: root }; } },
    XMLSerializer: class { serializeToString() { return "<svg/>"; } },
    document: {
      fonts: { ready: Promise.resolve() }, body: { appendChild() {} },
      createElement: name => name === "canvas" ? { getContext: () => context } : {
        style: {}, setAttribute() {}, appendChild() {}, remove() { state.removed++; },
      },
    },
  });
  const run = (settings = DEFAULT_VIDEO_SETTINGS) => exporter.exportBrowserVideo(score(source), {
    signal: controller.signal, renderOptions: {}, settings,
    onProgress: phase => state.progress.push(phase),
  });
  return { run, state, exporter };
}

test("video chooses MP4 only when both encoders work, otherwise falls back to WebM", async () => {
  for (const [supported, expected] of [[ ["avc", "aac"], "mp4" ], [ ["avc", "vp9", "opus"], "webm" ]]) {
    const { run, state } = await harness({ supported });
    const result = await run();
    assert.equal(result.extension, expected);
    assert.equal(result.blob.type, `video/${expected}`);
    assert.equal(DEFAULT_VIDEO_SETTINGS.frameRateMode, "constant");
    assert.equal(state.frameRate, 30);
    assert.equal(state.video.length, 16, "a partial final frame gets a full interval");
    for (const [i, frame] of state.video.entries()) {
      assert.equal(frame.time, i / 30);
      assert.equal(frame.duration, 1 / 30);
      assert.equal(frame.draw, i < 15 ? 1 : 2);
    }
    assert.equal(state.audio[0].timestamp, 0);
    assert.equal(state.audio.at(-1).timestamp, 0.5);
    assert.equal(state.audio.reduce((sum, sample) => sum + sample.data.length / 2, 0), 24001);
    assert.equal(state.disposed, state.audio.length);
    assert.equal(state.output.state, "finalized");
    assert.equal(state.removed, 1);
    assert.ok(state.highlights > 0);
    assert.equal(state.images, 1);
    assert.equal(state.draws.length, 2);
    const [first, second] = state.draws;
    assert.ok(first[1][0] > second[1][0], "first note switches to its normal copy");
    assert.ok(first[2][0] < second[2][0], "second note switches to its highlighted copy");
    assert.deepEqual(first[1].slice(4), first[2].slice(4), "overlapping notes retain their positions");
  }
});

test("video applies the chosen dimensions, frame rate, bitrate, format, and highlighting", async () => {
  const { run, state } = await harness({ supported: ["avc", "aac", "vp9", "opus"] });
  const dimensions = { width: 1000, height: 1778 };
  const result = await run({ size: dimensions, frameRate: 60, frameRateMode: "variable", quality: "videoQualityHigh", format: "mp4", highlight: false });
  assert.equal(result.extension, "mp4");
  const bitrate = 8_000_000;
  assert.deepEqual(state.probes, [{ codec: "avc", ...dimensions, frameRate: 60, bitrate }]);
  assert.deepEqual(state.canvas, { codec: "avc", ...dimensions, bitrate });
  assert.equal(state.draws[0][0][6], dimensions.width);
  assert.equal(state.frameRate, undefined, "muxer must preserve variable durations");
  assert.equal(state.video.length, 1);
  assert.equal(state.draws.length, 1);
  assert.equal(state.video[0].duration, 24001 / 48000);
  assert.equal(state.highlights, 0);
});

test("both frame rate modes switch highlights on the same grid and clear the release tail", async () => {
  for (const frameRate of [24, 30, 60]) {
    const options = { source: "tempo: 112\n===\n1 2", frames: 48000 * 3 };
    const { run, state } = await harness(options);
    await run({ ...DEFAULT_VIDEO_SETTINGS, frameRate, frameRateMode: "variable" });
    assert.equal(state.frameRate, undefined);
    const grid = beat => Math.ceil(beat * 60 / 112 * frameRate) / frameRate;
    assert.deepEqual(state.video.map(frame => frame.time), [0, grid(1), grid(2)]);
    assert.equal(state.video.at(-1).duration, 3 - grid(2));
    assert.equal(state.draws.at(-1)[1][0], state.draws[1][1][0]);
    assert.equal(state.draws.at(-1)[2][0], state.draws[0][2][0]);

    const fixed = await harness(options);
    await fixed.run({ ...DEFAULT_VIDEO_SETTINGS, frameRate });
    assert.equal(fixed.state.frameRate, frameRate);
    assert.equal(fixed.state.video.length, 3 * frameRate);
    assert.deepEqual(fixed.state.draws, state.draws);
    for (const [i, frame] of fixed.state.video.entries()) {
      assert.equal(frame.time, i / frameRate);
      assert.equal(frame.duration, 1 / frameRate);
      assert.equal(frame.draw, state.video.findLast(sample => sample.time <= frame.time).draw);
    }
  }
});

test("unhighlighted video still follows notes and limits long holds without losing audio", async () => {
  const { run, state } = await harness({ frames: 5 * 48000, source: "1\n2", noteTops: [100, 900] });
  await run({ ...DEFAULT_VIDEO_SETTINGS, frameRateMode: "variable", highlight: false });
  assert.deepEqual(state.video.map(frame => frame.time), [0, 0.5, 2.5, 4.5]);
  assert.equal(state.draws.length, 2);
  assert.ok(state.draws[1][0][5] < 0);
  assert.deepEqual(state.audio.map(sample => sample.timestamp), [0, 0.5, 2.5, 4.5]);
  assert.equal(state.audio.reduce((sum, sample) => sum + sample.data.length / 2, 0), 5 * 48000);
});

test("a higher annotation later on a line does not move the video after scrolling", async () => {
  for (const highlight of [true, false]) {
    const { run, state } = await harness({
      frames: 2 * 48000, source: "1\n2 3(tr) 4", noteTops: [100, 600, 545, 600],
    });
    await run({ ...DEFAULT_VIDEO_SETTINGS, highlight });
    assert.equal(state.draws.length, highlight ? 4 : 2);
    const secondLine = state.draws[1][0];
    assert.ok(secondLine[5] < 0);
    assert.ok(545 * secondLine[7] / 1200 + secondLine[5] >= 0, "the annotation fits from the start");
    for (const draw of state.draws.slice(2)) assert.deepEqual(draw[0], secondLine);
  }
});

test("a tall opening group keeps the header and all voices in frame through the release tail", async () => {
  const { run, state } = await harness({
    frames: 3 * 48000, source: 'title: "Opening"\n===\nT1: 1 2(tr) 3\nT2: 4 5',
    noteTops: [220, 165, 220, 800, 800],
  });
  await run();
  assert.equal(state.draws.length, 4);
  const opening = state.draws[0][0];
  assert.equal(Math.abs(opening[5]), 0);
  assert.ok(830 * opening[7] / 1200 <= DEFAULT_VIDEO_SETTINGS.size.height);
  for (const draw of state.draws.slice(1)) assert.deepEqual(draw[0], opening);
});

test("opening zoom ends on the next line and hidden headers reserve no space", async () => {
  for (const hidden of [false, true]) {
    const { run, state } = await harness({
      source: `hidden: ${hidden}\n===\n1\n2`, noteTops: [500, 1050],
    });
    await run();
    const [[first], [second]] = state.draws;
    const { width } = DEFAULT_VIDEO_SETTINGS.size;
    assert.equal(first[5] < 0, hidden);
    assert.equal(first[6] < width, !hidden);
    assert.equal(second[6], width);
    assert.ok(second[5] < 0);
  }
});

test("odd video dimensions use WebM in Auto and are rejected for explicit MP4", async () => {
  const settings = { ...DEFAULT_VIDEO_SETTINGS, size: { width: 1001, height: 1778 } };
  const auto = await harness({ supported: ["avc", "aac", "vp9", "opus"] });
  assert.equal((await auto.run(settings)).extension, "webm");
  assert.deepEqual(auto.state.probes.map(probe => probe.codec), ["vp9"]);
  assert.equal(auto.state.canvas.width, settings.size.width);

  const mp4 = await harness();
  await assert.rejects(mp4.run({ ...settings, format: "mp4" }), mp4.exporter.VideoUnsupportedError);
  assert.equal(mp4.state.probes.length, 0);
  assert.equal(mp4.state.pcmCalls, 0);
});

test("explicit MP4 selection fails before loading audio when only WebM is available", async () => {
  const { run, state, exporter } = await harness({ supported: ["vp9", "opus"] });
  await assert.rejects(run({ ...DEFAULT_VIDEO_SETTINGS, format: "mp4" }), exporter.VideoUnsupportedError);
  assert.deepEqual(state.probes.map(probe => probe.codec), ["avc"]);
  assert.equal(state.pcmCalls, 0);
});

test("unsupported video fails before loading the sound bank", async () => {
  const { run, state, exporter } = await harness({ supported: [] });
  await assert.rejects(run, exporter.VideoUnsupportedError);
  assert.equal(state.pcmCalls, 0);
});

test("cancel and encoder failure release the output without returning a download", async () => {
  for (const config of [{ cancelAtFrame: 2 }, { failFinalize: true }]) {
    const { run, state } = await harness(config);
    await assert.rejects(run);
    assert.equal(state.output.state, "canceled");
    assert.equal(state.removed, 1);
  }
});

test("aborting pending asset loading rejects promptly", async () => {
  const controller = new AbortController();
  const waiting = timeline.abortable(new Promise(() => {}), controller.signal);
  controller.abort();
  await assert.rejects(waiting, { name: "AbortError" });
});

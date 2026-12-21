import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, tokenize } from "../dist/parser/index.js";
import { renderSvg } from "../dist/renderer/index.js";
import { exportMidiBytes } from "../dist/player/index.js";
import { exportWavBytes, renderPngBytes } from "../dist/backend/index.js";

const examplesDir = fileURLToPath(new URL("../examples/", import.meta.url));
const files = (await readdir(examplesDir)).filter(file => file.endsWith(".jpu")).sort();
const full = process.argv.includes("--full");
const pngAndWavSamples = new Set([
  "twinkle.jpu",             // Single melody
  "drums.jpu",               // Percussion tracks
  "triplets.jpu",            // Triplets against a steady bass
  "ode-to-joy.jpu",          // Chinese lyrics, ties and repeats
  "warm-hut-full-score.jpu", // Chords, dynamics and multiple instruments
]);

test("the selected PNG and WAV examples exist", () => {
  assert.ok(pngAndWavSamples.size > 0);
  for (const file of pngAndWavSamples) assert.ok(files.includes(file), file);
});

test("main melody examples omit dynamic markings and hairpins", async () => {
  const melodies = files.filter(file => file.endsWith("-main-melody.jpu"));
  assert.ok(melodies.length > 0);
  for (const file of melodies) {
    const source = await readFile(join(examplesDir, file), "utf8");
    const { tokens } = tokenize(source);
    const marks = tokens.filter(token => ["velocity", "crescendo", "diminuendo"].includes(token.type));
    assert.deepEqual(marks.map(mark => mark.range.start.line), [], file);
  }
});

for (const file of files) {
  const checkPngAndWav = full || pngAndWavSamples.has(file);
  const formats = checkPngAndWav ? "SVG, MIDI, PNG and WAV" : "SVG and MIDI";
  test(`${file} parses without warnings and exports ${formats}`, async () => {
    const source = await readFile(join(examplesDir, file), "utf8");
    const result = parse(source);
    assert.equal(result.ok, true, `${file} should parse: ${result.diagnostics.map((d) => d.message).join(", ")}`);
    assert.equal(result.diagnostics.length, 0, `${file} should be warning-free: ${result.diagnostics.map((d) => d.message).join(", ")}`);

    const svg = renderSvg(result.value);
    assert.match(svg, /<svg/);

    const midi = exportMidiBytes(result.value);
    assert.equal(String.fromCharCode(...midi.slice(0, 4)), "MThd");

    if (!checkPngAndWav) return;

    const png = renderPngBytes(svg);
    assert.deepEqual([...png.slice(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    const wav = exportWavBytes(result.value, { sampleRate: 8000 });
    assert.equal(String.fromCharCode(...wav.slice(0, 4)), "RIFF");
    assert.equal(String.fromCharCode(...wav.slice(8, 12)), "WAVE");
  });
}

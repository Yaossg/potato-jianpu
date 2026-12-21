import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import * as parser from "../dist/parser/index.js";

async function compileWebModule(filename) {
  const source = await readFile(new URL(`../src/web/${filename}`, import.meta.url), "utf8");
  return ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
}

const i18n = {};
vm.runInNewContext(await compileWebModule("i18n.ts"), { exports: i18n });
const catalog = {};
vm.runInNewContext(await compileWebModule("examples.ts"), {
  exports: catalog,
  URL,
  URLSearchParams,
  require(path) {
    if (path === "./i18n.js") return i18n;
    assert.equal(path, "../parser/index.js");
    return parser;
  },
});

const directory = new URL("../examples/", import.meta.url);
const files = (await readdir(directory)).filter(file => file.endsWith(".jpu"));
const sources = Object.fromEntries(await Promise.all(files.map(async file => [
  `../../examples/${file}`, await readFile(new URL(file, directory), "utf8"),
])));
const groups = catalog.createExampleGroups(sources);
const readme = await readFile(new URL("README.md", directory), "utf8");
const index = readme.split(/\r?\n/).filter(line => line.startsWith("|") && line.includes("-full-score.jpu)")).map(line => {
  const [, code, title] = line.split("|").map(cell => cell.trim());
  const filenames = Array.from(line.matchAll(/\]\(([^)]+\.jpu)\)/g), match => match[1]);
  return { code, title, filenames };
});
const pairedTranscriptions = index.filter(row => row.filenames.length === 2);
const fullScoreOnlyTranscriptions = index.filter(row => row.filenames.length === 1);

function allVersions(visible) {
  return visible.flatMap(group => group.pieces.flatMap(piece => piece.versions));
}

test("every bundled score appears in exactly one category with its original source", () => {
  const all = catalog.searchExamples(groups, "exampleAll", "  ");
  const transcriptions = catalog.searchExamples(groups, "exampleTranscriptions", "  ");
  assert.ok(all.visible.every(group => group.category !== "exampleTranscriptions"));
  assert.equal(all.count + transcriptions.count, files.length - pairedTranscriptions.length);
  assert.equal(all.filters.find(filter => filter.category === "exampleAll").count, all.count);
  assert.equal(all.filters.find(filter => filter.category === "exampleTranscriptions").count, transcriptions.count);
  const examples = [...allVersions(all.visible), ...allVersions(transcriptions.visible)];
  assert.deepEqual(Array.from(examples, example => example.filename).sort(), [...files].sort());
  for (const example of examples) {
    assert.equal(example.source, sources[`../../examples/${example.filename}`]);
  }
});

test("search combines author, title, filename, meter and key across languages", () => {
  for (const query of ["贝加尔湖畔", " 李健   4/4 ", "LAKE Baikal", "lake-baikal.jpu 1=F"]) {
    const { visible, count } = catalog.searchExamples(groups, "exampleSongs", query);
    assert.equal(count, 1, query);
    assert.equal(visible[0].pieces[0].versions[0].filename, "lake-baikal.jpu");
  }
  const { visible, count } = catalog.searchExamples(groups, "exampleAll", "卡农");
  assert.equal(count, 1);
  const canon = visible[0].pieces[0].versions[0];
  assert.equal(catalog.exampleLabels(canon, "zh").text, "卡农");
  assert.equal(catalog.exampleLabels(canon, "en").text, "Canon");
});

test("the repository index and the app list the same pieces and version links in the same order", () => {
  const { visible } = catalog.searchExamples(groups, "exampleTranscriptions", "");
  const pieces = visible.flatMap(group => group.pieces);
  assert.deepEqual(Array.from(pieces, ({ versions }) => ({
    code: versions[0].subtitle,
    title: versions[0].title,
    filenames: Array.from(versions, example => example.filename),
  })), index);
});

test("transcriptions are counted once per piece and ordered by series, opening, track and ending", () => {
  const { visible, count, filters, seriesFilters } = catalog.searchExamples(groups, "exampleTranscriptions", "鸡排ZOPN");
  assert.equal(count, index.length);
  assert.equal(filters.find(filter => filter.category === "exampleTranscriptions").count, count);
  assert.ok(visible.every(group => group.category === "exampleTranscriptions"));
  const allMatch = catalog.searchExamples(groups, "exampleAll", "鸡排ZOPN");
  assert.equal(allMatch.count, 0);
  assert.equal(allMatch.visible.length, 0);
  assert.equal(allMatch.filters.find(filter => filter.category === "exampleAll").count, 0);
  assert.equal(allMatch.filters.find(filter => filter.category === "exampleTranscriptions").count, index.length);
  const seriesCounts = new Map();
  for (const { code } of index) {
    const [series] = code.split("-");
    seriesCounts.set(series, (seriesCounts.get(series) ?? 0) + 1);
  }
  assert.deepEqual(Array.from(seriesFilters, ({ series, count }) => [series, count]), [...seriesCounts]);
  for (const { series, pieces } of visible) {
    for (const { versions } of pieces) {
      assert.ok(versions.every(example => example.subtitle.startsWith(series + "-")));
      assert.ok(versions.every(example => example.title === versions[0].title && example.subtitle === versions[0].subtitle));
    }
  }
  const bsmc = catalog.searchExamples(groups, "exampleTranscriptions", "", "BSMC");
  assert.equal(bsmc.count, seriesCounts.get("BSMC"));
  assert.equal(bsmc.visible.length, 1);
  assert.equal(bsmc.visible[0].series, "BSMC");
});

test("series filters distinguish BSMC from BSMCF and preserve other result counts", () => {
  const bsmc = catalog.searchExamples(groups, "exampleTranscriptions", "bsmc");
  const bsmcf = catalog.searchExamples(groups, "exampleTranscriptions", "bsmcf 主旋律");
  assert.equal(bsmc.count, index.filter(row => row.code.startsWith("BSMC-")).length);
  assert.equal(bsmcf.count, pairedTranscriptions.filter(row => row.code.startsWith("BSMCF-")).length);
  const { visible, count, filters, seriesFilters } = catalog.searchExamples(groups, "exampleTranscriptions", "Together", "BSMC");
  assert.equal(visible.length, 0);
  assert.equal(count, 0);
  assert.equal(filters.find(filter => filter.category === "exampleTranscriptions").count, 1);
  assert.equal(seriesFilters.find(filter => filter.series === "BSMC").count, 0);
  assert.equal(seriesFilters.find(filter => filter.series === "BSMCF").count, 1);
});

test("full-score-only pieces have just one available version", () => {
  for (const { title, code, filenames } of fullScoreOnlyTranscriptions) {
    const { visible, count } = catalog.searchExamples(groups, "exampleTranscriptions", `${code} ${title}`);
    assert.equal(count, 1, title);
    const versions = allVersions(visible);
    assert.equal(versions.length, 1);
    const [example] = versions;
    assert.equal(example.filename, filenames[0]);
    assert.equal(example.subtitle, code);
    assert.equal(example.version, "exampleFullScore");
    assert.equal(catalog.exampleLabels(example, "zh").accessibleName, `${title} · 总谱`);
    assert.equal(catalog.exampleLabels(example, "en").accessibleName, `${title} · Full score`);
    assert.equal(catalog.searchExamples(groups, "exampleTranscriptions", `${code} 主旋律`).count, 0);
  }
});

test("paired pieces share a title and show only versions matching all search terms", () => {
  for (const { title, code, filenames } of pairedTranscriptions) {
    const result = catalog.searchExamples(groups, "exampleTranscriptions", code);
    assert.equal(result.count, 1, title);
    assert.deepEqual(Array.from(allVersions(result.visible), example => example.filename), filenames);
    for (const [filename, zh, en] of [
      [filenames[0], "主旋律", "Main melody"],
      [filenames[1], "总谱", "Full score"],
    ]) {
      for (const [language, label] of [["zh", zh], ["en", en]]) {
        const query = `${title} ${code} ${label}`;
        const { visible, count } = catalog.searchExamples(groups, "exampleTranscriptions", query);
        assert.equal(count, 1, query);
        const versions = allVersions(visible);
        assert.equal(versions.length, 1);
        const [example] = versions;
        assert.equal(example.filename, filename);
        const { text, accessibleName } = catalog.exampleLabels(example, language);
        assert.equal(text, label);
        assert.equal(accessibleName, `${title} · ${label}`);
      }
    }
  }
  assert.equal(catalog.searchExamples(groups, "exampleTranscriptions", "together-main-melody.jpu 总谱").count, 0);
});

test("a natural key query excludes its sharp and flat variants", () => {
  const { visible, count } = catalog.searchExamples(groups, "exampleAll", "1=a");
  assert.ok(count > 0);
  assert.ok(allVersions(visible).every(example => example.key === "1=A"));
});

test("category counts show matches elsewhere even when the selected category is empty", () => {
  const { visible, filters, count } = catalog.searchExamples(groups, "exampleBasics", "贝多芬");
  assert.equal(count, 0);
  assert.equal(visible.length, 0);
  assert.equal(filters.find(filter => filter.category === "exampleClassics").count, 1);
  const [group] = catalog.searchExamples(groups, "exampleClassics", "贝多芬").visible;
  assert.equal(group.pieces[0].versions[0].filename, "ode-to-joy.jpu");
});

test("example URL helpers resolve names with or without .jpu and preserve other params", () => {
  assert.equal(catalog.exampleIdFromFilename("ode-to-joy.jpu"), "ode-to-joy");
  assert.equal(catalog.exampleIdFromFilename("Ode-To-Joy.JPU"), "Ode-To-Joy");

  const resolved = catalog.resolveExampleSource(sources, "  ODE-TO-JOY.jpu  ");
  assert.equal(resolved?.id, "ode-to-joy");
  assert.equal(resolved?.filename, "ode-to-joy.jpu");
  assert.equal(resolved?.source, sources["../../examples/ode-to-joy.jpu"]);
  assert.equal(catalog.resolveExampleSource(sources, "ancient-wilds-full-score")?.filename, "ancient-wilds-full-score.jpu");
  assert.equal(catalog.resolveExampleSource(sources, "does-not-exist"), null);
  assert.equal(catalog.resolveExampleSource(sources, "   "), null);

  assert.equal(catalog.exampleParamFromSearch("?foo=1&example=twinkle"), "twinkle");
  assert.equal(catalog.exampleParamFromSearch("?foo=1"), null);

  assert.equal(
    catalog.buildExampleUrl("https://example.com/?lang=zh#top", "twinkle"),
    "/?lang=zh&example=twinkle#top",
  );
  assert.equal(
    catalog.buildExampleUrl("https://example.com/?example=twinkle&lang=zh#top", null),
    "/?lang=zh#top",
  );
});

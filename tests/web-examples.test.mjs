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

test("every bundled score appears in exactly one category with its original source", () => {
  const { visible, count } = catalog.searchExamples(groups, "exampleAll", "  ");
  assert.equal(count, files.length);
  const examples = visible.flatMap(group => group.examples);
  assert.deepEqual(Array.from(examples, example => example.filename).sort(), [...files].sort());
  for (const example of examples) {
    assert.equal(example.source, sources[`../../examples/${example.filename}`]);
  }
});

test("search combines author, title, filename, meter and key across languages", () => {
  for (const query of ["贝加尔湖畔", " 李健   4/4 ", "LAKE Baikal", "lake-baikal.jpu 1=F"]) {
    const { visible, count } = catalog.searchExamples(groups, "exampleSongs", query);
    assert.equal(count, 1, query);
    assert.equal(visible[0].examples[0].filename, "lake-baikal.jpu");
  }
  const { visible, count } = catalog.searchExamples(groups, "exampleAll", "卡农");
  assert.equal(count, 1);
  const canon = visible[0].examples[0];
  assert.equal(catalog.exampleName(canon, "zh"), "卡农");
  assert.equal(catalog.exampleName(canon, "en"), "Canon");
});

const pairedTranscriptions = [
  ["The Block World", "S1-00"],
  ["Burning Field", "S3-OP"],
  ["Aqua Velvet", "S4-OP"],
  ["Blocky Heroes", "BSMC-OP1"],
  ["Hot Dance", "BSMC-OP2"],
  ["Face to the Truth", "BSMC-OP3"],
  ["Mask", "BSMC-28"],
  ["Shining from the Underground", "BSMCF-OP"],
  ["Together", "BSMCF-13"],
];

test("鸡排ZOPN scores have their own transcription category", () => {
  const { visible, count } = catalog.searchExamples(groups, "exampleAll", "鸡排ZOPN");
  assert.equal(count, pairedTranscriptions.length * 2 + 1);
  assert.equal(visible.length, 1);
  assert.equal(visible[0].category, "exampleTranscriptions");
  assert.equal(catalog.searchExamples(groups, "exampleTranscriptions", "").count, count);
});

test("Ancient Wilds is available only as a full score", () => {
  const { visible, count } = catalog.searchExamples(groups, "exampleTranscriptions", "Ancient Wilds");
  assert.equal(count, 1);
  const [example] = visible[0].examples;
  assert.equal(example.filename, "ancient-wilds-full-score.jpu");
  assert.equal(example.subtitle, "S4-ED");
  assert.equal(catalog.exampleName(example, "zh"), "Ancient Wilds · 总谱");
  assert.equal(catalog.exampleName(example, "en"), "Ancient Wilds · Full score");
});

test("paired transcriptions have distinct searchable melody and full score names in both languages", () => {
  for (const [title, subtitle] of pairedTranscriptions) {
    const stem = title.toLowerCase().replaceAll(" ", "-");
    for (const [suffix, zh, en] of [
      ["main-melody", "主旋律", "Main melody"],
      ["full-score", "总谱", "Full score"],
    ]) {
      for (const [language, label] of [["zh", zh], ["en", en]]) {
        const query = `${title} ${subtitle} ${label}`;
        const { visible, count } = catalog.searchExamples(groups, "exampleTranscriptions", query);
        assert.equal(count, 1, query);
        const [example] = visible[0].examples;
        assert.equal(example.filename, `${stem}-${suffix}.jpu`);
        assert.equal(catalog.exampleName(example, language), `${title} · ${label}`);
      }
    }
  }
});

test("a natural key query excludes its sharp and flat variants", () => {
  const { visible, count } = catalog.searchExamples(groups, "exampleAll", "1=a");
  assert.ok(count > 0);
  assert.ok(visible.every(group => group.examples.every(example => example.key === "1=A")));
});

test("category counts show matches elsewhere even when the selected category is empty", () => {
  const { visible, filters, count } = catalog.searchExamples(groups, "exampleBasics", "贝多芬");
  assert.equal(count, 0);
  assert.equal(visible.length, 0);
  assert.equal(filters.find(filter => filter.category === "exampleClassics").count, 1);
  const [group] = catalog.searchExamples(groups, "exampleClassics", "贝多芬").visible;
  assert.equal(group.examples[0].filename, "ode-to-joy.jpu");
});

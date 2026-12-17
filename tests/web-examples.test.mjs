import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import * as parser from "../dist/parser/index.js";

const source = await readFile(new URL("../src/web/examples.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
});
const catalog = {};
vm.runInNewContext(outputText, {
  exports: catalog,
  require(path) {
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

test("鸡排ZOPN scores have their own transcription category", () => {
  const expected = [
    "aqua-velvet.jpu", "blocky-heroes.jpu", "burning-field.jpu", "shining-from-the-underground.jpu",
  ];
  const { visible, count } = catalog.searchExamples(groups, "exampleAll", "鸡排");
  assert.equal(count, expected.length);
  assert.equal(visible.length, 1);
  assert.equal(visible[0].category, "exampleTranscriptions");
  const [group] = catalog.searchExamples(groups, "exampleTranscriptions", "").visible;
  assert.deepEqual(Array.from(group.examples, example => example.filename).sort(), expected);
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

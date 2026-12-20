import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const repoDir = fileURLToPath(new URL("../", import.meta.url));

async function runPnpmScript(script) {
  if (process.env.npm_execpath) {
    const npmExecPath = process.env.npm_execpath;
    if (/\.(?:c?js|mjs)$/i.test(npmExecPath)) {
      await execFileAsync(process.execPath, [npmExecPath, "run", script], { cwd: repoDir });
    } else {
      await execFileAsync(npmExecPath, ["run", script], { cwd: repoDir });
    }
    return;
  }
  if (process.platform === "win32") {
    await execFileAsync("powershell.exe", ["-NoProfile", "-Command", `pnpm run ${script}`], { cwd: repoDir });
    return;
  }
  await execFileAsync("pnpm", ["run", script], { cwd: repoDir });
}

async function checkTranscriptionDownloads() {
  const examples = new URL("../examples/", import.meta.url);
  const files = (await readdir(examples)).filter(name => /-(main-melody|full-score)\.jpu$/.test(name)).sort();
  assert.ok(files.length > 0);
  for (const locale of ["", "zh/"]) {
    const page = `docs/${locale}guide/examples/index.html`;
    const html = await readFile(new URL(`../dist-web/${page}`, import.meta.url), "utf8");
    const downloads = [];
    for (const [tag] of html.matchAll(/<a\s[^>]*>/g)) {
      const filename = tag.match(/\sdownload="([^"]+\.jpu)"/)?.[1];
      if (!filename) continue;
      downloads.push(filename);
      const href = tag.match(/\shref="(\/docs\/[^"]+\.jpu)"/)?.[1];
      assert.ok(href, `${page} has no local link for ${filename}`);
      const asset = await readFile(new URL(`../dist-web${href}`, import.meta.url));
      assert.deepEqual(asset, await readFile(new URL(filename, examples)), `${page} links to the wrong file for ${filename}`);
    }
    assert.deepEqual(downloads.sort(), files, page);
  }
}

test("frontend production build emits the expected app shell", async () => {
  await runPnpmScript("web:build");
  await checkTranscriptionDownloads();

  const assets = await readdir(new URL("../dist-web/assets/", import.meta.url));
  assert.ok(assets.some((name) => name.startsWith("GeneralUser-GS-") && name.endsWith(".sf2")));
  assert.ok(assets.some((name) => name.startsWith("spessasynth_processor.min-") && name.endsWith(".js")));
  for (const prefix of ["../dist-web/", "../dist-web/docs/"]) {
    const license = await readFile(new URL(`${prefix}licenses/GeneralUser-GS-LICENSE.txt`, import.meta.url), "utf8");
    assert.match(license, /GeneralUser GS v2.0.3/);
  }

  const html = await readFile(new URL("../dist-web/index.html", import.meta.url), "utf8");
  assert.match(html, /<div id="root"><\/div>/);

  const scriptPath = html.match(/<script[^>]+src="([^"]+\.js)"/)?.[1];
  const stylePath = html.match(/<link[^>]+href="([^"]+\.css)"/)?.[1];
  assert.ok(scriptPath);
  assert.ok(stylePath);

  const script = await readFile(new URL(`../dist-web/${scriptPath.replace(/^\//, "")}`, import.meta.url), "utf8");
  const style = await readFile(new URL(`../dist-web/${stylePath.replace(/^\//, "")}`, import.meta.url), "utf8");
  const docsHome = await readFile(new URL("../dist-web/docs/index.html", import.meta.url), "utf8");
  const zhDocsHome = await readFile(new URL("../dist-web/docs/zh/index.html", import.meta.url), "utf8");
  const docsGrammar = await readFile(new URL("../dist-web/docs/reference/grammar/index.html", import.meta.url), "utf8");
  const zhDocsGrammar = await readFile(new URL("../dist-web/docs/zh/reference/grammar/index.html", import.meta.url), "utf8");
  const docsPlayback = await readFile(new URL("../dist-web/docs/guide/playback/index.html", import.meta.url), "utf8");
  const zhDocsPlayback = await readFile(new URL("../dist-web/docs/zh/guide/playback/index.html", import.meta.url), "utf8");
  const docsOverview = await readFile(new URL("../dist-web/docs/syntax/overview/index.html", import.meta.url), "utf8");
  const docsRepeats = await readFile(new URL("../dist-web/docs/syntax/repeats/index.html", import.meta.url), "utf8");
  const docsRhythm = await readFile(new URL("../dist-web/docs/syntax/rhythm/index.html", import.meta.url), "utf8");
  const appSource = await readFile(new URL("../src/web/App.tsx", import.meta.url), "utf8");
  const settingsPanelSource = await readFile(new URL("../src/web/SettingsPanel.tsx", import.meta.url), "utf8");
  const sourceEditorSource = await readFile(new URL("../src/web/SourceEditor.tsx", import.meta.url), "utf8");
  const audioSource = await readFile(new URL("../src/web/audio.ts", import.meta.url), "utf8");
  const rendererSvgSource = await readFile(new URL("../src/renderer/svg.ts", import.meta.url), "utf8");

  assert.match(script, /Potato Jianpu/);
  assert.match(script, /Export/);
  assert.match(script, /PDF/);
  assert.doesNotMatch(script, /Export SVG/);
  assert.doesNotMatch(script, /Export PNG/);
  assert.doesNotMatch(script, /Export MIDI/);
  assert.match(script, /jianpu-score/);
  assert.match(script, /header\.title/);
  assert.match(script, /replace\(\s*\/\[<>\:"/);
  assert.match(script, /image\/png/);
  assert.match(script, /application\/pdf/);
  assert.match(script, /audio\/wav/);
  assert.match(script, /audio\/mpeg/);
  assert.match(script, /Rendering locally/);
  assert.match(script, /events/);
  assert.match(script, /Theme/);
  assert.match(script, /Settings/);
  assert.match(script, /Page Settings/);
  assert.match(script, /Paper/);
  assert.match(script, /Orientation/);
  assert.match(script, /A4/);
  assert.match(script, /B5/);
  assert.match(script, /Letter/);
  assert.match(script, /Portrait/);
  assert.match(script, /Landscape/);
  assert.match(script, /Width mode/);
  assert.match(script, /Paginate/);
  assert.match(script, /Page height/);
  assert.match(script, /Only .* of page height is usable/);
  assert.match(script, /These page settings create/);
  assert.match(script, /Content/);
  assert.match(script, /Justify/);
  assert.match(script, /page\(s\)/);
  assert.match(script, /Except last line/);
  assert.match(script, /All lines/);
  assert.match(script, /ResizeObserver/);
  assert.match(script, /Sound Settings/);
  assert.match(script, /Export Settings/);
  assert.match(script, /PNG scale/);
  assert.match(script, /PNG size:/);
  assert.match(script, /fillRect/);
  assert.match(script, /Noto Sans SC/);
  assert.match(script, /Split pages \(SVG\/PNG\)/);
  assert.match(script, /potato-jianpu-theme/);
  assert.match(script, /potato-jianpu-source/);
  assert.match(script, /prefers-color-scheme: dark/);
  assert.match(script, /Help/);
  assert.match(script, /docs\//);
  assert.match(script, /docs\/zh\//);
  assert.doesNotMatch(script, /docs\/reference\/grammar\//);
  assert.doesNotMatch(script, /docs\/zh\/reference\/grammar\//);
  assert.doesNotMatch(script, /grammar\.html/);
  assert.match(script, /Examples/);
  assert.match(script, /Enter your Jianpu here/);
  assert.match(script, /Clear editor/);
  assert.match(script, /editor-highlights/);
  assert.match(script, /editor-line-numbers/);
  assert.match(script, /editor-current-line/);
  assert.match(script, /diagnostic-highlight/);
  assert.doesNotMatch(script, /Grammar Reference/);
  assert.match(script, /General MIDI/);
  assert.match(script, /Volume/);
  assert.match(script, /max:200/);
  assert.match(script, /Audio sample rate \(WAV\/MP3\)/);
  assert.match(script, /Audition/);
  assert.match(script, /GeneralUser-GS/);
  assert.match(script, /Downloading sound bank/);
  assert.match(script, /Preparing audio/);
  assert.match(style, /audio-load-status/);
  assert.match(script, /Omit initial rests/);
  assert.match(style, /font-variant-ligatures:\s*none/);
  assert.match(style, /\.theme-dark/);
  assert.match(style, /\.export-menu/);
  assert.match(style, /\.export-menu-items/);
  assert.match(style, /\.export-status/);
  assert.match(style, /\.editor-highlights/);
  assert.match(style, /\.editor-line-numbers/);
  assert.match(style, /\.editor-current-line/);
  assert.match(style, /\.diagnostic-highlight\.error/);
  assert.match(style, /pointer-events:auto/);
  assert.match(style, /\.settings-panel/);
  assert.match(style, /\.settings-section\s*\+\s*\.settings-section/);
  assert.match(style, /\.settings-grid/);
  assert.match(style, /\.settings-warnings/);
  assert.match(style, /\.page-settings-grid/);
  assert.match(style, /flex-wrap:wrap/);
  assert.match(style, /\.examples-panel/);
  assert.match(style, /\.examples-grid/);
  assert.doesNotMatch(style, /\.grammar-panel/);
  assert.match(style, /--app-bg:/);
  assert.match(style, /\.score-svg svg\{/);
  assert.doesNotMatch(style, /\.score-svg svg:has\(\.page\)/);
  assert.match(style, /max-width:100%/);
  assert.match(style, /height:auto/);
  assert.match(style, /\.preview-panel/);
  assert.match(style, /\.preview-notice/);
  assert.match(docsGrammar, /Grammar Reference/);
  assert.match(docsGrammar, /Token List/);
  assert.match(docsGrammar, /TRACK_LABEL/);
  assert.match(docsGrammar, /REPEAT_BOTH/);
  assert.match(docsGrammar, /Railroad Diagrams/);
  assert.match(docsGrammar, /class="railroad-diagram"/);
  assert.match(docsGrammar, /durable_note/);
  assert.doesNotMatch(docsGrammar, /migration target|first version|continues to ship/);
  assert.doesNotMatch(docsGrammar, /Document Structure|Diagnostics Summary/);
  assert.doesNotMatch(docsHome, /migration target|gradually absorb|scattered grammar/);
  assert.match(docsHome, /primary user-facing guide/);
  assert.match(zhDocsHome, /主要用户指南/);
  assert.match(zhDocsHome, /相关页面/);
  assert.match(zhDocsHome, /浏览器 App/);
  assert.match(zhDocsGrammar, /语法参考/);
  assert.match(zhDocsGrammar, /Token 列表/);
  assert.match(zhDocsGrammar, /TRACK_LABEL/);
  assert.match(zhDocsGrammar, /REPEAT_BOTH/);
  assert.match(zhDocsGrammar, /铁路图/);
  assert.match(zhDocsGrammar, /class="railroad-diagram"/);
  assert.match(zhDocsGrammar, /durable_note/);
  assert.doesNotMatch(zhDocsGrammar, /Start|Syntax|Notes and Rests/);
  assert.doesNotMatch(zhDocsGrammar, /迁移目标|第一版|继续随包/);
  assert.doesNotMatch(zhDocsGrammar, /文档结构|诊断摘要/);
  assert.match(docsPlayback, /same playback compiler/);
  assert.match(zhDocsPlayback, /播放编译器/);
  assert.match(docsOverview, /syntax-token/);
  assert.match(docsRepeats, /Repeated Endings/);
  assert.match(docsRepeats, /related-links/);
  assert.match(docsRhythm, /Dash duration marks/);
  assert.match(appSource, /function updateSource/);
  assert.match(appSource, /splitPageExportFilename/);
  assert.match(appSource, /<SourceEditor/);
  assert.match(settingsPanelSource, /\{effectivePaginate && \(/);
  assert.match(appSource, /effectivePaginate = headerPaginate \|\| paginate/);
  assert.match(appSource, /paginate=\{paginate\}/);
  assert.match(appSource, /effectivePaginate=\{effectivePaginate\}/);
  assert.match(settingsPanelSource, /checked=\{paginate\}/);
  assert.match(settingsPanelSource, /PAPER_PRESET_LIST/);
  assert.match(settingsPanelSource, /PAGE_ORIENTATIONS/);
  assert.match(settingsPanelSource, /\{!usesCustomPageSize && \(/);
  assert.doesNotMatch(settingsPanelSource, /disabled=\{usesCustomPageSize\}/);
  assert.match(settingsPanelSource, /onPaperPresetChange/);
  assert.match(settingsPanelSource, /onPageOrientationChange/);
  assert.match(settingsPanelSource, /onSplitPagesChange/);
  assert.match(settingsPanelSource, /t\("splitPages"\)/);
  assert.match(settingsPanelSource, /t\("pageHeight"\)/);
  assert.match(settingsPanelSource, /t\("pageMargin"\)/);
  assert.match(settingsPanelSource, /t\("measureNumbers"\)/);
  assert.match(settingsPanelSource, /onMeasureNumbersChange/);
  assert.match(appSource, /effectiveMeasureNumbers = headerMeasureNumbers \|\| measureNumbers/);
  assert.match(appSource, /measureNumbers=\{measureNumbers\}/);
  assert.doesNotMatch(settingsPanelSource, /disabled=\{measureNumbersFromHeader\}/);
  assert.match(settingsPanelSource, /function useClampedNumberDraft/);
  assert.match(settingsPanelSource, /const pageMarginDraft = useClampedNumberDraft/);
  assert.match(settingsPanelSource, /value=\{pageMarginDraft\.draft\}/);
  assert.match(settingsPanelSource, /onBlur=\{pageMarginDraft\.commit\}/);
  assert.match(settingsPanelSource, /const pageHeightDraft = useClampedNumberDraft/);
  assert.match(settingsPanelSource, /value=\{pageHeightDraft\.draft\}/);
  assert.match(settingsPanelSource, /onBlur=\{pageHeightDraft\.commit\}/);
  assert.match(settingsPanelSource, /settings-warnings/);
  assert.match(rendererSvgSource, /MIN_USABLE_PAGE_HEIGHT/);
  assert.match(rendererSvgSource, /EXCESSIVE_PAGE_COUNT/);
  assert.match(sourceEditorSource, /onChange=\{\(event\) => updateSource\(event\.target\.value, event\.target\.selectionStart\)\}/);
  assert.match(sourceEditorSource, /selectDiagnosticRange/);
  assert.match(sourceEditorSource, /title=\{part\.tooltip\}/);
  assert.match(appSource, /inferContentPageWidth/);
  assert.match(audioSource, /loadNewSongList/);
  assert.doesNotMatch(audioSource, /SCHEDULE_AHEAD_SECONDS/);
  assert.doesNotMatch(script, /grammar\.zh\.html/);
  assert.match(script, /time-signature/);
  assert.match(script, /帮助/);
});

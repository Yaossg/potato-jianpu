import { assertParsed } from "../parser/index.js";
import { translate, type Language } from "./i18n.js";

const categoryFiles = {
  exampleBasics: ["scale", "6-8-example", "triplets", "drums"],
  exampleClassics: ["twinkle", "happy-birthday", "jingle-bells", "ode-to-joy", "edelweiss", "canon"],
  exampleSongs: [
    "the-same-song", "singing-and-smiling", "lake-baikal", "vivalavida",
    "dear-little-wish", "dreams-in-the-starlight", "burning-dreams", "endless-flow",
  ],
  exampleTranscriptions: null, // Discovered from the versioned files.
  exampleCodex: ["sunny-skips", "epic-begin", "epic-end"],
};

type Category = keyof typeof categoryFiles;
export type ExampleCategory = Category | "exampleAll";
type Version = "exampleMainMelody" | "exampleFullScore";

function describeExample(filename: string, source: string, version?: Version) {
  const { header } = assertParsed(source);
  const { title, subtitle, composer, timeSignature } = header;
  const meter = `${timeSignature.beatsPerMeasure}/${timeSignature.beatsPerWholeNote}`;
  const key = `1=${header.keySignatureText}`;
  const searchText = [
    title, subtitle, composer, filename, filename.replaceAll("-", " "), meter,
    version && translate("en", version), version && translate("zh", version),
  ].join(" ").toLowerCase();
  return { filename, source, title, subtitle, key, searchText, version };
}

export type Example = ReturnType<typeof describeExample>;
type Piece = { id: string; versions: Example[] };
type ExampleGroup = { category: Category; series?: string; pieces: Piece[] };

function trackOrder(code: string) {
  if (code.includes("-OP")) return -1;
  if (code.includes("-ED")) return 1;
  return 0;
}

export function transcriptionSeries(sources: Record<string, string>) {
  const bySeries = new Map<string, Map<string, Piece>>();
  for (const [path, source] of Object.entries(sources)) {
    const filename = path.slice(path.lastIndexOf("/") + 1);
    const match = /^(.+)-(main-melody|full-score)\.jpu$/.exec(filename);
    if (!match) continue;
    const [, id, suffix] = match;
    const isMelody = suffix === "main-melody";
    const example = describeExample(filename, source, isMelody ? "exampleMainMelody" : "exampleFullScore");
    const [series] = example.subtitle.split("-");
    const pieces = bySeries.get(series) ?? new Map<string, Piece>();
    const piece = pieces.get(id) ?? { id, versions: [] };
    if (isMelody) piece.versions.unshift(example);
    else piece.versions.push(example);
    pieces.set(id, piece);
    bySeries.set(series, pieces);
  }

  const { compare } = new Intl.Collator("en", { numeric: true });
  const isSeason = (series: string) => /^S\d+$/.test(series);
  return Array.from(bySeries, ([series, entries]) => ({
    series,
    pieces: [...entries.values()].sort((a, b) => {
      const left = a.versions[0].subtitle;
      const right = b.versions[0].subtitle;
      return trackOrder(left) - trackOrder(right) || compare(left, right);
    }),
  })).sort((a, b) => {
    if (isSeason(a.series) !== isSeason(b.series)) return isSeason(a.series) ? -1 : 1;
    return compare(a.series, b.series);
  });
}

export function createExampleGroups(sources: Record<string, string>) {
  const groups: ExampleGroup[] = [];
  for (const category of Object.keys(categoryFiles) as Category[]) {
    const files = categoryFiles[category];
    if (!files) {
      for (const group of transcriptionSeries(sources)) groups.push({ category, ...group });
    } else {
      const pieces = files.map(id => {
        const filename = `${id}.jpu`;
        return { id, versions: [describeExample(filename, sources[`../../examples/${filename}`])] };
      });
      groups.push({ category, pieces });
    }
  }
  return groups;
}

export function searchExamples(groups: ExampleGroup[], category: ExampleCategory, query: string, series = "") {
  const terms = query.toLowerCase().trim().split(/\s+/);
  const seriesNames = new Set(groups.map(group => group.series?.toLowerCase()));
  function matchesQuery(example: Example, group: ExampleGroup) {
    return terms.every(term => {
      if (seriesNames.has(term)) return group.series?.toLowerCase() === term;
      if (term.startsWith("1=")) return example.key.toLowerCase() === term;
      return example.searchText.includes(term);
    });
  }

  // Match all terms against the same file, then count the pieces with a matching version.
  const matches = groups.map(group => ({
    ...group,
    pieces: group.pieces.map(({ id, versions }) => ({
      id,
      versions: versions.filter(example => matchesQuery(example, group)),
    })).filter(piece => piece.versions.length > 0),
  }));

  const counts = new Map<Category, number>();
  for (const group of matches) {
    counts.set(group.category, (counts.get(group.category) ?? 0) + group.pieces.length);
  }
  const total = (groups: ExampleGroup[]) => groups.reduce((sum, group) => sum + group.pieces.length, 0);
  const nonTranscriptions = matches.filter(group => group.category !== "exampleTranscriptions");
  const filters = [
    { category: "exampleAll" as const, count: total(nonTranscriptions) },
    ...Array.from(counts, ([category, count]) => ({ category, count })),
  ];
  const seriesFilters = matches.flatMap(group => group.series ? [{ series: group.series, count: group.pieces.length }] : []);
  const visible = matches.filter(group => group.pieces.length > 0
    && (category === "exampleAll" ? group.category !== "exampleTranscriptions" : category === group.category)
    && (category !== "exampleTranscriptions" || !series || series === group.series));
  return { filters, seriesFilters, visible, count: total(visible) };
}

export function exampleIdFromFilename(filename: string): string {
  return filename.replace(/\.jpu$/i, "");
}

export function resolveExampleSource(
  sources: Record<string, string>,
  param: string | null | undefined,
): { id: string; filename: string; source: string } | null {
  const normalized = param?.trim().toLowerCase().replace(/\.jpu$/i, "") ?? "";
  if (!normalized) return null;
  for (const [path, source] of Object.entries(sources)) {
    const filename = path.slice(path.lastIndexOf("/") + 1);
    const id = exampleIdFromFilename(filename);
    if (id.toLowerCase() === normalized) {
      return { id, filename, source };
    }
  }
  return null;
}

export function exampleParamFromSearch(search: string): string | null {
  return new URLSearchParams(search).get("example");
}

export function buildExampleUrl(href: string, exampleId: string | null): string {
  const url = new URL(href);
  if (exampleId) {
    url.searchParams.set("example", exampleId);
  } else {
    url.searchParams.delete("example");
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

export function exampleLabels({ title, subtitle, filename, version }: Example, language: Language) {
  const useSubtitle = language === "zh" && !/[\u3400-\u9fff]/.test(title) && /[\u3400-\u9fff]/.test(subtitle);
  const name = useSubtitle ? subtitle : title || subtitle || filename;
  const text = version ? translate(language, version) : name;
  return { text, accessibleName: version ? `${name} · ${text}` : name };
}

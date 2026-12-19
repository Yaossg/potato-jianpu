import { assertParsed } from "../parser/index.js";
import { translate, type Language } from "./i18n.js";

const categoryFiles = {
  exampleBasics: ["scale", "6-8-example", "triplets", "drums"],
  exampleClassics: ["twinkle", "happy-birthday", "jingle-bells", "ode-to-joy", "edelweiss", "canon"],
  exampleSongs: [
    "the-same-song", "singing-and-smiling", "lake-baikal", "vivalavida",
    "dear-little-wish", "dreams-in-the-starlight", "burning-dreams", "endless-flow",
  ],
  exampleTranscriptions: [
    "the-block-world-main-melody", "the-block-world-full-score",
    "burning-field-main-melody", "burning-field-full-score",
    "aqua-velvet-main-melody", "aqua-velvet-full-score",
    "ancient-wilds-full-score",
    "blocky-heroes-main-melody", "blocky-heroes-full-score",
    "hot-dance-main-melody", "hot-dance-full-score",
    "face-to-the-truth-main-melody", "face-to-the-truth-full-score",
    "mask-main-melody", "mask-full-score",
    "shining-from-the-underground-main-melody", "shining-from-the-underground-full-score",
    "together-main-melody", "together-full-score",
  ],
  exampleCodex: ["sunny-skips", "epic-begin", "epic-end"],
};

export type ExampleCategory = keyof typeof categoryFiles | "exampleAll";

function describeExample(filename: string, source: string) {
  const { header } = assertParsed(source);
  const { title, subtitle, composer, timeSignature } = header;
  const meter = `${timeSignature.beatsPerMeasure}/${timeSignature.beatsPerWholeNote}`;
  const key = `1=${header.keySignatureText}`;
  const version = filename.endsWith("-main-melody.jpu") ? "exampleMainMelody"
    : filename.endsWith("-full-score.jpu") ? "exampleFullScore" : undefined;
  const labels = version && { en: translate("en", version), zh: translate("zh", version) };
  const searchText = [
    title, subtitle, composer, filename, filename.replaceAll("-", " "), meter, labels?.en, labels?.zh,
  ].join(" ").toLowerCase();
  return { filename, source, title, subtitle, key, searchText, labels };
}

type Example = ReturnType<typeof describeExample>;

export function createExampleGroups(sources: Record<string, string>) {
  return (Object.keys(categoryFiles) as (keyof typeof categoryFiles)[]).map(category => ({
    category,
    examples: categoryFiles[category].map(id => {
      const filename = `${id}.jpu`;
      return describeExample(filename, sources[`../../examples/${filename}`]);
    }),
  }));
}

export function searchExamples(groups: ReturnType<typeof createExampleGroups>, category: ExampleCategory, query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  const matches = groups.map(({ category, examples }) => ({
    category,
    examples: examples.filter(example => terms.every(term =>
      term.startsWith("1=") ? example.key.toLowerCase() === term : example.searchText.includes(term)
    )),
  }));
  const total = matches.reduce((sum, group) => sum + group.examples.length, 0);
  const filters = [
    { category: "exampleAll" as const, count: total },
    ...matches.map(group => ({ category: group.category, count: group.examples.length })),
  ];
  const visible = matches.filter(group => group.examples.length > 0 && (category === "exampleAll" || category === group.category));
  return { filters, visible, count: visible.reduce((sum, group) => sum + group.examples.length, 0) };
}

export function exampleName({ title, subtitle, filename, labels }: Example, language: Language): string {
  const useSubtitle = language === "zh" && !/[\u3400-\u9fff]/.test(title) && /[\u3400-\u9fff]/.test(subtitle);
  const name = useSubtitle ? subtitle : title || subtitle || filename;
  return labels ? `${name} · ${labels[language]}` : name;
}

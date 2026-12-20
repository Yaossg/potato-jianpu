import { useState } from "react";
import { createExampleGroups, exampleLabels, searchExamples, type Example, type ExampleCategory } from "./examples.js";
import type { Language, TranslationKey } from "./i18n.js";

interface ExamplesPanelProps {
  language: Language;
  t: (key: TranslationKey, values?: Record<string, string | number>) => string;
  onClose: () => void;
  onSelectExample: (source: string) => void;
}

const sources = import.meta.glob<string>("../../examples/*.jpu", { eager: true, query: "?raw", import: "default" });

// Parse the bundled scores only on the first visit to the examples panel.
let catalog: ReturnType<typeof createExampleGroups> | undefined;

function getCatalog() {
  return catalog ??= createExampleGroups(sources);
}

export function ExamplesPanel({ language, t, onClose, onSelectExample }: ExamplesPanelProps) {
  const [category, setCategory] = useState<ExampleCategory>("exampleAll");
  const [series, setSeries] = useState("");
  const [query, setQuery] = useState("");
  const { filters, seriesFilters, visible, count } = searchExamples(getCatalog(), category, query, series);

  function selectCategory(next: ExampleCategory) {
    setCategory(next);
    setSeries("");
  }

  function resetFilters() {
    setQuery("");
    selectCategory("exampleAll");
  }

  function renderButton(example: Example) {
    const { text, accessibleName } = exampleLabels(example, language);
    return (
      <button
        key={example.filename}
        type="button"
        title={example.filename}
        aria-label={accessibleName}
        onClick={() => onSelectExample(example.source)}
      >
        {text}
      </button>
    );
  }

  return (
    <section className="examples-panel" aria-labelledby="examples-heading">
      <div className="panel-title">
        <h2 id="examples-heading">{t("examples")} <span role="status">{t("exampleCount", { count })}</span></h2>
        <input
          type="search"
          aria-label={t("exampleSearch")}
          placeholder={t("exampleSearch")}
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
        <button type="button" onClick={onClose}>{t("close")}</button>
      </div>
      <div className="example-filters" role="group" aria-label={t("exampleCategory")}>
        {filters.map(filter => (
          <button
            key={filter.category}
            type="button"
            aria-pressed={category === filter.category}
            onClick={() => selectCategory(filter.category)}
          >
            {t(filter.category)} <span>{filter.count}</span>
          </button>
        ))}
      </div>
      {category === "exampleTranscriptions" && (
        <div className="example-filters series-filters" role="group" aria-label={t("exampleSeries")}>
          <strong>{t("exampleSeries")}</strong>
          <button type="button" aria-pressed={!series} onClick={() => setSeries("")}>{t("exampleAll")}</button>
          {seriesFilters.map(filter => (
            <button
              key={filter.series}
              type="button"
              aria-pressed={series === filter.series}
              onClick={() => setSeries(filter.series)}
            >
              {filter.series} <span>{filter.count}</span>
            </button>
          ))}
        </div>
      )}
      <div className="example-results" key={category + series + query}>
        {visible.map(group => (
          <section key={group.series ?? group.category}>
            <h3>
              {group.series && category === "exampleAll" ? `${t(group.category)} · ` : ""}
              {group.series ?? t(group.category)}
            </h3>
            <div className={group.series ? "transcription-grid" : "examples-grid"}>
              {group.pieces.map(({ id, versions }) => group.series ? (
                <div key={id} className="transcription">
                  <div className="transcription-title">
                    <span>{versions[0].subtitle}</span>
                    {versions[0].title}
                  </div>
                  <div className="transcription-versions">{versions.map(renderButton)}</div>
                </div>
              ) : renderButton(versions[0]))}
            </div>
          </section>
        ))}
        {count === 0 && (
          <div className="example-empty">
            {t("exampleEmpty")}
            <button type="button" onClick={resetFilters}>
              {t("exampleReset")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

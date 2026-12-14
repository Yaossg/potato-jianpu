import { useState } from "react";
import { createExampleGroups, exampleName, searchExamples, type ExampleCategory } from "./examples.js";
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
  const [query, setQuery] = useState("");
  const { filters, visible, count } = searchExamples(getCatalog(), category, query);

  function resetFilters() {
    setQuery("");
    setCategory("exampleAll");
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
            onClick={() => setCategory(filter.category)}
          >
            {t(filter.category)} <span>{filter.count}</span>
          </button>
        ))}
      </div>
      <div className="example-results" key={category + query}>
        {visible.map(group => (
          <section key={group.category}>
            <h3>{t(group.category)}</h3>
            <div className="examples-grid">
              {group.examples.map(example => (
                <button
                  key={example.filename}
                  type="button"
                  title={example.filename}
                  onClick={() => onSelectExample(example.source)}
                >
                  {exampleName(example, language)}
                </button>
              ))}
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

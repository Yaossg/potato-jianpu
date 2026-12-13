import { useMemo } from "react";
import type { MouseEvent, RefObject } from "react";
import type { Document } from "../core/model.js";
import type { TranslationKey } from "./i18n.js";

// Keep playback ticks off the React render path. Index each SVG only when it
// needs highlighting, so editing a stopped score does not scan the DOM.
export class PreviewHighlights {
  private root: HTMLDivElement | null = null;
  private notes: Map<number, SVGGElement> | null = null;
  private active = new Set<number>();

  attach(root: HTMLDivElement | null) {
    this.root = root;
    this.notes = null;
    if (root && this.active.size) {
      for (const index of this.active) this.note(index)?.classList.add("active");
    }
  }

  private note(index: number) {
    if (!this.root) return;
    if (!this.notes) {
      this.notes = new Map();
      for (const node of this.root.querySelectorAll<SVGGElement>("[data-note-index]")) {
        this.notes.set(Number(node.dataset.noteIndex), node);
      }
    }
    return this.notes.get(index);
  }

  setActive = (indices: number[]) => {
    const next = new Set(indices);
    for (const index of this.active) {
      if (!next.has(index)) this.note(index)?.classList.remove("active");
    }
    for (const index of next) {
      if (!this.active.has(index)) this.note(index)?.classList.add("active");
    }
    this.active = next;
  };
}

interface PreviewPanelProps {
  highlights: PreviewHighlights;
  panelRef: RefObject<HTMLElement | null>;
  previewDocument: Document | null;
  pageWidth: number;
  pageWidthModeLabel: string;
  pageCount: number;
  svg: string | null;
  stale: boolean;
  t: (key: TranslationKey, values?: Record<string, string | number>) => string;
  onClickPreview: (event: MouseEvent<HTMLDivElement>) => void;
}

export function PreviewPanel({ highlights, panelRef, previewDocument, pageWidth, pageWidthModeLabel, pageCount, svg, stale, t, onClickPreview }: PreviewPanelProps) {
  // A new SVG replaces the note nodes even when React reuses the wrapper.
  const score = useMemo(() => svg ? (
    <div className="score-svg" ref={node => highlights.attach(node)} dangerouslySetInnerHTML={{ __html: svg }} />
  ) : null, [svg, highlights]);

  return (
    <section className="preview-panel" ref={panelRef}>
      <div className="panel-title">
        <h2>{t("preview")}</h2>
        <span>
          {previewDocument
            ? t("previewSummary", {
                lines: previewDocument.score.length,
                width: pageWidth,
                mode: pageWidthModeLabel,
                pages: pageCount,
              })
            : t("noPreview")}
        </span>
      </div>
      <div className="preview-scroll" onClick={onClickPreview}>
        {stale && <p className="preview-notice">{t("stalePreview")}</p>}
        {score ?? <p className="preview-notice">{t("fixParseErrors")}</p>}
      </div>
    </section>
  );
}

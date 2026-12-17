import type { Document } from "../core/index.js";
import { DIMENSIONS } from "./dimensions.js";
import { DEFAULT_OPTIONS } from "./options.js";
import { naturalScoreWidth } from "./score.js";

export interface InferPageWidthOptions {
  minWidth?: number;
  maxWidth?: number;
  pageMargin?: number;
}

const HEADER_METADATA_MIN_WIDTH = 240;
function clampWidth(width: number, minWidth: number, maxWidth: number): number {
  return Math.min(maxWidth, Math.max(minWidth, Math.ceil(width)));
}

function headerNaturalWidth(document: Document): number {
  if (document.header.hidden) {
    return 0;
  }
  const titleWidth = Math.max(document.header.title.length, document.header.subtitle.length) * 18 + DIMENSIONS.leftPadding * 2;
  const composerWidth = document.header.composer ? Math.max(...document.header.composer.split("\n").map((line) => line.length)) * 9 + 170 : 0;
  const metadataWidth = 116 + 16 * document.header.keySignatureText.length + 72 + composerWidth;
  return Math.max(HEADER_METADATA_MIN_WIDTH, titleWidth, metadataWidth);
}

export function inferContentPageWidth(document: Document, options: InferPageWidthOptions = {}): number {
  const minWidth = options.minWidth ?? 1;
  const maxWidth = options.maxWidth ?? DEFAULT_OPTIONS.pageWidth;
  const margin = Math.max(0, options.pageMargin ?? DEFAULT_OPTIONS.pageMargin);
  const contentWidth = Math.max(headerNaturalWidth(document), naturalScoreWidth(document));
  return clampWidth(contentWidth + 2 * margin, minWidth, maxWidth);
}

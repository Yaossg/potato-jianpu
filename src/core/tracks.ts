import type { ScoreLine } from "./model.js";

export function isPercussionTrackLabel(label: string): boolean {
  return /^P\d+$/.test(label);
}

/** Each unlabeled line stands alone unless the score uses simultaneous tracks. */
export function groupScoreLines(lines: ScoreLine[]): ScoreLine[][] {
  if (!lines.some(line => line.label !== undefined)) return lines.map(line => [line]);
  const groups: ScoreLine[][] = [];
  for (const line of lines) {
    if (line.label === "T1" || !groups.length) groups.push([]);
    groups.at(-1)!.push(line);
  }
  return groups;
}

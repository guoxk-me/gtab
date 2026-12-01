// AI modified: a central pass over a link must settle before it creates a folder.
export function dropIntent(
  fraction: number,
  elapsed: number,
  canGroup: boolean,
  isFolder: boolean,
) {
  if (fraction <= 0.25) return 'before';
  if (fraction >= 0.75) return 'after';
  if (!canGroup) return fraction < 0.5 ? 'before' : 'after';
  return isFolder || elapsed >= 120 ? 'inside' : null;
}

type GridCandidate = { style?: string; icon?: string; space?: unknown };

/**
 * Context menus render as an icon grid when every action carries an icon.
 * Confirmations, pickers and space rows have no icons and keep the text list.
 */
export const isActionGrid = (items: GridCandidate[]) => {
  const actions = items.filter((item) => item.style !== "cancel");
  return actions.length > 0 && actions.every((item) => item.icon && !item.space);
};

/**
 * Columns for a grid of `total` actions (cancel sits in its own row below).
 * At most 4 on phone width so tiles keep their air; 5-6 and 9 stay
 * near-square instead of leaving a single tile on the last row.
 */
export const actionGridColumns = (total: number) => {
  if (total <= 4) return Math.max(total, 1);
  if (total <= 6) return 3;
  if (total === 9) return 3;
  return 4;
};

/** Label under the grid icon: the short label when set, else the full text. */
export const gridLabel = (item: { text: string; shortLabel?: string }) => item.shortLabel ?? item.text;

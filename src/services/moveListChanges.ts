/**
 * Pure planning for moving a packing list to another space, kept separate
 * from the Firestore writes in spaceDatabase.ts so the change-log handling
 * can be unit-tested (same pattern as copyItems.ts).
 */

/** An operation was refused because the list is mid-move; the UI explains how to resume. */
export class PendingMoveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PendingMoveError";
  }
}

type MoveChangeDoc = { id: string; data: Record<string, unknown> };
type PlannedChange = { id: string; data: Record<string, unknown> };

const asId = (value: unknown) => (typeof value === "string" && value ? value : undefined);

/**
 * Categories the move must map into the target space: those used by the
 * list's items, plus those only referenced by change-log entries (an item
 * was moved out of, or deleted from, a category no item uses any more).
 * Without the log's categories those entries would point at a category that
 * does not exist in the target space.
 */
export function categoryIdsForMove(items: { category?: unknown }[], changes: MoveChangeDoc[]): string[] {
  const ids = new Set<string>();
  for (const item of items) {
    const id = asId(item.category);
    if (id) ids.add(id);
  }
  for (const change of changes) {
    for (const field of ["categoryId", "fromCategoryId"]) {
      const id = asId(change.data[field]);
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

/**
 * The change-log entries as they should land in the target space: same
 * document id, packingList rewritten to the target list id (which differs
 * from the source id when that id was already taken in the target space),
 * category references remapped through the same name mapping as the items.
 * Everything else (createdAt, userId, userName, action, itemName) is kept
 * as recorded. A category that cannot be mapped — it was deleted in the
 * source space, so there is no name to recreate it from — becomes ""
 * (uncategorized), which is how the log screen already renders it, instead
 * of a dangling id pointing at nothing in the target space.
 */
export function planMovedChanges(
  changes: MoveChangeDoc[],
  targetListId: string,
  categoryIdMap: ReadonlyMap<string, string>
): PlannedChange[] {
  const mappedCategory = (value: unknown) => {
    const id = asId(value);
    return id ? (categoryIdMap.get(id) ?? "") : "";
  };
  return changes.map(({ id, data }) => ({
    id,
    data: {
      ...data,
      packingList: targetListId,
      categoryId: mappedCategory(data.categoryId),
      ...(data.fromCategoryId === undefined ? {} : { fromCategoryId: mappedCategory(data.fromCategoryId) }),
    },
  }));
}

/**
 * A move spanning several batches records its destination on the source
 * list in the same batch that creates the destination list. If a later
 * batch fails, retrying
 * the move reuses that destination list id instead of minting a new one
 * (the half-moved target list already exists, so the collision check
 * alone would split the remainder into a second, separate list).
 */
export function pendingMoveDestination(
  listData: Record<string, unknown>
): { spaceId: string; listId: string } | undefined {
  const pending = listData.pendingMove as { spaceId?: unknown; listId?: unknown } | undefined;
  const spaceId = asId(pending?.spaceId);
  const listId = asId(pending?.listId);
  return spaceId && listId ? { spaceId, listId } : undefined;
}

export function resumeTargetListId(listData: Record<string, unknown>, targetSpaceId: string): string | undefined {
  const pending = pendingMoveDestination(listData);
  return pending?.spaceId === targetSpaceId ? pending.listId : undefined;
}

/**
 * The destination list carries the mirror marker while a move into it is
 * unfinished, so the half-populated list cannot itself be moved on to a
 * third space before the remainder arrives. Cleared in the same batch
 * that deletes the source list.
 */
export function incomingMoveSource(listData: Record<string, unknown>): { spaceId: string; listId: string } | undefined {
  const pending = listData.pendingMoveFrom as { spaceId?: unknown; listId?: unknown } | undefined;
  const spaceId = asId(pending?.spaceId);
  const listId = asId(pending?.listId);
  return spaceId && listId ? { spaceId, listId } : undefined;
}

/** The list document as written to the target space, without move bookkeeping. */
export function movedListData(listData: Record<string, unknown>): Record<string, unknown> {
  const { pendingMove: _pendingMove, pendingMoveFrom: _pendingMoveFrom, ...rest } = listData;
  return rest;
}

/**
 * Write order for the move, as groups that commitBulkWrites chunks into
 * batches of at most 500 writes without splitting a group. Each item and
 * each change entry is one group of [set in target, delete in source], so
 * a source document is never deleted before its target copy is committed
 * (they land in the same atomic batch). The target list is written first
 * and the source list deleted last: if a batch fails halfway, the source
 * list still exists with whatever has not moved yet, the target holds the
 * part that did move, and nothing is lost — the log is never deleted from
 * the source without existing in the target, nor left behind in both.
 *
 * Known limitation, same as the rest of the app (e.g. item copying): the
 * move is not locked against another editor changing the list in either
 * space while it runs. Entries recorded in the source after the snapshot
 * stay in the source space. A persisted migration lock across all writers
 * and the rules would be a separate project.
 */
export function orderMoveWriteGroups<T>(parts: {
  targetList: T[];
  images: T[][];
  items: T[][];
  changes: T[][];
  sourceList: T[];
}): T[][] {
  return [parts.targetList, ...parts.images, ...parts.items, ...parts.changes, parts.sourceList];
}

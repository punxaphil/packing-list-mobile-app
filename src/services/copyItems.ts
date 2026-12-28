import type { MemberPackItem } from "~/types/MemberPackItem.ts";
import type { PackItem } from "~/types/PackItem.ts";

export type CopyItemsResult = { copied: number; skipped: number };

/**
 * A copy that failed after some batches had already committed. Carries how
 * many items did land in the target list so the UI can say so instead of
 * leaving a silent half-copy.
 */
export class CopyItemsError extends Error {
  copiedBeforeError: number;

  constructor(copiedBeforeError: number, cause: unknown) {
    super("Copying items failed", { cause });
    this.name = "CopyItemsError";
    this.copiedBeforeError = copiedBeforeError;
  }
}

const copyKey = (item: Pick<PackItem, "category" | "name">) => `${item.category}::${item.name.trim().toLowerCase()}`;

/**
 * Which source items a copy to another list should create. An item is a
 * duplicate when the target already has the same name in the same category
 * (trimmed, case-insensitive, like the single-item duplicate check), and
 * duplicates inside the source itself are only copied once.
 */
export function planItemCopy(source: PackItem[], existing: PackItem[]) {
  const seen = new Set(existing.map(copyKey));
  const toCopy: PackItem[] = [];
  let skipped = 0;
  for (const item of source) {
    const key = copyKey(item);
    if (seen.has(key)) {
      skipped++;
    } else {
      seen.add(key);
      toCopy.push(item);
    }
  }
  return { toCopy, skipped };
}

/**
 * Member assignments carry over to the copy, their packed flags do not:
 * an assigned item's checked state derives from its members, so keeping
 * the flags would make the copy look already packed.
 */
export function resetMemberChecks(members: MemberPackItem[]): MemberPackItem[] {
  // Whole-list copies pass raw Firestore items, whose assignments can still
  // be legacy shapes (a bare member id string, or { memberId }); normalize
  // those instead of spreading them into objects without an id.
  return (members ?? []).flatMap((member) => {
    const legacy = member as { id?: string; memberId?: string } | string;
    const id = typeof legacy === "string" ? legacy : (legacy?.id ?? legacy?.memberId);
    return id ? [{ id, checked: false }] : [];
  });
}

/**
 * Every item of a category in the current list, from the unfiltered item
 * set. Copying a category must not depend on the active search/filter, so
 * the visible section items are never the source.
 */
export function categoryCopySource(allItems: PackItem[], categoryId: string) {
  return allItems.filter((item) => item.category === categoryId);
}

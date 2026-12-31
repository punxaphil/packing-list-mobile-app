import type { MemberPackItem } from "~/types/MemberPackItem.ts";
import type { PackItem } from "~/types/PackItem.ts";
import { areAllMembersChecked, normalizePackItem } from "./packItemState.ts";

type AssignmentMove = {
  item: PackItem;
  members: MemberPackItem[];
  checked: boolean;
  /** Change-log action: "assigned" when the target member is added, "unassigned" when both were already assigned and only the source is removed. */
  action: "assigned" | "unassigned";
};

/** How many items each member is assigned to, keyed by member id. */
export function countAssignments(items: PackItem[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const seen = new Set<string>();
    for (const member of normalizePackItem(item).members) {
      if (seen.has(member.id)) continue;
      seen.add(member.id);
      counts.set(member.id, (counts.get(member.id) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Plan moving every assignment of `fromMemberId` to `toMemberId` across the
 * given items (the whole list, unfiltered). Only items assigned to the source
 * member change: the source is removed and the target added in its place,
 * carrying the source's ticked state. When both are already assigned, the
 * source is removed and the target stays ticked if either of them was.
 * Other members keep their assignment and ticked state untouched.
 */
export function planAssignmentMove(items: PackItem[], fromMemberId: string, toMemberId: string): AssignmentMove[] {
  if (fromMemberId === toMemberId) return [];
  const moves: AssignmentMove[] = [];
  for (const rawItem of items) {
    const item = normalizePackItem(rawItem);
    const from = item.members.find((member) => member.id === fromMemberId);
    if (!from) continue;
    const to = item.members.find((member) => member.id === toMemberId);
    const seen = new Set<string>();
    const members: MemberPackItem[] = [];
    for (const member of item.members) {
      if (seen.has(member.id)) continue;
      seen.add(member.id);
      if (member.id === fromMemberId) {
        if (!to) members.push({ id: toMemberId, checked: from.checked });
      } else if (member.id === toMemberId) {
        members.push({ id: toMemberId, checked: member.checked || from.checked });
      } else {
        members.push(member);
      }
    }
    moves.push({
      item,
      members,
      checked: areAllMembersChecked(members),
      action: to ? "unassigned" : "assigned",
    });
  }
  return moves;
}

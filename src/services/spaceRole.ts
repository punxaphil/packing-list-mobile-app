import type { Space, SpaceRole } from "~/types/Space.ts";
import type { SpaceInvite } from "~/types/SpaceInvite.ts";

const normalizeEmail = (email: string | undefined): string => email?.trim().toLowerCase() ?? "";

const includesEmail = (emails: string[] | undefined, email: string | undefined): boolean => {
  const normalized = normalizeEmail(email);
  return normalized !== "" && (emails ?? []).some((value) => normalizeEmail(value) === normalized);
};

/**
 * The role a user has in a space. The owner can always edit. Anyone listed
 * as readonly (by user id, or by email before/without accepting) can only
 * read. Spaces and invites from before roles existed have no readonly
 * lists, so their members resolve to editor.
 */
export function resolveSpaceRole(
  space: Space | undefined,
  userId: string | undefined,
  email: string | undefined
): SpaceRole {
  if (!space) return "editor";
  if (userId && space.ownerId === userId) return "editor";
  if (userId && (space.readonlyMembers ?? []).includes(userId)) return "readonly";
  if (includesEmail(space.readonlyMemberEmails, email)) return "readonly";
  return "editor";
}

export function isReadonlyInSpace(
  space: Space | undefined,
  userId: string | undefined,
  email: string | undefined
): boolean {
  return resolveSpaceRole(space, userId, email) === "readonly";
}

/** Whether the given email is a readonly member of the space (for badges). */
export function isReadonlyEmail(space: Space | undefined, email: string): boolean {
  if (!space) return false;
  return includesEmail(space.readonlyMemberEmails, email);
}

/** Role granted by an invite; old invites without a role grant editor. */
export function inviteRole(invite: Pick<SpaceInvite, "role">): SpaceRole {
  return invite.role === "readonly" ? "readonly" : "editor";
}

/** Entries in `emails` that refer to `email`, ignoring case and padding. */
export function matchingEmails(emails: string[] | undefined, email: string): string[] {
  const normalized = normalizeEmail(email);
  return (emails ?? []).filter((value) => normalizeEmail(value) === normalized);
}

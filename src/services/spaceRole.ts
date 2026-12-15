import type { Space, SpaceRole } from "~/types/Space.ts";
import type { SpaceInvite } from "~/types/SpaceInvite.ts";

const normalizeEmail = (email: string | undefined): string => email?.trim().toLowerCase() ?? "";

const includesEmail = (emails: string[] | undefined, email: string | undefined): boolean => {
  const normalized = normalizeEmail(email);
  return normalized !== "" && (emails ?? []).some((value) => normalizeEmail(value) === normalized);
};

/**
 * Whether the user owns the space. Both the space document and the user id
 * must be known: comparing two not-yet-loaded values (undefined ===
 * undefined) would briefly make every non-owner look like the owner and
 * show owner-only controls such as remove-user, invite and delete-space.
 */
export function isSpaceOwner(space: Space | undefined, userId: string | undefined): boolean {
  return !!space && !!userId && space.ownerId === userId;
}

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

export type ReadonlyListOp = { union: string[] } | { remove: string[] };

/**
 * The readonly-list updates for toggling one member's role. Both the email
 * marking and (when the account is known) the user-id marking move together,
 * so the change takes effect immediately in both directions — unlike a
 * re-invite, which only lifts readonly on accept. Removal lists the email
 * as stored and lowercased, matching how invites store it.
 */
export function readonlyToggleOps(
  email: string,
  userId: string | undefined,
  readonly: boolean
): { emails: ReadonlyListOp; members?: ReadonlyListOp } {
  const normalized = normalizeEmail(email);
  const emails: ReadonlyListOp = readonly ? { union: [normalized] } : { remove: [...new Set([email, normalized])] };
  if (!userId) return { emails };
  return { emails, members: readonly ? { union: [userId] } : { remove: [userId] } };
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

/**
 * Whether the active space document is still loading, so the user's role in
 * it is not known yet. Screens must not render edit affordances in this
 * state: an unknown space resolves to editor, so a readonly user would
 * briefly see the editor UI (enabled, full-strength checkboxes and menus)
 * before it flips to readonly. `resolvedSpaceIds` holds the spaces whose
 * document snapshot has arrived for the current profile — including spaces
 * that turned out to be deleted, so those do not block rendering forever.
 * A stale active space that is not in the profile does not block either.
 */
export function isActiveSpaceLoading(
  profileSpaceIds: string[] | undefined,
  spaceId: string,
  resolvedSpaceIds: ReadonlySet<string> | undefined
): boolean {
  if (!profileSpaceIds) return true;
  return profileSpaceIds.includes(spaceId) && !(resolvedSpaceIds?.has(spaceId) ?? false);
}

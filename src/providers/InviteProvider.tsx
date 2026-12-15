import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { getUserId } from "~/services/firebase.ts";
import {
  addMemberEmailToSpace,
  addMemberIdToSpace,
  addSpaceToProfile,
  createInvite,
  subscribeToPendingInvites,
  updateInviteStatus,
} from "~/services/spaceDatabase.ts";
import { inviteRole } from "~/services/spaceRole.ts";
import type { SpaceRole } from "~/types/Space.ts";
import type { SpaceInvite } from "~/types/SpaceInvite.ts";
import { InviteContext } from "./InviteContext.ts";
import { useSpace } from "./SpaceContext.ts";

type Props = { email: string; children: ReactNode };

export function InviteProvider({ email, children }: Props) {
  const { spaceId, activeSpace } = useSpace();
  const [pendingInvites, setPendingInvites] = useState<SpaceInvite[]>([]);

  useEffect(() => {
    if (!email) return;
    return subscribeToPendingInvites(email.toLowerCase(), setPendingInvites);
  }, [email]);

  const acceptInvite = useCallback(async (invite: SpaceInvite) => {
    const userId = getUserId();
    // Join first: if that is refused (e.g. a stale invite superseded by a
    // newer role), the invite stays pending instead of being lost.
    await addMemberIdToSpace(invite.spaceId, userId, inviteRole(invite));
    await updateInviteStatus(invite.id, "accepted");
    await addSpaceToProfile(userId, invite.spaceId);
  }, []);

  const declineInvite = useCallback(async (invite: SpaceInvite) => {
    await updateInviteStatus(invite.id, "declined");
  }, []);

  const sendInvite = useCallback(
    async (toEmail: string, role: SpaceRole) => {
      const normalizedEmail = toEmail.trim().toLowerCase();
      // Mark membership/role on the space before the invite becomes
      // visible, so accepting it can never race ahead of the marking.
      await addMemberEmailToSpace(spaceId, normalizedEmail, role);
      await createInvite({
        spaceId,
        spaceName: activeSpace?.name ?? "",
        fromEmail: email.toLowerCase(),
        toEmail: normalizedEmail,
        status: "pending",
        createdAt: Date.now(),
        role,
      });
    },
    [spaceId, activeSpace, email]
  );

  const value = useMemo(
    () => ({ pendingInvites, acceptInvite, declineInvite, sendInvite }),
    [pendingInvites, acceptInvite, declineInvite, sendInvite]
  );

  return <InviteContext.Provider value={value}>{children}</InviteContext.Provider>;
}

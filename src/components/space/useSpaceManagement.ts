import i18next from "i18next";
import { useCallback } from "react";
import { useInvites } from "~/providers/InviteContext.ts";
import { useSpace } from "~/providers/SpaceContext.ts";
import { runBusyOperation } from "~/services/busyOperation.ts";
import { getUserId } from "~/services/firebase.ts";
import { PendingMoveError } from "~/services/moveListChanges.ts";
import {
  deleteSpace,
  findUserIdByEmail,
  removeEmailFromSpace,
  removeSpaceFromProfile,
  setMemberReadonly,
  updateSpaceName,
} from "~/services/spaceDatabase.ts";
import { isSpaceOwner } from "~/services/spaceRole.ts";
import { finalizeUserRemoval, unassignUserFromPackItems } from "~/services/userMemberSync.ts";
import type { SpaceRole } from "~/types/Space.ts";
import { showActionSheet } from "../home/showActionSheet.ts";
import { SPACE_MGMT_COPY } from "./spaceMgmtCopy.ts";

export function useSpaceManagement(onBack: () => void) {
  const { activeSpace, spaceId, profile, switchSpace, suppressRemovalAlert, isReadonly, canEdit } = useSpace();
  const { sendInvite } = useInvites();
  const currentEmail = profile?.email ?? "";
  const isPersonalSpace = !!profile && spaceId === profile.personalSpaceId;
  const isOwner = isSpaceOwner(activeSpace, profile?.id);

  const rename = useCallback(
    async (name: string) => {
      await updateSpaceName(spaceId, name);
    },
    [spaceId]
  );

  const invite = useCallback(
    async (email: string, role: SpaceRole) => {
      if (!isOwner) return false;
      const exists = await findUserIdByEmail(email);
      if (!exists) return false;
      await sendInvite(email, role);
      return true;
    },
    [isOwner, sendInvite]
  );

  const setUserReadonly = useCallback(
    async (email: string, readonly: boolean) => {
      if (!isOwner || email.toLowerCase() === currentEmail.toLowerCase()) return;
      const userId = await findUserIdByEmail(email);
      await setMemberReadonly(spaceId, email, userId, readonly, currentEmail);
    },
    [isOwner, currentEmail, spaceId]
  );

  const removeUser = useCallback(
    (email: string) =>
      runBusyOperation(
        async () => {
          if (!activeSpace || !isOwner) return;
          const userId = await findUserIdByEmail(email);
          if (!userId) {
            await removeEmailFromSpace(spaceId, email);
            return;
          }
          await unassignUserFromPackItems(spaceId, userId);
          await finalizeUserRemoval(spaceId, userId, email);
        },
        { message: "removingUser" }
      ),
    [activeSpace, isOwner, spaceId]
  );

  const switchToFallbackSpace = useCallback(() => {
    if (!profile) return;
    const fallback = profile.spaceIds.find((id) => id !== spaceId) ?? profile.personalSpaceId;
    switchSpace(fallback);
  }, [profile, spaceId, switchSpace]);

  const leave = useCallback(
    () =>
      runBusyOperation(
        async () => {
          const userId = getUserId();
          suppressRemovalAlert.current = true;
          if (isReadonly) {
            // Readonly users cannot write subcollections, so leaving only
            // removes them from the space document itself.
            await finalizeUserRemoval(spaceId, userId, currentEmail, { skipMemberDocuments: true });
          } else {
            await unassignUserFromPackItems(spaceId, userId);
            await finalizeUserRemoval(spaceId, userId, currentEmail);
          }
          switchToFallbackSpace();
          onBack();
        },
        { message: "leavingSpace" }
      ),
    [spaceId, currentEmail, onBack, switchToFallbackSpace, suppressRemovalAlert, isReadonly]
  );

  const getDeleteError = useCallback(() => {
    if (!activeSpace) return;
    if (activeSpace.memberEmails.length > 1) {
      return SPACE_MGMT_COPY.cannotDeleteHasUsers;
    }
  }, [activeSpace]);

  const deleteCurrentSpace = useCallback(
    () =>
      runBusyOperation(
        async () => {
          const userId = getUserId();
          suppressRemovalAlert.current = true;
          try {
            await deleteSpace(spaceId);
          } catch (error) {
            suppressRemovalAlert.current = false;
            if (!(error instanceof PendingMoveError)) throw error;
            showActionSheet(i18next.t("home.pendingMoveBlocked"), [{ text: SPACE_MGMT_COPY.cancel, style: "cancel" }]);
            return;
          }
          await removeSpaceFromProfile(userId, spaceId);
          switchToFallbackSpace();
          onBack();
        },
        { message: "deletingSpace" }
      ),
    [spaceId, onBack, switchToFallbackSpace, suppressRemovalAlert]
  );

  const confirmDelete = useCallback(() => {
    if (!isOwner) return;
    const error = getDeleteError();
    if (error) {
      showActionSheet(error, [{ text: SPACE_MGMT_COPY.cancel, style: "cancel" }]);
      return;
    }
    showActionSheet(SPACE_MGMT_COPY.confirmDelete, [
      { text: SPACE_MGMT_COPY.confirm, style: "destructive", onPress: deleteCurrentSpace },
      { text: SPACE_MGMT_COPY.cancel, style: "cancel" },
    ]);
  }, [isOwner, getDeleteError, deleteCurrentSpace]);

  return {
    rename,
    invite,
    setUserReadonly,
    removeUser,
    leave,
    confirmDelete,
    currentEmail,
    isPersonalSpace,
    isOwner,
    canEdit,
  };
}

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SPACE_MGMT_COPY } from "~/components/space/spaceMgmtCopy.ts";
import { useActiveSpaceId, useSpaceActions, useUserProfile } from "~/hooks/useSpaces.ts";
import { createWriteDb } from "~/services/database.ts";
import { ensureUserMemberId, subscribeToSpaces } from "~/services/spaceDatabase.ts";
import { isActiveSpaceLoading, isReadonlyInSpace } from "~/services/spaceRole.ts";
import { subscribeToSpaceUserProfiles, syncUserMember } from "~/services/userMemberSync.ts";
import type { Space } from "~/types/Space.ts";
import { getDisplayName } from "~/types/UserProfile.ts";
import { SpaceContext } from "./SpaceContext.ts";

type Props = { userId: string; email: string; children: ReactNode };

export function SpaceProvider({ userId, email, children }: Props) {
  const spaceId = useActiveSpaceId();
  const profile = useUserProfile(userId);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [resolvedSpaces, setResolvedSpaces] = useState<{ key: string; ids: ReadonlySet<string> }>({
    key: "",
    ids: new Set(),
  });
  const { switchSpace, createNewSpace } = useSpaceActions();
  const prevSpaceIdsRef = useRef<string[] | undefined>(undefined);
  const suppressRemovalAlert = useRef(false);

  const spaceIdsKey = [...(profile?.spaceIds ?? [])].sort().join(",");
  useEffect(() => {
    const ids = spaceIdsKey.split(",").filter(Boolean);
    if (!ids.length) return;
    return subscribeToSpaces(ids, (nextSpaces, resolvedSpaceIds) => {
      setSpaces(nextSpaces);
      setResolvedSpaces({ key: spaceIdsKey, ids: resolvedSpaceIds });
    });
  }, [spaceIdsKey]);

  const activeSpace = useMemo(() => spaces.find((s) => s.id === spaceId), [spaces, spaceId]);
  const isReadonly = isReadonlyInSpace(activeSpace, userId, email);
  const canEdit = !isReadonly;
  // Each tab mounts its own SpaceProvider, and the role needs the profile
  // before the space document can load, while lists/items load in one hop.
  // Until the space document has arrived the role is unknown and resolves
  // to editor, so screens gate on this to avoid an editor-UI flash (enabled
  // full-strength checkboxes, menus) flipping to readonly.
  const spaceLoading = isActiveSpaceLoading(
    profile?.spaceIds,
    spaceId,
    resolvedSpaces.key === spaceIdsKey ? resolvedSpaces.ids : undefined
  );

  const handleRemoval = useCallback(
    (fallback: string, name?: string) => {
      switchSpace(fallback);
      if (suppressRemovalAlert.current) {
        suppressRemovalAlert.current = false;
      } else if (name) {
        window.alert(`${SPACE_MGMT_COPY.removedTitle}\n${SPACE_MGMT_COPY.removedMessage(name)}`);
      }
    },
    [switchSpace]
  );

  useEffect(() => {
    const prev = prevSpaceIdsRef.current;
    prevSpaceIdsRef.current = profile?.spaceIds;
    if (!prev?.includes(spaceId) || !profile?.spaceIds) return;
    if (profile.spaceIds.includes(spaceId)) return;
    const fallback = profile.spaceIds[0] ?? profile.personalSpaceId;
    handleRemoval(fallback, activeSpace?.name);
  }, [profile?.spaceIds, spaceId, profile?.personalSpaceId, handleRemoval, activeSpace?.name]);

  useEffect(() => {
    if (!activeSpace || activeSpace.members.includes(userId)) return;
    const fallback = profile?.spaceIds?.find((id) => id !== spaceId) ?? profile?.personalSpaceId ?? "";
    if (!fallback) return;
    handleRemoval(fallback, activeSpace.name);
  }, [activeSpace, userId, profile?.spaceIds, profile?.personalSpaceId, spaceId, handleRemoval]);

  useEffect(() => {
    if (!spaceId || !email) return;
    void ensureUserMemberId(spaceId, userId, email.trim().toLowerCase());
  }, [spaceId, userId, email]);

  // Member sync writes to the space, so a readonly user must not run it
  // (neither for themselves nor for others), and readonly members should
  // not be synced into assignable member entities by editors either.
  useEffect(() => {
    if (!spaceId || !profile || isReadonly || !activeSpace?.members.includes(userId)) return;
    void syncUserMember(spaceId, profile);
  }, [spaceId, profile, activeSpace?.members, userId, isReadonly]);

  const readonlyMemberIds = activeSpace?.readonlyMembers;
  useEffect(() => {
    if (isReadonly) return;
    const otherUserIds =
      activeSpace?.members.filter((id) => id !== userId && !(readonlyMemberIds ?? []).includes(id)) ?? [];
    if (!spaceId || !otherUserIds.length) return;
    return subscribeToSpaceUserProfiles(otherUserIds, (profiles) => {
      for (const p of profiles.values()) void syncUserMember(spaceId, p);
    });
  }, [spaceId, activeSpace?.members, userId, isReadonly, readonlyMemberIds]);

  useEffect(() => {
    if (spaceId || !spaces.length) return;
    switchSpace(spaces[0].id);
  }, [spaceId, spaces, switchSpace]);

  const actor = useMemo(() => (profile ? { id: profile.id, name: getDisplayName(profile) } : undefined), [profile]);
  const writeDb = useMemo(() => createWriteDb(spaceId, actor, canEdit), [spaceId, actor, canEdit]);

  const handleCreate = useCallback(
    (name: string) => createNewSpace(name, userId, email),
    [createNewSpace, userId, email]
  );

  const value = useMemo(
    () => ({
      spaceId,
      spaces,
      activeSpace,
      profile,
      isReadonly,
      canEdit,
      spaceLoading,
      writeDb,
      switchSpace,
      createNewSpace: handleCreate,
      suppressRemovalAlert,
    }),
    [spaceId, spaces, activeSpace, profile, isReadonly, canEdit, spaceLoading, writeDb, switchSpace, handleCreate]
  );

  if (!spaceId) return null;

  return <SpaceContext.Provider value={value}>{children}</SpaceContext.Provider>;
}

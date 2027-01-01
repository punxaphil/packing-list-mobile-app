import { useCallback, useState } from "react";

const STORAGE_KEY = "showArchived";

const getStorageKey = (spaceId: string) => `${STORAGE_KEY}:${spaceId}`;

/**
 * Reads the persisted "show archived lists" toggle for a space
 * synchronously. This must not happen in an effect: the Listor view
 * remounts on tab switch, so an effect would paint one frame without the
 * archived lists before the stored state applies.
 *
 * The state is per space, not global: archived lists belong to a space,
 * and an enabled toggle in one space must not surprise in another.
 */
export const loadShowArchived = (spaceId: string, storage?: Pick<Storage, "getItem">): boolean => {
  if (!spaceId) return false;
  try {
    return (storage ?? localStorage).getItem(getStorageKey(spaceId)) === "true";
  } catch {
    return false;
  }
};

export const persistShowArchived = (
  spaceId: string,
  showArchived: boolean,
  storage?: Pick<Storage, "setItem">
): void => {
  if (!spaceId) return;
  try {
    (storage ?? localStorage).setItem(getStorageKey(spaceId), String(showArchived));
  } catch {
    // Private mode / quota: the toggle still works for this session,
    // it just is not remembered. Never crash the view over storage.
  }
};

export const useShowArchived = (spaceId: string) => {
  const [state, setState] = useState(() => ({ spaceId, showArchived: loadShowArchived(spaceId) }));

  // Adjust during render when the space changes, so the new space's stored
  // toggle applies before anything paints (no flash of the old state).
  if (state.spaceId !== spaceId) {
    setState({ spaceId, showArchived: loadShowArchived(spaceId) });
  }

  const toggleShowArchived = useCallback(() => {
    setState((current) => {
      const showArchived = !current.showArchived;
      persistShowArchived(spaceId, showArchived);
      return { spaceId, showArchived };
    });
  }, [spaceId]);

  return { showArchived: state.showArchived, toggleShowArchived };
};

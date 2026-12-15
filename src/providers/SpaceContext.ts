import { createContext, type MutableRefObject, useContext } from "react";
import type { WriteDb } from "~/services/database.ts";
import type { Space } from "~/types/Space.ts";
import type { UserProfile } from "~/types/UserProfile.ts";

type SpaceContextValue = {
  spaceId: string;
  spaces: Space[];
  activeSpace: Space | undefined;
  profile: UserProfile | undefined;
  /** True when the current user may only read the active space ("Bara läsa"). */
  isReadonly: boolean;
  canEdit: boolean;
  /**
   * True while the active space document is still loading and the user's
   * role in it is unknown. Screens gate their content on this so edit
   * affordances never flash before flipping to readonly.
   */
  spaceLoading: boolean;
  writeDb: WriteDb;
  switchSpace: (spaceId: string) => void;
  createNewSpace: (name: string) => Promise<Space>;
  suppressRemovalAlert: MutableRefObject<boolean>;
};

export const SpaceContext = createContext<SpaceContextValue | null>(null);

export function useSpace(): SpaceContextValue {
  const ctx = useContext(SpaceContext);
  if (!ctx) throw new Error("useSpace must be inside SpaceProvider");
  return ctx;
}

import { createContext, useContext } from "react";
import type { SpaceRole } from "~/types/Space.ts";
import type { SpaceInvite } from "~/types/SpaceInvite.ts";

type InviteContextValue = {
  pendingInvites: SpaceInvite[];
  acceptInvite: (invite: SpaceInvite) => Promise<void>;
  declineInvite: (invite: SpaceInvite) => Promise<void>;
  sendInvite: (toEmail: string, role: SpaceRole) => Promise<void>;
};

export const InviteContext = createContext<InviteContextValue | null>(null);

export function useInvites(): InviteContextValue {
  const ctx = useContext(InviteContext);
  if (!ctx) throw new Error("useInvites must be inside InviteProvider");
  return ctx;
}

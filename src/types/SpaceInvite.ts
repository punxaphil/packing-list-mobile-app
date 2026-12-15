import type { SpaceRole } from "./Space.ts";

export type InviteStatus = "pending" | "accepted" | "declined";

export interface SpaceInvite {
  id: string;
  spaceId: string;
  spaceName: string;
  fromEmail: string;
  toEmail: string;
  status: InviteStatus;
  createdAt: number;
  // Absent on invites sent before roles existed; absence means "editor".
  role?: SpaceRole;
}

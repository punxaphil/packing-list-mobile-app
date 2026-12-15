export type SpaceRole = "editor" | "readonly";

export interface Space {
  id: string;
  name: string;
  ownerId: string;
  members: string[];
  memberEmails: string[];
  // Members invited as "Bara läsa". Absent on spaces created before roles
  // existed; absence means everyone is an editor.
  readonlyMembers?: string[];
  readonlyMemberEmails?: string[];
}

import { translatedCopy } from "~/i18n/translatedCopy.ts";

type SpaceCopy = {
  spacesTitle: string;
  switchSpace: string;
  createSpace: string;
  createSpacePrompt: string;
  createSpaceConfirm: string;
  inviteUser: string;
  pendingInvites: string;
  inviteFrom: string;
  personalSpace: string;
  chevron: string;
  leaveSpace: string;
  deleteSpace: string;
  renamePrompt: string;
  renameConfirm: string;
  invitePrompt: string;
  inviteConfirm: string;
  inviteSent: string;
  roleReadOnly: string;
  readOnlyAccess: string;
};

export const spaceCopy = translatedCopy<SpaceCopy>("space");

export const SHARED_LIST_PATH = "/shared-list";
export const SHARED_LIST_API = "/api/shared-list";
const DOCUMENT_ID = /^[A-Za-z0-9_-]{1,128}$/;
const SHARE_TOKEN = /^[a-f0-9]{64}$/;

export type ShareKey = { spaceId: string; listId: string; token: string };

export function getShareKey(hash: string): ShareKey | null {
  const [spaceId, listId, token, ...extra] = hash.slice(1).split("/");
  if (extra.length || !DOCUMENT_ID.test(spaceId ?? "") || !DOCUMENT_ID.test(listId ?? "")) return null;
  return SHARE_TOKEN.test(token ?? "") ? { spaceId, listId, token } : null;
}

export const createShareUrl = (origin: string, { spaceId, listId, token }: ShareKey) =>
  new URL(`${SHARED_LIST_PATH}#${spaceId}/${listId}/${token}`, origin).href;

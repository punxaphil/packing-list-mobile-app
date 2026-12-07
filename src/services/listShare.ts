import { deleteDoc, doc, onSnapshot, runTransaction } from "firebase/firestore";
import { firestore } from "./firebase.ts";

const TOKEN_BYTES = 32;
export const listShareRef = (spaceId: string, listId: string) =>
  doc(firestore, "spaces", spaceId, "listShares", listId);

const newToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)), (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );

export function createListShare(spaceId: string, listId: string) {
  const ref = listShareRef(spaceId, listId);
  return runTransaction(firestore, async (transaction) => {
    const [share, list] = await Promise.all([
      transaction.get(ref),
      transaction.get(doc(firestore, "spaces", spaceId, "packingLists", listId)),
    ]);
    if (!list.exists()) throw new Error("Cannot share a missing packing list");
    if (!share.exists()) transaction.set(ref, { token: newToken() });
  });
}

export const revokeListShare = (spaceId: string, listId: string) => deleteDoc(listShareRef(spaceId, listId));

export const watchListShare = (
  spaceId: string,
  listId: string,
  onChange: (token: string | null) => void,
  onError: (error: Error) => void
) =>
  onSnapshot(
    listShareRef(spaceId, listId),
    (snapshot) => {
      const token: unknown = snapshot.data()?.token;
      if (!snapshot.exists()) return onChange(null);
      if (typeof token === "string") return onChange(token);
      onError(new Error("Invalid packing list share token"));
    },
    onError
  );

import { describe, expect, it } from "vitest";
import { createShareUrl, getShareKey, SHARED_LIST_PATH } from "./shareLink.ts";

const key = { spaceId: "space", listId: "list", token: "b".repeat(64) };

describe("guest list link", () => {
  it("round-trips the key without sending it in the URL path or query", () => {
    const url = new URL(createShareUrl("https://example.com", key));
    expect(url.pathname).toBe(SHARED_LIST_PATH);
    expect(url.search).toBe("");
    expect(getShareKey(url.hash)).toEqual(key);
  });

  it("rejects malformed links", () => {
    expect(getShareKey("#space/list/short")).toBeNull();
    expect(getShareKey(`#space/list/${key.token}/extra`)).toBeNull();
  });
});

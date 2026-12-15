import { describe, expect, it } from "vitest";
import type { Space } from "~/types/Space.ts";
import {
  inviteRole,
  isActiveSpaceLoading,
  isReadonlyEmail,
  isReadonlyInSpace,
  isSpaceOwner,
  matchingEmails,
  readonlyToggleOps,
  resolveSpaceRole,
} from "./spaceRole.ts";

const space = (overrides: Partial<Space> = {}): Space => ({
  id: "space",
  name: "Space",
  ownerId: "owner",
  members: ["owner", "editor", "reader"],
  memberEmails: ["owner@example.com", "editor@example.com", "reader@example.com"],
  ...overrides,
});

describe("isSpaceOwner", () => {
  it("is true only for the loaded owner", () => {
    expect(isSpaceOwner(space(), "owner")).toBe(true);
    expect(isSpaceOwner(space(), "editor")).toBe(false);
    expect(isSpaceOwner(space(), "reader")).toBe(false);
  });

  it("is false while the space or profile has not loaded", () => {
    expect(isSpaceOwner(undefined, undefined)).toBe(false);
    expect(isSpaceOwner(undefined, "owner")).toBe(false);
    expect(isSpaceOwner(space(), undefined)).toBe(false);
  });
});

describe("resolveSpaceRole", () => {
  it("treats members of a space without readonly lists as editors", () => {
    expect(resolveSpaceRole(space(), "editor", "editor@example.com")).toBe("editor");
    expect(isReadonlyInSpace(space(), "editor", "editor@example.com")).toBe(false);
  });

  it("always lets the owner edit, even if listed as readonly", () => {
    const s = space({ readonlyMembers: ["owner"], readonlyMemberEmails: ["owner@example.com"] });
    expect(resolveSpaceRole(s, "owner", "owner@example.com")).toBe("editor");
  });

  it("resolves readonly by user id", () => {
    const s = space({ readonlyMembers: ["reader"] });
    expect(resolveSpaceRole(s, "reader", "reader@example.com")).toBe("readonly");
    expect(resolveSpaceRole(s, "editor", "editor@example.com")).toBe("editor");
  });

  it("resolves readonly by email, ignoring case and padding", () => {
    const s = space({ readonlyMemberEmails: [" Reader@Example.com "] });
    expect(resolveSpaceRole(s, "reader", "reader@example.com")).toBe("readonly");
    expect(resolveSpaceRole(undefined, "reader", "reader@example.com")).toBe("editor");
  });
});

describe("isReadonlyEmail", () => {
  it("matches readonly member emails only", () => {
    const s = space({ readonlyMemberEmails: ["reader@example.com"] });
    expect(isReadonlyEmail(s, "READER@example.com")).toBe(true);
    expect(isReadonlyEmail(s, "editor@example.com")).toBe(false);
    expect(isReadonlyEmail(undefined, "reader@example.com")).toBe(false);
  });
});

describe("inviteRole", () => {
  it("defaults old invites without a role to editor", () => {
    expect(inviteRole({})).toBe("editor");
    expect(inviteRole({ role: "editor" })).toBe("editor");
    expect(inviteRole({ role: "readonly" })).toBe("readonly");
  });
});

describe("matchingEmails", () => {
  it("returns every stored variant of an email", () => {
    expect(matchingEmails(["a@example.com", " A@Example.com", "b@example.com"], "a@example.com")).toEqual([
      "a@example.com",
      " A@Example.com",
    ]);
    expect(matchingEmails(undefined, "a@example.com")).toEqual([]);
  });
});

describe("isActiveSpaceLoading", () => {
  it("is loading while the profile has not loaded", () => {
    expect(isActiveSpaceLoading(undefined, "space", undefined)).toBe(true);
  });

  it("is loading while the active space document has not arrived", () => {
    expect(isActiveSpaceLoading(["space"], "space", undefined)).toBe(true);
    expect(isActiveSpaceLoading(["space", "other"], "space", new Set(["other"]))).toBe(true);
  });

  it("stops loading once the active space document has arrived, even if deleted", () => {
    expect(isActiveSpaceLoading(["space"], "space", new Set(["space"]))).toBe(false);
  });

  it("does not block on a stale active space outside the profile", () => {
    expect(isActiveSpaceLoading(["other"], "space", undefined)).toBe(false);
  });
});

describe("readonlyToggleOps", () => {
  it("marks email and user id readonly together", () => {
    expect(readonlyToggleOps("Reader@Example.com", "reader", true)).toEqual({
      emails: { union: ["reader@example.com"] },
      members: { union: ["reader"] },
    });
  });

  it("clears both markings when granting full access", () => {
    expect(readonlyToggleOps("Reader@Example.com", "reader", false)).toEqual({
      emails: { remove: ["Reader@Example.com", "reader@example.com"] },
      members: { remove: ["reader"] },
    });
  });

  it("only touches the email marking for a not-yet-accepted invitee", () => {
    expect(readonlyToggleOps("invitee@example.com", undefined, true)).toEqual({
      emails: { union: ["invitee@example.com"] },
    });
    expect(readonlyToggleOps("invitee@example.com", undefined, false)).toEqual({
      emails: { remove: ["invitee@example.com"] },
    });
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadShowArchived, persistShowArchived, useShowArchived } from "./useShowArchived.ts";

// Minimal hook harness in the style of useBulkEdit.test.ts (no DOM test
// environment in this project): useState keeps one state cell across
// renders, and a setState during render re-renders before "paint", like
// React's adjust-during-render. Resetting the cell simulates a remount.
const harness = vi.hoisted(() => ({ value: undefined as unknown, dirty: false }));
vi.mock("react", () => ({
  useState: (init: unknown) => {
    if (harness.value === undefined) harness.value = typeof init === "function" ? init() : init;
    const setState = (next: unknown) => {
      harness.value = typeof next === "function" ? (next as (current: unknown) => unknown)(harness.value) : next;
      harness.dirty = true;
    };
    return [harness.value, setState];
  },
  useCallback: (fn: unknown) => fn,
}));

// Two unconditional renders: the first may adjust state for a space
// change, the second is the settled "paint" the user would see.
const renderHook = (spaceId: string) => {
  useShowArchived(spaceId);
  harness.dirty = false;
  return useShowArchived(spaceId);
};
const remount = () => {
  harness.value = undefined;
  harness.dirty = false;
};

const fakeStorage = (initial: Record<string, string> = {}) => {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
};

describe("loadShowArchived / persistShowArchived", () => {
  it("defaults to false without a space or stored value", () => {
    const storage = fakeStorage();
    expect(loadShowArchived("", storage)).toBe(false);
    expect(loadShowArchived("space-1", storage)).toBe(false);
  });

  it("round-trips the toggle per space", () => {
    const storage = fakeStorage();
    persistShowArchived("space-1", true, storage);
    expect(loadShowArchived("space-1", storage)).toBe(true);
    // Another space is unaffected by space-1's enabled toggle.
    expect(loadShowArchived("space-2", storage)).toBe(false);
    persistShowArchived("space-1", false, storage);
    expect(loadShowArchived("space-1", storage)).toBe(false);
  });

  it("treats malformed stored values as false", () => {
    for (const raw of ["yes", "1", "{", "TRUE", ""]) {
      expect(loadShowArchived("space-1", fakeStorage({ "showArchived:space-1": raw }))).toBe(false);
    }
  });

  it("survives storage errors without throwing", () => {
    const throwing = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(loadShowArchived("space-1", throwing)).toBe(false);
    expect(() => persistShowArchived("space-1", true, throwing)).not.toThrow();
  });

  it("does not write without a space", () => {
    const storage = fakeStorage();
    persistShowArchived("", true, storage);
    expect(storage.values.size).toBe(0);
  });
});

describe("useShowArchived lifecycle", () => {
  let storage: ReturnType<typeof fakeStorage>;

  beforeEach(() => {
    remount();
    storage = fakeStorage({ "showArchived:space-b": "true" });
    vi.stubGlobal("localStorage", storage);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("toggles, switches space and back, and survives a remount", () => {
    // Space A starts off; toggling persists immediately.
    let view = renderHook("space-a");
    expect(view.showArchived).toBe(false);
    view.toggleShowArchived();
    view = renderHook("space-a");
    expect(view.showArchived).toBe(true);
    expect(storage.values.get("showArchived:space-a")).toBe("true");

    // Switching to space B (stored on) and back applies each space's own
    // state on the existing instance, before paint.
    expect(renderHook("space-b").showArchived).toBe(true);
    expect(renderHook("space-a").showArchived).toBe(true);

    // Toggling A off does not touch B.
    renderHook("space-a").toggleShowArchived();
    expect(renderHook("space-a").showArchived).toBe(false);
    expect(storage.values.get("showArchived:space-a")).toBe("false");
    expect(renderHook("space-b").showArchived).toBe(true);

    // Remount (tab switch / app restart) reads the stored state
    // synchronously for whichever space is active.
    remount();
    expect(renderHook("space-b").showArchived).toBe(true);
    remount();
    expect(renderHook("space-a").showArchived).toBe(false);
  });
});

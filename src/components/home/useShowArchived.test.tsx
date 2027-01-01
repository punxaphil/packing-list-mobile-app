import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadShowArchived, persistShowArchived, useShowArchived } from "./useShowArchived.ts";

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

const Probe = ({ spaceId }: { spaceId: string }) => {
  const { showArchived } = useShowArchived(spaceId);
  return <span>{showArchived ? "on" : "off"}</span>;
};

describe("useShowArchived", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("applies the stored state on first render, so a remount keeps the toggle", () => {
    vi.stubGlobal("localStorage", fakeStorage({ "showArchived:space-1": "true" }));
    // A fresh mount (tab switch / app restart) reads synchronously:
    // the first paint already shows the archived lists.
    expect(renderToStaticMarkup(<Probe spaceId="space-1" />)).toContain("on");
    expect(renderToStaticMarkup(<Probe spaceId="space-2" />)).toContain("off");
  });
});

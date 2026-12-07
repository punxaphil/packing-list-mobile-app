import { useEffect, useState } from "react";
import { SHARED_LIST_API, type ShareKey } from "./shareLink.ts";

type Assignment = { name: string; checked: boolean };
type SharedItem = {
  id: string;
  name: string;
  image: string | null;
  url: string | null;
  checked: boolean;
  members: Assignment[];
};
export type SharedList = {
  name: string;
  notes: string;
  dueAt: number | null;
  image: string | null;
  groups: { id: string | null; name: string | null; image: string | null; items: SharedItem[] }[];
};

type State = { status: "loading" | "unavailable" | "error" } | { status: "ready"; list: SharedList };
const REFRESH_INTERVAL_MS = 15_000;

async function fetchSharedList(key: ShareKey, signal: AbortSignal): Promise<State> {
  const response = await fetch(SHARED_LIST_API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(key),
    credentials: "omit",
    signal,
  });
  if (response.status === 404) return { status: "unavailable" };
  if (!response.ok) throw new Error(`Shared list request failed: ${response.status}`);
  return { status: "ready", list: await response.json() };
}

export function useSharedList(key: ShareKey) {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    let unavailable = false;
    const refresh = async () => {
      if (inFlight || unavailable || document.hidden) return;
      inFlight = true;
      try {
        const next = await fetchSharedList(key, controller.signal);
        unavailable = next.status === "unavailable";
        if (unavailable) window.clearInterval(timer);
        setState(next);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(error);
        setState({ status: "error" });
      } finally {
        inFlight = false;
      }
    };
    const timer = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
    const refreshOnVisibility = () => void refresh();
    document.addEventListener("visibilitychange", refreshOnVisibility);
    refreshOnVisibility();
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshOnVisibility);
    };
  }, [key]);
  return state;
}

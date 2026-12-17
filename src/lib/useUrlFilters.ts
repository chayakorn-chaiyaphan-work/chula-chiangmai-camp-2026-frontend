import { createContext, useContext, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

// The route owns the term so a mobile detail can temporarily unmount its list.
export const RosterSearch = createContext<readonly [string, (value: string) => void] | null>(null);

/** Keep unrelated filters when editing a field. Empty values clear the field. */
export function useUrlFilters() {
  const [raw, setParams] = useSearchParams();
  const local = useState("");
  const [q, setQuery] = useContext(RosterSearch) ?? local;
  const params = new URLSearchParams(raw);
  params.delete("q");

  useEffect(() => {
    if (!raw.has("q")) return;
    const clean = new URLSearchParams(raw);
    clean.delete("q");
    setParams(clean, { replace: true });
  }, [raw, setParams]);

  function update(patch: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (key === "q") continue;
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true });
  }

  return [params, update, q, setQuery] as const;
}

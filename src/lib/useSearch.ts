import { useEffect, useState } from "react";

export function useSearch(value: string) {
  const [term, setTerm] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(value), 250);
    return () => window.clearTimeout(timer);
  }, [value]);
  return value ? term : "";
}

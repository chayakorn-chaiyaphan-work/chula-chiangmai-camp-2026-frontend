import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useSearch } from "./useSearch";

it("coalesces fast edits and immediately clears search", () => {
  vi.useFakeTimers();
  try {
    const { result, rerender, unmount } = renderHook(useSearch, { initialProps: "" });
    rerender("ก");
    act(() => vi.advanceTimersByTime(200));
    rerender("กข");
    act(() => vi.advanceTimersByTime(249));
    expect(result.current).toBe("");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("กข");
    rerender("");
    expect(result.current).toBe("");
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

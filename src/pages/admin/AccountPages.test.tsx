import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { endpoints } from "../../api/endpoints";
import { PersonEditPage } from "./AccountPages";

vi.mock("../../layouts/Shell", () => ({
  Page: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useReadOnly: () => false,
}));

it("unlinks the linked account and refreshes the participant detail", async () => {
  const person = { id: "person", nickname: "Demo", camperCode: "N010" };
  vi.spyOn(endpoints.admin, "participant")
    .mockResolvedValueOnce({ ...person, linkedUserId: "account", lineLinkedAt: "2026-12-01T00:00:00Z" })
    .mockResolvedValue(person);
  const unlink = vi.spyOn(endpoints.admin, "unlinkLine").mockResolvedValue(undefined);
  render(<QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={["/admin/participants/person"]}>
      <Routes><Route path="/admin/participants/:id" element={<PersonEditPage kind="participant" />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>);
  fireEvent.click(await screen.findByText("ปลดผูก"));
  fireEvent.click(within(screen.getByRole("dialog")).getByText("ปลดผูก"));
  expect(await screen.findByText("ยังไม่ผูก")).toBeTruthy();
  expect(unlink.mock.calls.map(([id]) => id)).toEqual(["account"]);
  vi.restoreAllMocks();
});

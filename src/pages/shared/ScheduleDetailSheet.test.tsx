import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { startExample } from "../../api/previewExample";
import { DEPARTMENT_LABEL } from "../../api/types";
import { ScheduleDetailSheet } from "./ScheduleDetailSheet";

vi.mock("../../layouts/Shell", () => ({ useReadOnly: () => false }));

it("shows timed activities and synthetic contacts without calls or writes in preview", async () => {
  startExample("mentor", { map: { items: [{ category: "activity", id: "plan", activityIds: ["a"], imageUrl: "/plan", staffOnly: true, title: "ภาพฐาน", description: "", location: "", updatedAt: "", sortOrder: 0 }] } });
  const onNext = vi.fn();
  const client = new QueryClient();
  const startsAt = "2026-12-26T08:45:00+07:00";
  const endsAt = "2026-12-26T09:05:00+07:00";
  const view = render(<MemoryRouter><QueryClientProvider client={client}>
    <ScheduleDetailSheet admin now={Date.parse(endsAt) - 720000}
      activity={{ id: "a", name: "กิจกรรม", startsAt, endsAt, responsibleDepartments: ["GROUP"], status: "published" }}
      next={{ id: "b", name: "ถัดไป", startsAt: endsAt }} onNext={onNext} onClose={vi.fn()} />
  </QueryClientProvider></MemoryRouter>);
  expect(screen.getByText(/เหลืออีก 12 นาที/)).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: /ภาพฐาน/ })).toHaveAttribute("href", "/plan");
  fireEvent.click(screen.getByText(DEPARTMENT_LABEL.GROUP));
  const contacts = await screen.findAllByText("ดูเบอร์");
  expect(contacts).toHaveLength(3);
  fireEvent.click(contacts[0]);
  expect(await screen.findByText("0000000000")).toBeInTheDocument();
  expect(document.querySelector('a[href^="tel:"]')).toBeNull();
  expect(screen.queryByText(/แก้ไขกิจกรรม|ยกเลิกกิจกรรม/)).toBeNull();
  fireEvent.click(screen.getByText("ถัดไป"));
  expect(onNext).toHaveBeenCalledOnce();
  view.unmount();
  client.clear();
});

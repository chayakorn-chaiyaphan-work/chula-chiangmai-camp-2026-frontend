import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { inPreview } from "../api/preview";
import { MentorList } from "./MentorList";

vi.mock("../api/preview", () => ({ inPreview: vi.fn() }));

const mentors = ["หนึ่ง", "สอง", "สาม"].map((nickname, i) => ({
  userId: null, nickname, phone: "000000000" + i,
}));

it("pairs three unlinked mentors with their own phones without duplicating the legacy mentor", () => {
  const view = render(<MentorList group={{ mentors, mentor: mentors[0] }} />);
  const links = view.container.querySelectorAll("a");
  expect(links).toHaveLength(3);
  mentors.forEach(({ nickname, phone }, i) => {
    expect(links[i].getAttribute("aria-label")).toContain(nickname);
    expect(links[i].getAttribute("href")).toBe("tel:" + phone);
  });
});

it("handles old responses, hidden numbers and empty groups", () => {
  const view = render(<MentorList group={{ mentor: mentors[0] }} />);
  expect(view.container.querySelectorAll("a")).toHaveLength(1);
  view.rerender(<MentorList group={{ mentors: [{ nickname: "สอง", phone: null }] }} />);
  expect(view.container.textContent).toContain("สอง");
  expect(view.container.querySelector("a")).toBeNull();
  view.rerender(<MentorList group={{ mentors: [], mentor: mentors[0] }} />);
  expect(view.container.textContent).toContain("ยังไม่มีพี่กลุ่ม");
});

it("shows all three contacts without dial links in preview", () => {
  vi.mocked(inPreview).mockReturnValue(true);
  const view = render(<MentorList group={{ mentors }} />);
  expect(view.container.querySelectorAll("[aria-disabled=true]")).toHaveLength(3);
  expect(view.container.querySelector("a")).toBeNull();
});

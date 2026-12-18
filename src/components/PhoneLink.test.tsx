import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { inPreview } from "../api/preview";
import { PhoneLink } from "./PhoneLink";

vi.mock("../api/preview", () => ({ inPreview: vi.fn() }));

it.each(["1669", "191", "0000000000"])("only links %s outside preview", phone => {
  const button = <PhoneLink phone={phone} variant="emergency" label={`โทร ${phone}`} />;
  vi.mocked(inPreview).mockReturnValue(false);
  const live = render(button);
  expect(live.container.querySelector("a")?.getAttribute("href")).toBe("tel:" + phone);
  live.unmount();

  vi.mocked(inPreview).mockReturnValue(true);
  const demo = render(button);
  expect(demo.container.querySelector("a")).toBeNull();
  expect(demo.container.querySelector('[aria-disabled="true"]')?.textContent).toContain(phone);
});

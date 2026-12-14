import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Split } from "./Shell";

describe("Split (mobile)", () => {
  it("shows the list when nothing is selected, and the detail page alone when one is", () => {
    const { rerender } = render(<Split list={<p>รายการ</p>} aside={<p>ฟอร์ม</p>} />);
    expect(screen.getByText("รายการ")).toBeInTheDocument();
    expect(screen.queryByText("ฟอร์ม")).not.toBeInTheDocument();
    rerender(<Split list={<p>รายการ</p>} detail={<p>รายละเอียด</p>} />);
    expect(screen.getByText("รายละเอียด")).toBeInTheDocument();
    expect(screen.queryByText("รายการ")).not.toBeInTheDocument();
  });
});

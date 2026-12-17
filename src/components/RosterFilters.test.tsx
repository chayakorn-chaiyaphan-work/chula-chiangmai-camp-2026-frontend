import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { useUrlFilters } from "../lib/useUrlFilters";
import { DepartmentFilter, GroupFilter } from "./RosterFilters";

it("sorts numbered groups on request without reordering cached data", () => {
  const groups = [
    { group: { id: "ten", name: "กลุ่ม 10" } },
    { group: { id: "two", name: "กลุ่ม 2" } },
  ];
  const props = { groups, value: "", onChange: vi.fn() };
  const { rerender } = render(<GroupFilter {...props} sortByName />);
  const values = () => screen.getAllByRole("option").map(option => option.getAttribute("value"));
  expect(values()).toEqual(["", "two", "ten"]);
  rerender(<GroupFilter {...props} />);
  expect(values()).toEqual(["", "ten", "two"]);
});

function FilterExample() {
  const [params, update, q, setQuery] = useUrlFilters();
  return (
    <>
      <input value={q} onChange={e => setQuery(e.target.value)} />
      <DepartmentFilter value={params.get("department") ?? ""} onChange={department => update({ department })} />
      <output>{params.toString()}</output>
    </>
  );
}

it("preserves search and tags when selecting and clearing a department", () => {
  render(<MemoryRouter initialEntries={["/staff/directory?q=test&tags=halal"]}><FilterExample /></MemoryRouter>);
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "ส่วนตัว" } });
  const select = screen.getByRole("combobox", { name: "ฝ่าย" });
  fireEvent.change(select, { target: { value: "GROUP" } });
  expect(screen.getByRole("status")).toHaveTextContent("tags=halal&department=GROUP");
  fireEvent.change(select, { target: { value: "" } });
  expect(screen.getByRole("status").textContent).toBe("tags=halal");
  expect(input).toHaveValue("ส่วนตัว");
});

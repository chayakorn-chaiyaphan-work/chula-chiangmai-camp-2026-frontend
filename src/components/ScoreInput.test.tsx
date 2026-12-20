import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ScoreInput } from "./ScoreInput";
import { validPhone } from "../lib/phone";

function Demo() {
  const [value, setValue] = useState("");
  return <><ScoreInput label="คะแนน" value={value} onChange={setValue}/><output>{value}</output></>;
}

it("deducts without a minus key and rejects non-integers", () => {
  render(<Demo/>);
  fireEvent.click(screen.getByRole("button"));
  const field = screen.getByRole("textbox");
  fireEvent.change(field, {target:{value:"25"}});
  fireEvent.change(field, {target:{value:"25.5"}});
  expect(screen.getByRole("status").textContent).toBe("-25");
  fireEvent.click(screen.getByRole("button"));
  expect(screen.getByRole("status").textContent).toBe("25");
});

it("allows empty contacts, Thai phone and landline numbers", () => {
  expect(["", "+66 81 234 5678", "02-1234567"].every(validPhone)).toBe(true);
  expect(["123", "abc", "08123456789"].some(validPhone)).toBe(false);
});

import { TextInput } from "./ui";
import type { ComponentProps } from "react";
import { validPhone } from "../lib/phone";
export function PhoneInput(props: ComponentProps<typeof TextInput>) {
  return <div><TextInput {...props} type="tel" />
    {!validPhone(String(props.value ?? "")) && <small role="alert" className="danger-text">กรุณาระบุเบอร์โทร 9–10 หลัก หรือเว้นว่าง</small>}
  </div>;
}

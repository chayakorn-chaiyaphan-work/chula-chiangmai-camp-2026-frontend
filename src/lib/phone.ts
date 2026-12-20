export function validPhone(value?: string | null) {
  return !value?.trim() || /^0(?:[23457]\d{7}|[689]\d{8})$/.test(value.replace(/[ ()-]/g,"").replace(/^\+66/,"0"));
}

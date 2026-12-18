// Only complete dates cross the display boundary as ISO. Partial drafts
// remain visibly incomplete so existing validators can reject them on save.
export function displayDate(value: string) {
  return value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3-$2-$1");
}
export function editDate(previous: string, input: string) {
  const old = displayDate(previous);
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  // When Backspace removes a generated separator, remove the preceding digit too.
  if (old.endsWith("-") && input === old.slice(0, -1)) return old.slice(0, -2);
  const digits = input.replace(/\D/g, "").slice(0, 8);
  const day = digits.slice(0, 2),
    month = digits.slice(2, 4),
    year = digits.slice(4);
  if (digits.length === 8) return year + "-" + month + "-" + day;
  return (
    day +
    (digits.length >= 2 ? "-" : "") +
    month +
    (digits.length >= 4 ? "-" : "") +
    year
  );
}
export function monthCells(month: string, monday: boolean) {
  const first = new Date(month + "-01T00:00:00Z");
  const offset = (first.getUTCDay() + (monday ? 6 : 0)) % 7;
  first.setUTCMonth(first.getUTCMonth() + 1, 0);
  return Array.from({ length: offset + first.getUTCDate() }, (_, i) =>
    i < offset ? "" : month + "-" + String(i - offset + 1).padStart(2, "0"),
  );
}

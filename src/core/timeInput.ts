export type Meridiem = "AM" | "PM";

export const timeValid = (value: string) =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function splitTime(
  value: string,
): { hour: number; minute: number; period: Meridiem } | null {
  if (!timeValid(value)) return null;
  const h24 = Number(value.slice(0, 2));
  const minute = Number(value.slice(3, 5));
  return {
    hour: h24 % 12 || 12,
    minute,
    period: h24 < 12 ? "AM" : "PM",
  };
}

export function from12Hour(
  hour: number,
  minute: number,
  period: Meridiem,
): string {
  const h = Math.max(1, Math.min(12, Math.trunc(hour)));
  const m = Math.max(0, Math.min(59, Math.trunc(minute)));
  const h24 = period === "AM" ? (h === 12 ? 0 : h) : h === 12 ? 12 : h + 12;
  return String(h24).padStart(2, "0") + ":" + String(m).padStart(2, "0");
}

export function display12Hour(value: string): string {
  const parts = splitTime(value);
  if (!parts) return "";
  return (
    parts.hour +
    ":" +
    String(parts.minute).padStart(2, "0") +
    " " +
    parts.period
  );
}

export function editTime(previous: string, input: string): string {
  if (!input) return "";
  if (timeValid(input)) return input;
  // When Backspace removes a generated colon, remove the preceding digit too.
  if (previous.endsWith(":") && input === previous.slice(0, -1))
    return previous.slice(0, -2);
  if (/[ap]/i.test(input))
    return input.replace(/[^0-9:apm\s]/gi, "").slice(0, 10);
  if (input.includes(":")) {
    const colon = input.indexOf(":");
    const h = input.slice(0, colon).replace(/\D/g, "").slice(0, 2);
    const m = input
      .slice(colon + 1)
      .replace(/\D/g, "")
      .slice(0, 2);
    if (m.length === 2 && h.length >= 1) {
      const candidate = h.padStart(2, "0") + ":" + m;
      return timeValid(candidate) ? candidate : h + ":" + m;
    }
    return h + ":" + m;
  }
  const digits = input.replace(/\D/g, "").slice(0, 4);
  if (!digits) return "";
  if (digits.length === 1) return digits;
  if (digits.length === 2) {
    return Number(digits) <= 23
      ? digits + ":"
      : digits.slice(0, 1) + ":" + digits.slice(1);
  }
  if (digits.length === 3) {
    const candidate = "0" + digits.slice(0, 1) + ":" + digits.slice(1);
    return timeValid(candidate)
      ? candidate
      : digits.slice(0, 1) + ":" + digits.slice(1);
  }
  return digits.slice(0, 2) + ":" + digits.slice(2);
}

export function commitTime(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  if (timeValid(trimmed)) return trimmed;
  const meridiemMatch = /^(\d{1,2})(?::?(\d{2}))?\s*(a|am|p|pm)$/i.exec(
    trimmed,
  );
  if (meridiemMatch) {
    const h = Number(meridiemMatch[1]);
    const m = meridiemMatch[2] ? Number(meridiemMatch[2]) : 0;
    const period: Meridiem = meridiemMatch[3]!.toLowerCase().startsWith("p")
      ? "PM"
      : "AM";
    if (h >= 1 && h <= 12 && m >= 0 && m <= 59)
      return from12Hour(h, m, period);
    return input;
  }
  const colonMatch = /^(\d{1,2}):(\d{0,2})$/.exec(trimmed);
  if (colonMatch) {
    if (colonMatch[2]!.length === 1) return input;
    const h = Number(colonMatch[1]);
    const m = colonMatch[2] ? Number(colonMatch[2]) : 0;
    if (h <= 23 && m <= 59)
      return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
    return input;
  }
  if (/^\d{1,4}$/.test(trimmed)) {
    if (trimmed.length === 1) return "0" + trimmed + ":00";
    if (trimmed.length === 2) {
      return Number(trimmed) <= 23 ? trimmed + ":00" : input;
    }
    if (trimmed.length === 3) {
      const m = Number(trimmed.slice(1));
      return m <= 59 ? "0" + trimmed.slice(0, 1) + ":" + trimmed.slice(1) : input;
    }
    const h = Number(trimmed.slice(0, 2));
    const m = Number(trimmed.slice(2));
    if (h <= 23 && m <= 59) return trimmed.slice(0, 2) + ":" + trimmed.slice(2);
  }
  return input;
}

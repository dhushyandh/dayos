import { validRequest, type WritingRequest } from "../../backend/contract";
export type Range = { start: number; end: number };
export function editText(
  value: string,
  range: Range,
  result: string,
  mode: "Replace" | "Insert",
  limit?: number,
) {
  const { start, end } = range;
  if (!result.trim() || start < 0 || end < start || end > value.length)
    return null;
  const next =
    value.slice(0, mode === "Insert" ? end : start) + result + value.slice(end);
  return limit !== undefined && next.length > limit ? null : next;
}
export const endpoint = process.env.EXPO_PUBLIC_WRITE_URL;
export const errors = {
  unavailable:
    "Write Assist isn’t configured on this build. You can keep writing offline.",
  offline: "Unable to connect. Check your connection or continue offline.",
  limit: "Usage limit reached. Try again later.",
  invalid: "Enter 1–2,400 characters to send.",
  blocked:
    "No complete suggestion. Try a shorter selection or different wording.",
  service: "Write Assist is unavailable. Your draft is unchanged.",
};
export async function suggest(
  request: WritingRequest,
  signal: AbortSignal,
  url = endpoint,
): Promise<{ text: string } | { error: string }> {
  if (!validRequest(request)) return { error: errors.invalid };
  if (!url || !/^https:\/\/[a-z0-9.-]+\/api\/write$/i.test(url))
    return { error: errors.unavailable };
  const { text, language, tone, action, context } = request;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      redirect: "error",
      signal,
      body: JSON.stringify({ text, language, tone, action, context }),
    });
    if (!res.ok)
      return {
        error:
          res.status === 429
            ? errors.limit
            : res.status === 422
              ? errors.blocked
              : errors.service,
      };
    const data = await res.json();
    return typeof data?.text === "string" &&
      data.text.trim() &&
      data.text.length <= 6000
      ? { text: data.text }
      : { error: errors.blocked };
  } catch {
    return { error: errors.offline };
  }
}

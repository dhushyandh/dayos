import * as SecureStore from "expo-secure-store";
import {
  validAccessCode,
  validRequest,
  type WritingRequest,
} from "../../backend/contract";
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
const accessKey = "dayos.write-access";
const storageOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};
export async function readWriteAccess(): Promise<string | null> {
  if (!(await SecureStore.isAvailableAsync())) return null;
  const value = await SecureStore.getItemAsync(accessKey, storageOptions);
  return validAccessCode(value) ? value : null;
}
export async function saveWriteAccess(value: string) {
  if (!validAccessCode(value) || !(await SecureStore.isAvailableAsync()))
    throw new Error("Invalid access code or secure storage unavailable");
  await SecureStore.setItemAsync(
    accessKey,
    value.toLowerCase(),
    storageOptions,
  );
}
export async function clearWriteAccess() {
  if (!(await SecureStore.isAvailableAsync()))
    throw new Error("Secure storage unavailable");
  await SecureStore.deleteItemAsync(accessKey, storageOptions);
}
export const errors = {
  unavailable:
    "Write Assist isn’t configured on this build. You can keep writing offline.",
  access:
    "Add or update your private access code in More → General → Write Assist.",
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
    const code = await readWriteAccess();
    if (signal.aborted || !code) return { error: errors.access };
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + code,
      },
      credentials: "omit",
      redirect: "error",
      signal,
      body: JSON.stringify({ text, language, tone, action, context }),
    });
    if (!res.ok)
      return {
        error:
          res.status === 401 || res.status === 403
            ? errors.access
            : res.status === 429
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

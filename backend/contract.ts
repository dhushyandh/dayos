// Public wire contract. No server configuration belongs in this file.
export const actions = [
  "Generate",
  "Improve",
  "Fix grammar",
  "Professional",
  "Casual",
  "Summarize",
  "Expand",
  "Shorten",
  "Translate",
] as const;
export const languages = [
  "English",
  "Tamil",
  "Hindi",
  "Telugu",
  "Malayalam",
  "Kannada",
  "Bengali",
  "French",
  "Spanish",
  "German",
  "Japanese",
  "Arabic",
] as const;
export const tones = ["Natural", "Professional", "Casual", "Friendly"] as const;
export const contexts = [
  "Bio",
  "Note",
  "Journal",
  "Task description",
  "Project description",
  "Client message",
  "Career introduction",
  "Email",
] as const;
export const maxInput = 2400;
// A randomly generated 256-bit hexadecimal credential, not a memorable PIN.
export const validAccessCode = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{64}$/i.test(value);
export type WritingRequest = {
  text: string;
  action: (typeof actions)[number];
  language: (typeof languages)[number];
  tone: (typeof tones)[number];
  context: (typeof contexts)[number];
};
export function validRequest(v: unknown): v is WritingRequest {
  if (
    !v ||
    typeof v !== "object" ||
    Array.isArray(v) ||
    Object.keys(v).length !== 5
  )
    return false;
  const r = v as WritingRequest;
  return (
    typeof r.text === "string" &&
    r.text.length <= maxInput &&
    !!r.text.trim() &&
    !r.text.includes("\0") &&
    actions.includes(r.action) &&
    languages.includes(r.language) &&
    tones.includes(r.tone) &&
    contexts.includes(r.context)
  );
}

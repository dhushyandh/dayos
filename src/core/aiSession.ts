import { Linking } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";

const origin = "https://dayos-write-assist.vercel.app";
export const endpoint =
  process.env.EXPO_PUBLIC_WRITE_URL === origin + "/api/write"
    ? process.env.EXPO_PUBLIC_WRITE_URL
    : undefined;
const key = "dayos.write-access",
  proofKey = "dayos.ai.pending";
const opts = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
type Session = {
  access: string;
  refresh: string;
  expires: number;
  until: number;
};
const token = /^[\w-]{43}\.[\w-]{43}$/;
function valid(x: Session) {
  return (
    typeof x?.access === "string" &&
    token.test(x.access) &&
    typeof x.refresh === "string" &&
    token.test(x.refresh) &&
    Number.isSafeInteger(x.expires) &&
    Number.isSafeInteger(x.until) &&
    x.expires <= x.until
  );
}
const listeners = new Set<() => void>();
export function onSessionChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
let queue = Promise.resolve();
function serial<T>(fn: () => Promise<T>) {
  const work = queue.then(fn);
  queue = work.then(
    () => {},
    () => {},
  );
  return work;
}
async function save(session: Session | null) {
  if (session)
    await SecureStore.setItemAsync(key, JSON.stringify(session), opts);
  else await SecureStore.deleteItemAsync(key, opts);
  listeners.forEach((fn) => fn());
}
async function read(): Promise<Session | null> {
  const raw = await SecureStore.getItemAsync(key, opts);
  if (!raw) return null;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  if (valid(parsed) && parsed.until > Date.now()) return parsed;
  // Retire the old manual credential without ever sending it.
  await SecureStore.deleteItemAsync(key, opts);
  return null;
}
export async function signedIn() {
  return !!(await read());
}
async function request(body: Record<string, string>) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(origin + "/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "omit",
      redirect: "error",
      signal: controller.signal,
    });
    if (response.status === 401) return null;
    if (!response.ok) throw Error("Sign-in unavailable");
    if (body.action === "logout") return null;
    const session = await response.json();
    if (!valid(session)) throw Error("Invalid session");
    return session as Session & { profile?: Prefill };
  } finally {
    clearTimeout(timer);
  }
}
type Prefill = { name: string; email: string };
// A cold-start callback may arrive before SQLCipher opens and Setup mounts.
let pending: Prefill | undefined;
let receiver: ((profile: Prefill) => void) | undefined;
export function onWelcomeLogin(fn: (profile: Prefill) => void) {
  receiver = fn;
  if (pending) {
    const value = pending;
    pending = undefined;
    fn(value);
  }
  return () => {
    if (receiver === fn) receiver = undefined;
  };
}
export async function login(setup = false) {
  if (!endpoint || !(await SecureStore.isAvailableAsync()))
    throw Error("Unavailable");
  const proof = Array.from(await Crypto.getRandomBytesAsync(32), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  const challenge = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    proof,
  );
  await SecureStore.setItemAsync(
    proofKey,
    JSON.stringify({ proof, setup, until: Date.now() + 390000 }),
    opts,
  );
  await Linking.openURL(
    origin +
      "/api/auth/google/start?challenge=" +
      challenge +
      (setup ? "&purpose=setup" : ""),
  );
}
export function finishLogin(ticket: string) {
  return serial(async () => {
    if (!endpoint || !/^[-\w]{43}$/.test(ticket)) return false;
    const value = await SecureStore.getItemAsync(proofKey, opts);
    if (!value) return false;
    const { proof, until, setup } = JSON.parse(value);
    if (until <= Date.now()) return false;
    const session = await request({ action: "exchange", ticket, proof });
    if (!session) return false;
    await SecureStore.deleteItemAsync(proofKey, opts);
    const { access, refresh, expires, until: deadline, profile } = session;
    await save({ access, refresh, expires, until: deadline });
    if (
      setup &&
      typeof profile?.name === "string" &&
      typeof profile.email === "string"
    ) {
      const value = {
        name: profile.name.slice(0, 48),
        email: profile.email.slice(0, 254),
      };
      if (receiver) receiver(value);
      else pending = value;
    }
    return true;
  });
}
export function access() {
  return serial(async () => {
    const session = await read();
    if (!session) return null;
    if (session.expires > Date.now() + 30000) return session.access;
    const next = await request({ action: "refresh", refresh: session.refresh });
    await save(next);
    return next?.access ?? null;
  });
}
export function invalidate(token: string) {
  return serial(async () => {
    if ((await read())?.access === token) await save(null);
  });
}
export function logout() {
  return serial(async () => {
    const session = await read();
    await SecureStore.deleteItemAsync(proofKey, opts);
    pending = undefined;
    await save(null);
    if (session) await request({ action: "logout", refresh: session.refresh });
  });
}
